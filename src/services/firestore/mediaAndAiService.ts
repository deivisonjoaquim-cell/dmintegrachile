import { collection, deleteDoc, doc, limit, query, setDoc } from "firebase/firestore";
import { auth, db, OperationType } from "../../firebase";
import type { MediaAsset, UserRole } from "../../types/domain";
import { sanitizeClientAiError } from "../../utils/aiClient";
import { reportAiClientOutcome } from "../../utils/aiHealthMonitor";
import { computeAiCacheKey, getAiCachedResponse, setAiCachedResponse } from "../../utils/aiIndexedDbCache";
import { registrarAuditoria } from "../../utils/audit";
import { isDevE2eActive } from "../../utils/devE2eBridge";
import { safeGetDocs } from "../../utils/firestoreQuotaGuard";
import { normalizeCollectionWritePayload } from "../../utils/firestoreUtils";
import { executeValidatedAdminWrite } from "../adminSecurityService";
import { isEffectiveAdmin, stripUndefined } from "./core";

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'));
    reader.readAsDataURL(file);
  });
}

export async function convertRasterImageFileToWebp(
  file: File,
  maxDimension = 1600,
  quality = 0.84,
): Promise<File> {
  const ext = file.name.toLowerCase().split('.').pop() || '';
  const isConvertible =
    ['image/jpeg', 'image/jpg', 'image/png'].includes(file.type.toLowerCase()) ||
    ['jpg', 'jpeg', 'png'].includes(ext);

  if (!isConvertible || typeof document === 'undefined' || typeof Image === 'undefined') {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Falha ao decodificar imagem para WebP.'));
      el.src = objectUrl;
    });

    const ratio = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * ratio));
    const height = Math.max(1, Math.round(img.height * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((result) => resolve(result), 'image/webp', quality),
    );
    if (!blob || blob.type !== 'image/webp') {
      return file;
    }

    const webpName = file.name.replace(/\.(jpe?g|png)$/i, '.webp');
    return new File([blob], webpName, {
      type: 'image/webp',
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function compressImageToDataUrl(file: File, maxDimension = 1280, quality = 0.8): Promise<string> {
  const originalUrl = await readFileAsDataUrl(file);
  if (typeof document === 'undefined' || typeof Image === 'undefined') return originalUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
      const width = Math.max(1, Math.round(img.width * ratio));
      const height = Math.max(1, Math.round(img.height * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(originalUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      let compressed = canvas.toDataURL('image/webp', quality);
      if (!compressed.startsWith('data:image/webp')) {
        compressed = canvas.toDataURL('image/jpeg', quality);
      }
      resolve(compressed.length < originalUrl.length || compressed.startsWith('data:image/webp') ? compressed : originalUrl);
    };
    img.onerror = () => resolve(originalUrl);
    img.src = originalUrl;
  });
}

export interface ServerUploadResult {
  url: string;
  filename: string;
  mobileUrl?: string;
  mimeType?: string;
  size?: number;
  width?: number;
  height?: number;
  convertedToWebp?: boolean;
}

export async function uploadFileToServer(
  file: File,
  options?: { preserveFormat?: boolean; persistInline?: boolean },
): Promise<ServerUploadResult> {
  const preserveFormat = Boolean(options?.preserveFormat);
  const persistInline = Boolean(options?.persistInline);
  const user = auth.currentUser;
  if (!user && !isDevE2eActive()) throw new Error('Faça login para enviar arquivos.');
  const allowed = [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/svg+xml',
    'image/x-icon',
    'image/vnd.microsoft.icon',
  ];
  const ext = file.name.toLowerCase().split('.').pop() || '';
  const allowedExt = ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'svg', 'ico'];
  if (!allowed.includes(file.type) && !allowedExt.includes(ext)) {
    throw new Error('Formato não permitido. Envie PDF, JPG, PNG, WEBP, SVG ou ICO.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('O arquivo excede o limite máximo de 10 MB.');
  }

  // Persistência direta em Firestore (Data URL) para documentos/fotos <= 620 KB:
  // evita perda em disco efêmero (Vercel /tmp ou reinício) e garante acesso imediato ao consultor.
  if (persistInline && file.size <= 620 * 1024) {
    const dataUrl = await readFileAsDataUrl(file);
    if (dataUrl.length <= 860_000) {
      const inferredMime =
        file.type ||
        (ext === 'pdf'
          ? 'application/pdf'
          : ext === 'png'
            ? 'image/png'
            : ext === 'webp'
              ? 'image/webp'
              : 'image/jpeg');
      return {
        url: dataUrl,
        filename: file.name,
        mimeType: inferredMime,
        size: file.size,
        convertedToWebp: false,
      };
    }
  }

  // 1. Tenta o endpoint /api/upload quando disponível (converte imagens automaticamente para WebP + 640w via sharp, exceto quando preserveFormat=true para fotos SERMIG JPG)
  if (user && !isDevE2eActive()) {
    try {
      const token = await user.getIdToken();
      const formData = new FormData();
      formData.append('file', file);
      const endpoint = preserveFormat ? '/api/upload?preserveFormat=1' : '/api/upload';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (resp.ok && contentType.includes('application/json')) {
        const data = (await resp.json()) as {
          url?: string;
          mobileUrl?: string;
          filename?: string;
          mimeType?: string;
          size?: number;
          width?: number;
          height?: number;
          convertedToWebp?: boolean;
          error?: string;
        };
        if (data.url) {
          return {
            url: data.url,
            mobileUrl: data.mobileUrl,
            filename: data.filename || file.name,
            mimeType: data.mimeType,
            size: data.size,
            width: data.width,
            height: data.height,
            convertedToWebp: data.convertedToWebp,
          };
        }
      }
    } catch {
      // Em hospedagem estática (Vercel Free), /api/upload não usa disco local — segue para fallback seguro
    }
  }

  // 2. Fallback compatível com Vercel Free (sem disco local): preserva JPG quando preserveFormat=true (Foto SERMIG), ou converte imagens comuns para WebP
  const isRasterImage =
    ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
  if (isRasterImage) {
    if (preserveFormat && (file.type === 'image/jpeg' || ext === 'jpg' || ext === 'jpeg')) {
      const dataUrl = await readFileAsDataUrl(file);
      if (dataUrl.length <= 680_000) {
        return {
          url: dataUrl,
          filename: file.name.endsWith('.jpg') || file.name.endsWith('.jpeg') ? file.name : `${file.name}.jpg`,
          mimeType: 'image/jpeg',
          size: file.size,
          convertedToWebp: false,
        };
      }
    }
    const webpName = file.name.replace(/\.(jpe?g|png)$/i, '.webp');
    const dataUrl = await compressImageToDataUrl(file);
    if (dataUrl.length > 650_000) {
      const smaller = await compressImageToDataUrl(file, 960, 0.64);
      if (smaller.length > 680_000) {
        throw new Error('A imagem ficou grande demais para armazenamento direto na hospedagem gratuita. Reduza a resolução ou envie em formato menor.');
      }
      return {
        url: smaller,
        filename: webpName,
        mimeType: smaller.startsWith('data:image/webp') ? 'image/webp' : file.type,
        size: Math.round((smaller.length * 3) / 4),
        convertedToWebp: smaller.startsWith('data:image/webp'),
      };
    }
    return {
      url: dataUrl,
      filename: webpName,
      mimeType: dataUrl.startsWith('data:image/webp') ? 'image/webp' : file.type,
      size: Math.round((dataUrl.length * 3) / 4),
      convertedToWebp: dataUrl.startsWith('data:image/webp'),
    };
  }

  if (file.size > 620 * 1024 && !isDevE2eActive()) {
    throw new Error(
      'No plano gratuito (Vercel/Firebase), PDFs enviados diretamente precisam ter até 620 KB. Comprima o PDF (ex.: iLovePDF) ou envie foto/imagem nítida do documento.',
    );
  }
  const dataUrl = await readFileAsDataUrl(file);
  return { url: dataUrl, filename: file.name, mimeType: file.type, size: file.size };
}

export async function fetchMediaAssetsStaff(): Promise<MediaAsset[]> {
  try {
    const snap = await safeGetDocs(query(collection(db, 'mediaAssets'), limit(120)));
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MediaAsset, 'id'>) }));
    return list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch {
    return [];
  }
}

export async function saveMediaAssetAdmin(asset: MediaAsset, role: UserRole): Promise<void> {
  if (!isEffectiveAdmin(role)) throw new Error('Apenas administradores podem gerenciar a biblioteca de mídias.');
  const payload = normalizeCollectionWritePayload(
    'mediaAssets',
    asset.id,
    stripUndefined(asset as unknown as Record<string, unknown>),
  );
  await executeValidatedAdminWrite(`mediaAssets/${asset.id}`, OperationType.CREATE, async () => {
    await setDoc(doc(db, 'mediaAssets', asset.id), payload);
  });
  await registrarAuditoria('Criar', 'mediaAssets', asset.id, 'midia_importada', null, { nome: asset.nome, categoria: asset.categoria, tamanhoBytes: asset.tamanhoBytes }, 'admin');
}

export async function deleteMediaAssetAdmin(asset: MediaAsset, role: UserRole): Promise<void> {
  if (!isEffectiveAdmin(role)) throw new Error('Apenas administradores podem excluir mídias.');
  await executeValidatedAdminWrite(`mediaAssets/${asset.id}`, OperationType.DELETE, async () => {
    await deleteDoc(doc(db, 'mediaAssets', asset.id));
    if (asset.url.startsWith('/uploads/')) {
      const user = auth.currentUser;
      if (user) {
        const token = await user.getIdToken();
        const filename = asset.url.replace('/uploads/', '');
        await fetch(`/api/media/${encodeURIComponent(filename)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
    }
  });
  await registrarAuditoria('Excluir', 'mediaAssets', asset.id, 'midia_excluida', { nome: asset.nome, categoria: asset.categoria }, null, 'admin');
}

export interface CallAiOptions {
  onProgress?: (message: string, attempt?: number, maxAttempts?: number) => void;
  timeoutMs?: number;
  streamProgress?: boolean;
  /** Ignora leitura do cache local IndexedDB e força nova consulta à IA (atualiza o cache ao concluir) */
  bypassCache?: boolean;
  /** Desativa leitura e gravação no cache local para esta chamada específica */
  disableCache?: boolean;
  /** TTL customizado em milissegundos para esta entrada no IndexedDB */
  cacheTtlMs?: number;
  /** Permite chamar rotas públicas (ex.: /api/ai/diagnostico) mesmo sem login Google */
  allowPublic?: boolean;
}

export async function callAiEndpoint<T>(endpoint: string, body: unknown, options?: CallAiOptions): Promise<T> {
  const user = auth.currentUser;
  if (!user && !options?.allowPublic) {
    throw new Error('Faça login com sua conta Google para utilizar o apoio de IA.');
  }

  const userScope = user?.uid || 'public_anon';
  const useCache = options?.disableCache !== true;
  const cacheKey = useCache ? await computeAiCacheKey(endpoint, body, userScope) : '';

  if (useCache && !options?.bypassCache && cacheKey) {
    const cached = await getAiCachedResponse<T>(cacheKey);
    if (cached) {
      options?.onProgress?.('Resultado recuperado do cache local (sem custo de API)…', 1, 1);
      if (cached.data && typeof cached.data === 'object' && !Array.isArray(cached.data)) {
        return {
          ...(cached.data as Record<string, unknown>),
          fromCache: true,
          cachedAt: cached.savedAt,
          cacheExpiresAt: cached.expiresAt,
        } as T;
      }
      return cached.data;
    }
  }

  const clientTimeoutMs = Math.max(15000, Math.min(180000, options?.timeoutMs ?? 90000));
  const initialUseStream = options?.streamProgress === true && Boolean(options?.onProgress);
  const serializedBody = JSON.stringify(body);

  const executeAttempt = async (
    forceRefreshToken: boolean,
    useStream: boolean,
  ): Promise<
    | { ok: true; data: T; traceId?: string }
    | { ok: false; status: number; message: string; retryable: boolean; streamFailed?: boolean; traceId?: string }
  > => {
    let token: string | null = null;
    if (user) {
      try {
        token = await user.getIdToken(forceRefreshToken);
      } catch (tokenErr) {
        return {
          ok: false,
          status: 0,
          message: sanitizeClientAiError(tokenErr),
          retryable: true,
        };
      }
    }
    const controller = new AbortController();
    let timedOut = false;
    const timeoutHandle = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, clientTimeoutMs);

    try {
      let resp: Response;
      try {
        resp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: useStream ? 'application/x-ndjson, application/json' : 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(useStream ? { 'x-ai-progress': '1' } : {}),
          },
          body: serializedBody,
          signal: controller.signal,
        });
      } catch (networkErr) {
        if (timedOut) {
          return {
            ok: false,
            status: 504,
            message: 'Tempo limite excedido ao aguardar resposta do servidor de IA. Tente novamente em instantes.',
            retryable: false,
          };
        }
        return {
          ok: false,
          status: 0,
          message: sanitizeClientAiError(networkErr),
          retryable: true,
        };
      }

      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('application/x-ndjson') && resp.body) {
        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let finalResult: T | null = null;
        let streamError: string | null = null;
        let streamErrorStatus: number | null = null;

        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) continue;
              try {
                const ev = JSON.parse(trimmed) as {
                  type?: string;
                  message?: string;
                  attempt?: number;
                  maxAttempts?: number;
                  statusCode?: number;
                  data?: T;
                  error?: string;
                };
                if (ev.type === 'progress' && ev.message) {
                  options?.onProgress?.(ev.message, ev.attempt, ev.maxAttempts);
                } else if (ev.type === 'result' && ev.data) {
                  finalResult = ev.data;
                } else if (ev.type === 'error') {
                  streamError = sanitizeClientAiError(ev.error || '');
                  streamErrorStatus = typeof ev.statusCode === 'number' ? ev.statusCode : 500;
                }
              } catch {
                // ignore partial line
              }
            }
          }
        } catch (readErr) {
          if (timedOut) {
            return {
              ok: false,
              status: 504,
              message: 'Tempo limite excedido ao aguardar resposta do servidor de IA. Tente novamente em instantes.',
              retryable: false,
            };
          }
          return {
            ok: false,
            status: resp.status || 502,
            message: sanitizeClientAiError(readErr),
            retryable: true,
            streamFailed: true,
          };
        }
        if (buffer.trim()) {
          try {
            const ev = JSON.parse(buffer.trim()) as { type?: string; statusCode?: number; data?: T; error?: string };
            if (ev.type === 'result' && ev.data) finalResult = ev.data;
            else if (ev.type === 'error') {
              streamError = sanitizeClientAiError(ev.error || '');
              streamErrorStatus = typeof ev.statusCode === 'number' ? ev.statusCode : 500;
            }
          } catch {
            // ignore
          }
        }

        if (streamError) {
          const effectiveStatus = streamErrorStatus || (resp.status >= 400 ? resp.status : 500);
          const isTransientStream = effectiveStatus >= 500 || effectiveStatus === 429 || effectiveStatus === 408;
          return {
            ok: false,
            status: effectiveStatus,
            message: streamError,
            retryable: isTransientStream,
            streamFailed: isTransientStream,
          };
        }
        if (finalResult) {
          return { ok: true, data: finalResult };
        }
        return {
          ok: false,
          status: resp.status || 502,
          message: 'Resposta incompleta do servidor de IA. Tente novamente em instantes.',
          retryable: true,
          streamFailed: true,
        };
      }

      let rawText = '';
      try {
        rawText = await resp.text();
        const trimmedRaw = rawText.trim();
        if (trimmedRaw.startsWith('<')) {
          return {
            ok: false,
            status: resp.status || 502,
            message: 'Falha temporária de comunicação com o servidor de IA. Tente novamente em instantes.',
            retryable: true,
          };
        }
        let data: (T & { error?: unknown }) | null = null;
        if (trimmedRaw) {
          try {
            data = JSON.parse(trimmedRaw) as T & { error?: unknown };
          } catch {
            // Proxy may have buffered an NDJSON payload while stripping Content-Type: application/x-ndjson
            const ndjsonLines = trimmedRaw.split('\n').map((l) => l.trim()).filter(Boolean);
            let recoveredData: (T & { error?: unknown }) | null = null;
            let recoveredErr: { message: string; status: number } | null = null;
            for (const line of ndjsonLines) {
              try {
                const ev = JSON.parse(line) as { type?: string; data?: T; error?: string; statusCode?: number };
                if (ev.type === 'result' && ev.data) {
                  recoveredData = ev.data as T & { error?: unknown };
                } else if (ev.type === 'error') {
                  recoveredErr = {
                    message: sanitizeClientAiError(ev.error || ''),
                    status: typeof ev.statusCode === 'number' ? ev.statusCode : 500,
                  };
                }
              } catch {
                // ignore non-json line
              }
            }
            if (recoveredData) {
              return { ok: true, data: recoveredData };
            }
            if (recoveredErr) {
              const isTransient = recoveredErr.status >= 500 || recoveredErr.status === 429 || recoveredErr.status === 408;
              return {
                ok: false,
                status: recoveredErr.status,
                message: recoveredErr.message,
                retryable: isTransient,
                streamFailed: true,
              };
            }
            data = null;
          }
        } else {
          data = {} as T & { error?: unknown };
        }
        const headerTraceId = resp.headers.get('x-ai-trace-id') || undefined;
        if (!resp.ok || !data) {
          const isTransientHttp =
            resp.status === 408 ||
            resp.status === 429 ||
            resp.status === 500 ||
            resp.status === 502 ||
            resp.status === 503 ||
            resp.status === 504 ||
            !data;
          const bodyTraceId =
            data && typeof data === 'object' && 'traceId' in data && typeof (data as { traceId?: unknown }).traceId === 'string'
              ? (data as { traceId: string }).traceId
              : headerTraceId;
          return {
            ok: false,
            status: resp.status || 502,
            traceId: bodyTraceId,
            message: sanitizeClientAiError(
              data?.error || (resp.status === 404 ? 'Rota de API não encontrada no servidor.' : trimmedRaw || String(resp.status)),
            ),
            retryable: isTransientHttp,
          };
        }
        return { ok: true, data, traceId: headerTraceId };
      } catch (err) {
        if (timedOut) {
          return {
            ok: false,
            status: 504,
            message: 'Tempo limite excedido ao aguardar resposta do servidor de IA. Tente novamente em instantes.',
            retryable: false,
          };
        }
        const isTransientHttp = resp.status >= 500 || !resp.ok;
        return {
          ok: false,
          status: resp.status || 502,
          message: sanitizeClientAiError(err instanceof Error ? err.message : rawText || String(resp.status)),
          retryable: isTransientHttp,
        };
      }
    } finally {
      clearTimeout(timeoutHandle);
    }
  };

  options?.onProgress?.('Consultando IA…', 1, 3);
  let useStreamNow = initialUseStream;
  let outcome = await executeAttempt(false, useStreamNow);

  // Se o token Firebase expirou ou houve pequena diferença de relógio, força renovação e tenta novamente
  if (!outcome.ok && outcome.status === 401 && user) {
    options?.onProgress?.('Renovando sessão e tentando novamente…', 2, 3);
    outcome = await executeAttempt(true, useStreamNow);
  }

  // Re-tentativa automática com backoff exponencial (até 2 tentativas extras) para falhas transitórias de rede/proxy/5xx/429
  const retryDelaysMs = [700, 1600];
  for (let retryIdx = 0; retryIdx < retryDelaysMs.length && !outcome.ok && outcome.retryable; retryIdx++) {
    // Se a leitura em streaming falhou por proxy/buffer, alterna para JSON padrão na próxima tentativa
    if (outcome.streamFailed) {
      useStreamNow = false;
    }
    const attemptNum = retryIdx + 2;
    const totalAttempts = retryDelaysMs.length + 1;
    options?.onProgress?.(
      `Reconectando ao servidor de IA (tentativa ${attemptNum} de ${totalAttempts})…`,
      attemptNum,
      totalAttempts,
    );
    await new Promise((resolve) => setTimeout(resolve, retryDelaysMs[retryIdx]));
    outcome = await executeAttempt(false, useStreamNow);
    if (!outcome.ok && outcome.status === 401 && user) {
      options?.onProgress?.('Renovando sessão e tentando novamente…', attemptNum, totalAttempts);
      outcome = await executeAttempt(true, useStreamNow);
    }
  }

  if (outcome.ok) {
    const meta = outcome.data as unknown as {
      fallback?: boolean;
      origem?: string;
      modeloUsado?: string;
      traceId?: string;
    } | null;
    const isRulesFallback = Boolean(meta && (meta.fallback === true || meta.origem === 'regras'));
    const isBackupModel = Boolean(meta && meta.origem === 'reserva');
    const resolvedTraceId = meta?.traceId || outcome.traceId;
    reportAiClientOutcome({
      route: endpoint,
      state: isRulesFallback || isBackupModel ? 'fallback' : 'operational',
      reason: isRulesFallback ? 'fallback_rules' : isBackupModel ? 'backup_model_active' : 'primary_ok',
      model: meta?.modeloUsado,
      statusCode: 200,
      traceId: resolvedTraceId,
    });
    if (useCache && cacheKey && !isRulesFallback) {
      void setAiCachedResponse({
        key: cacheKey,
        endpoint,
        userScope,
        data: outcome.data,
        ttlMs: options?.cacheTtlMs,
      });
    }
    return outcome.data;
  }

  // Signal unavailable health state on network/server/rate-limit outages (skip pure client validation/permission errors)
  if (outcome.status === 0 || outcome.status === 429 || outcome.status >= 500) {
    reportAiClientOutcome({
      route: endpoint,
      state: 'unavailable',
      reason: outcome.message,
      statusCode: outcome.status,
      traceId: outcome.traceId,
    });
  }

  console.warn(
    `[AI] Falha em ${endpoint} após re-tentativas (status=${outcome.status}${outcome.traceId ? ` trace=${outcome.traceId}` : ''}): ${outcome.message}`,
  );
  throw new Error(outcome.message);
}

export async function cleanupServerUploadUrl(fileUrl?: string | null): Promise<void> {
  if (!fileUrl || !fileUrl.startsWith('/uploads/')) return;
  const filename = fileUrl.split('/').pop();
  if (!filename) return;
  try {
    const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : '';
    if (!idToken) return;
    await fetch(`/api/uploads/${encodeURIComponent(filename)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${idToken}` },
    });
  } catch {
    // Non-blocking on static Vercel Free hosting
  }
}
