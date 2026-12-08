import type { EmpresaConfig, GeneratedDocument, GeneratedDocumentSignatureMethod, UserProfile } from '../types/domain';

export type TypedSignatureStyleId = 'classica' | 'editorial' | 'executiva';

export interface TypedSignatureStyle {
  id: TypedSignatureStyleId;
  label: string;
  description: string;
  cssFontFamily: string;
  canvasFont: string;
  fontStyle: 'italic' | 'normal';
}

export const TYPED_SIGNATURE_STYLES: TypedSignatureStyle[] = [
  {
    id: 'classica',
    label: 'Clássica Caligráfica',
    description: 'Traço cursivo refinado para contratos',
    cssFontFamily: '"Dancing Script", "Brush Script MT", "Segoe Script", "Snell Roundhand", Georgia, serif',
    canvasFont: '600 56px "Dancing Script", "Brush Script MT", "Segoe Script", Georgia, serif',
    fontStyle: 'normal',
  },
  {
    id: 'editorial',
    label: 'Editorial Itálica',
    description: 'Serifa institucional em itálico elegante',
    cssFontFamily: '"Playfair Display", Georgia, "Times New Roman", serif',
    canvasFont: 'italic 600 40px "Playfair Display", Georgia, "Times New Roman", serif',
    fontStyle: 'italic',
  },
  {
    id: 'executiva',
    label: 'Executiva Formal',
    description: 'Assinatura limpa e de alta legibilidade',
    cssFontFamily: '"Plus Jakarta Sans", "DM Sans", -apple-system, sans-serif',
    canvasFont: '600 34px "Plus Jakarta Sans", "DM Sans", sans-serif',
    fontStyle: 'normal',
  },
];

export interface SignatureAuditMetadata {
  assinaturaMetodo?: GeneratedDocumentSignatureMethod;
  assinadoPorNome?: string;
  assinadoPorEmail?: string;
  assinadoPorDocumento?: string;
  assinaturaHashSha256?: string;
  assinaturaUserAgent?: string;
  assinaturaAceiteTermo?: boolean;
}

export interface SignerValidationResult {
  valid: boolean;
  error?: string;
  normalizedNome: string;
  normalizedEmail: string;
  normalizedDocumento: string;
}

export function validateSignerIdentity(input: {
  nome: string;
  email?: string;
  documento?: string;
  aceiteTermo: boolean;
}): SignerValidationResult {
  const normalizedNome = (input.nome || '').trim().replace(/\s+/g, ' ').slice(0, 200);
  const normalizedEmail = (input.email || '').trim().toLowerCase().slice(0, 200);
  const normalizedDocumento = (input.documento || '').trim().slice(0, 80);

  if (normalizedNome.length < 3 || !normalizedNome.includes(' ')) {
    return {
      valid: false,
      error: 'Informe seu nome completo (nome e sobrenome) para formalizar a assinatura.',
      normalizedNome,
      normalizedEmail,
      normalizedDocumento,
    };
  }
  if (!input.aceiteTermo) {
    return {
      valid: false,
      error: 'Confirme a leitura integral e o aceite eletrônico do contrato antes de assinar.',
      normalizedNome,
      normalizedEmail,
      normalizedDocumento,
    };
  }
  return {
    valid: true,
    normalizedNome,
    normalizedEmail,
    normalizedDocumento,
  };
}

export function getSignatureMethodLabel(method?: GeneratedDocumentSignatureMethod | string): string {
  switch (method) {
    case 'desenhada':
      return 'Assinatura manuscrita digital';
    case 'tipografica':
      return 'Assinatura eletrônica tipográfica';
    case 'pdf_anexado':
      return 'Documento assinado anexado (PDF/Imagem)';
    case 'externa':
      return 'Assinatura externa (Gov.br / Autentique)';
    default:
      return 'Assinatura eletrônica registrada';
  }
}

export const MAX_SIGNATURE_DATA_URL_LENGTH = 250_000;

export interface SignatureDataUrlValidationResult {
  valid: boolean;
  dataUrl: string;
  error?: string;
}

const VALID_SIGNATURE_DATA_URL_RE = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/;

/**
 * Valida e normaliza uma assinatura em base64 (data URL) antes de persistir no Firestore,
 * garantindo formato suportado e tamanho seguro bem abaixo do limite de 900 KB das regras.
 */
export function validateAndNormalizeSignatureDataUrl(raw: string): SignatureDataUrlValidationResult {
  const cleaned = (raw || '').trim().replace(/\s+/g, '');
  if (!cleaned) {
    return {
      valid: false,
      dataUrl: '',
      error: 'Desenhe ou selecione sua assinatura antes de continuar.',
    };
  }
  const match = VALID_SIGNATURE_DATA_URL_RE.exec(cleaned);
  if (!match || match[2].length < 80) {
    return {
      valid: false,
      dataUrl: '',
      error: 'A imagem da assinatura está incompleta ou em formato inválido. Tente desenhar novamente.',
    };
  }
  if (cleaned.length > MAX_SIGNATURE_DATA_URL_LENGTH) {
    return {
      valid: false,
      dataUrl: '',
      error: 'A imagem da assinatura ficou grande demais para envio seguro. Limpe o quadro e assine novamente.',
    };
  }
  return {
    valid: true,
    dataUrl: cleaned,
  };
}

/**
 * Normaliza qualquer canvas de assinatura (incluindo HiDPI do signature_pad) para uma imagem
 * opaca com fundo branco, dimensões controladas (640x192) e base64 compacto pronto para PDF A4 e Firestore.
 */
export function exportNormalizedSignatureCanvas(
  sourceCanvas: HTMLCanvasElement,
  options?: { maxWidth?: number; maxHeight?: number },
): string {
  if (typeof document === 'undefined') return '';
  const targetW = options?.maxWidth ?? 640;
  const targetH = options?.maxHeight ?? 192;

  const offscreen = document.createElement('canvas');
  offscreen.width = targetW;
  offscreen.height = targetH;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);

  const srcW = sourceCanvas.width || targetW;
  const srcH = sourceCanvas.height || targetH;
  const scale = Math.min(targetW / srcW, targetH / srcH);
  const drawW = Math.round(srcW * scale);
  const drawH = Math.round(srcH * scale);
  const dx = Math.round((targetW - drawW) / 2);
  const dy = Math.round((targetH - drawH) / 2);

  ctx.drawImage(sourceCanvas, 0, 0, srcW, srcH, dx, dy, drawW, drawH);

  let dataUrl = offscreen.toDataURL('image/png');
  if (dataUrl.length > MAX_SIGNATURE_DATA_URL_LENGTH) {
    const webp = offscreen.toDataURL('image/webp', 0.88);
    dataUrl = webp.startsWith('data:image/webp;base64,') ? webp : offscreen.toDataURL('image/jpeg', 0.88);
  }
  return dataUrl;
}

export function formatSignatureHashShort(hash?: string | null): string {
  const clean = (hash || '').trim().toUpperCase();
  if (!clean) return '';
  if (clean.length <= 16) return clean;
  return `${clean.slice(0, 10)}…${clean.slice(-8)}`;
}

function fallbackDeterministicShaLikeHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  let h3 = 0x85ebca6b;
  let h4 = 0xc2b2ae35;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
    h3 = Math.imul(h3 ^ (ch * 31 + i), 0xc2b2ae35) >>> 0;
    h4 = Math.imul(h4 ^ ((ch << 3) ^ i), 0x27d4eb2d) >>> 0;
  }
  const parts = [h1, h2, h3, h4, h1 ^ h3, h2 ^ h4, (h1 + h2) >>> 0, (h3 + h4) >>> 0];
  return parts.map((n) => n.toString(16).padStart(8, '0')).join('');
}

/**
 * Calcula o selo criptográfico SHA-256 (64 hex chars) sobre o conteúdo do contrato + identificação.
 * Usa Web Crypto API nativa (Node 20+ e navegadores modernos) com fallback determinístico.
 */
export async function computeDocumentContentHash(params: {
  conteudoHtml: string;
  titulo?: string;
  docId?: string;
  versao?: number;
  codigoVerificacao?: string;
}): Promise<string> {
  const canonical = [
    (params.docId || '').trim(),
    String(params.versao ?? 1),
    (params.codigoVerificacao || '').trim(),
    (params.titulo || '').trim(),
    (params.conteudoHtml || '').replace(/\r\n/g, '\n').trim(),
  ].join('\n::\n');

  try {
    const subtle = typeof globalThis !== 'undefined' ? globalThis.crypto?.subtle : undefined;
    if (subtle && typeof TextEncoder !== 'undefined') {
      const encoded = new TextEncoder().encode(canonical);
      const digest = await subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback determinístico em contextos sem crypto.subtle (ex.: HTTP não-seguro)
  }

  return fallbackDeterministicShaLikeHex(canonical);
}

/**
 * Renderiza uma assinatura tipográfica de alta resolução (2x HiDPI) em PNG data URL.
 */
export function renderTypedSignatureToDataUrl(
  fullName: string,
  styleId: TypedSignatureStyleId = 'classica',
  inkColor = '#0B1F33',
): string {
  if (typeof document === 'undefined') return '';
  const cleanName = fullName.trim().slice(0, 80);
  if (!cleanName) return '';

  const style = TYPED_SIGNATURE_STYLES.find((s) => s.id === styleId) || TYPED_SIGNATURE_STYLES[0];
  const width = 640;
  const height = 180;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Ajusta dinamicamente o tamanho da fonte se o nome for longo
  let fontSize = style.id === 'classica' ? 68 : style.id === 'editorial' ? 50 : 42;
  const minFontSize = 24;
  const buildFont = (px: number) => {
    if (style.id === 'classica') {
      return `600 ${px}px "Dancing Script", "Brush Script MT", "Segoe Script", Georgia, serif`;
    }
    if (style.id === 'editorial') {
      return `italic 600 ${px}px "Playfair Display", Georgia, "Times New Roman", serif`;
    }
    return `600 ${px}px "Plus Jakarta Sans", "DM Sans", -apple-system, sans-serif`;
  };

  ctx.font = buildFont(fontSize);
  while (ctx.measureText(cleanName).width > width - 64 && fontSize > minFontSize) {
    fontSize -= 2;
    ctx.font = buildFont(fontSize);
  }

  ctx.fillStyle = inkColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cleanName, width / 2, height / 2 - 4);

  // Traço fino sutil abaixo da assinatura
  const textWidth = Math.min(width - 96, Math.max(180, ctx.measureText(cleanName).width * 0.85));
  ctx.strokeStyle = inkColor;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo((width - textWidth) / 2, height * 0.74);
  ctx.lineTo((width + textWidth) / 2, height * 0.74);
  ctx.stroke();
  ctx.globalAlpha = 1;

  return canvas.toDataURL('image/png');
}

export const DIRECTOR_SIGNATURE_REQUIRED_TYPES = new Set([
  'contrato',
  'recibo',
  'orcamento',
  'aditivo',
  'procuracao',
  'termo_ciencia',
  'termo_lgpd',
  'termo_encerramento',
  'declaracao_residencia',
  'carta_apresentacao',
  'relacao_priorizada',
  'notificacao_pendencia',
  'checklist_personalizado',
  'documento_personalizado',
]);

export function doesDocumentRequireDirectorSignature(
  tipo?: string | null,
  explicitFlag?: boolean,
): boolean {
  if (typeof explicitFlag === 'boolean') return explicitFlag;
  const normalized = (tipo || '').trim().toLowerCase();
  if (!normalized) return true;
  if (DIRECTOR_SIGNATURE_REQUIRED_TYPES.has(normalized)) return true;
  if (/contrato|recibo|aditivo|termo|procura|or[çc]amento|declara|carta|notifica|checklist/i.test(normalized)) {
    return true;
  }
  return true;
}

export interface DirectorTechnicalIdentity {
  nome: string;
  cargo: string;
  documento: string;
  email: string;
  signatureDataUrl: string;
  signatureMethod: 'desenhada' | 'tipografica';
  atualizadaEm?: string;
  isConfigured: boolean;
}

export const DEFAULT_CONTRATADO_PF_NOME = 'Deivison Luiz de Souza Joaquim';
export const DEFAULT_CONTRATADO_PF_CARGO = 'Bacharel em Direito · Representante da D&M Integra Chile';
export const DEFAULT_CONTRATADO_PF_CPF = 'CPF 091.201.117-38';

/**
 * Formata o documento do Contratado (PF) evitando duplicidade como "CPF CPF 091.201.117-38".
 * Se vier apenas 11 dígitos (com ou sem máscara), padroniza como "CPF 000.000.000-00".
 */
export function formatDirectorDocumentLabel(raw?: string | null): string {
  const cleaned = (raw || '').trim();
  if (!cleaned) return '';
  const withoutPrefix = cleaned.replace(/^cpf\s*(?:n[º°.]?\s*)?:?\s*/i, '').trim();
  const digits = withoutPrefix.replace(/\D/g, '');
  if (digits.length === 11 && /^[\d.\-\s]+$/.test(withoutPrefix)) {
    const formatted = `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
    return `CPF ${formatted}`;
  }
  if (/^cpf\b/i.test(cleaned)) {
    return cleaned.replace(/^cpf\s*(?:n[º°.]?\s*)?:?\s*/i, 'CPF ').trim();
  }
  return cleaned;
}

export function resolveDirectorIdentity(
  empresa?: Partial<EmpresaConfig> | null,
  fallbackUser?: Pick<UserProfile, 'nome' | 'email'> | null,
): DirectorTechnicalIdentity {
  const rawResp = (empresa?.responsavel_tecnico || '').trim();
  const parsedFromResp = rawResp.split(/[—–-]/)[0]?.trim() || '';
  const nome =
    (empresa?.diretorTecnicoNome || '').trim() ||
    (parsedFromResp && !/titular\s*\/\s*respons[áa]vel/i.test(parsedFromResp) ? parsedFromResp : '') ||
    (fallbackUser?.nome || '').trim() ||
    DEFAULT_CONTRATADO_PF_NOME;
  const cargo = (empresa?.diretorTecnicoCargo || '').trim() || DEFAULT_CONTRATADO_PF_CARGO;
  const rawDoc = (empresa?.diretorTecnicoDocumento || '').trim();
  const documento = rawDoc ? formatDirectorDocumentLabel(rawDoc) : '';
  const email = (empresa?.diretorTecnicoEmail || empresa?.email || fallbackUser?.email || '').trim();
  const signatureDataUrl = (empresa?.diretorTecnicoAssinaturaDataUrl || '').trim();
  const signatureMethod: 'desenhada' | 'tipografica' =
    empresa?.diretorTecnicoAssinaturaMetodo === 'tipografica' ? 'tipografica' : 'desenhada';

  return {
    nome,
    cargo,
    documento,
    email,
    signatureDataUrl,
    signatureMethod,
    atualizadaEm: empresa?.diretorTecnicoAssinaturaAtualizadaEm,
    isConfigured: Boolean(signatureDataUrl),
  };
}

export interface DirectorSignatureRecord {
  requerAssinaturaDiretor: true;
  diretorAssinaturaDataUrl: string;
  diretorAssinadoEm: string;
  diretorAssinaturaMetodo: GeneratedDocumentSignatureMethod;
  diretorAssinadoPorNome: string;
  diretorAssinadoPorCargo: string;
  diretorAssinadoPorEmail?: string;
  diretorAssinadoPorDocumento?: string;
  diretorAssinaturaHashSha256: string;
}

/**
 * Monta o pacote criptográfico SHA-256 de assinatura do Contratado / Representante para persistir no GeneratedDocument.
 */
export async function buildDirectorSignatureRecord(params: {
  doc: Pick<GeneratedDocument, 'id' | 'titulo' | 'conteudoHtml' | 'versao' | 'codigoVerificacao'>;
  directorNome: string;
  directorCargo?: string;
  directorEmail?: string;
  directorDocumento?: string;
  signatureDataUrl: string;
  method?: GeneratedDocumentSignatureMethod;
  nowIso?: string;
}): Promise<DirectorSignatureRecord> {
  const validated = validateAndNormalizeSignatureDataUrl(params.signatureDataUrl);
  if (!validated.valid) {
    throw new Error(validated.error || 'Assinatura do Contratado / Representante inválida.');
  }
  const nowIso = params.nowIso || new Date().toISOString();
  const nome = params.directorNome.trim().slice(0, 200) || DEFAULT_CONTRATADO_PF_NOME;
  const cargo = (params.directorCargo || DEFAULT_CONTRATADO_PF_CARGO).trim().slice(0, 120) || DEFAULT_CONTRATADO_PF_CARGO;
  const email = (params.directorEmail || '').trim().toLowerCase().slice(0, 200);
  const documento = formatDirectorDocumentLabel(params.directorDocumento || '').slice(0, 80);

  const hash = await computeDocumentContentHash({
    docId: `${params.doc.id || 'doc'}::DIRECTOR::${nome}::${cargo}::${nowIso}`,
    versao: params.doc.versao ?? 1,
    codigoVerificacao: params.doc.codigoVerificacao,
    titulo: params.doc.titulo,
    conteudoHtml: params.doc.conteudoHtml,
  });

  const record: DirectorSignatureRecord = {
    requerAssinaturaDiretor: true,
    diretorAssinaturaDataUrl: validated.dataUrl,
    diretorAssinadoEm: nowIso,
    diretorAssinaturaMetodo: params.method || 'desenhada',
    diretorAssinadoPorNome: nome,
    diretorAssinadoPorCargo: cargo,
    diretorAssinaturaHashSha256: hash,
  };
  if (email) record.diretorAssinadoPorEmail = email;
  if (documento) record.diretorAssinadoPorDocumento = documento;
  return record;
}

export interface SignatureCertificateSummary {
  hasSignature: boolean;
  signerName: string;
  signerEmail: string;
  signerDocument: string;
  signedAtIso: string;
  methodLabel: string;
  verificationCode: string;
  hashFull: string;
  hashShort: string;
  confirmedReadAtIso: string;
  confirmedReadBy: string;
  signatureImageUrl: string;
  signedFileUrl: string;
  // Bilateral Technical Director countersignature fields
  requiresDirectorSignature: boolean;
  hasDirectorSignature: boolean;
  isFullySigned: boolean;
  directorName: string;
  directorRole: string;
  directorEmail: string;
  directorDocument: string;
  directorSignedAtIso: string;
  directorMethodLabel: string;
  directorHashFull: string;
  directorHashShort: string;
  directorSignatureImageUrl: string;
}

export function buildSignatureCertificateSummary(
  doc: Partial<GeneratedDocument>,
  fallbackSigner?: { nome?: string; email?: string; documento?: string },
  fallbackDirector?: Partial<DirectorTechnicalIdentity>,
): SignatureCertificateSummary {
  const signatureImageUrl = (doc.assinaturaDataUrl || '').trim();
  const signedFileUrl = (doc.assinaturaUrl || '').trim();
  const signedAtIso = (doc.assinadoEm || '').trim();
  const hasSignature = Boolean(signatureImageUrl || signedFileUrl || signedAtIso || doc.status === 'Assinado');

  const inferredMethod: GeneratedDocumentSignatureMethod | undefined =
    doc.assinaturaMetodo ||
    (signedFileUrl && !signatureImageUrl
      ? 'pdf_anexado'
      : signatureImageUrl
        ? 'desenhada'
        : doc.assinaturaLinkExterno
          ? 'externa'
          : undefined);

  const hashFull = (doc.assinaturaHashSha256 || '').trim();

  const requiresDirectorSignature = doesDocumentRequireDirectorSignature(
    doc.tipo,
    doc.requerAssinaturaDiretor,
  );
  const directorSignatureImageUrl = (doc.diretorAssinaturaDataUrl || '').trim();
  const directorSignedAtIso = (doc.diretorAssinadoEm || '').trim();
  const hasDirectorSignature = Boolean(directorSignatureImageUrl || directorSignedAtIso);
  const directorHashFull = (doc.diretorAssinaturaHashSha256 || '').trim();

  return {
    hasSignature,
    signerName: (doc.assinadoPorNome || fallbackSigner?.nome || '').trim(),
    signerEmail: (doc.assinadoPorEmail || fallbackSigner?.email || '').trim(),
    signerDocument: (doc.assinadoPorDocumento || fallbackSigner?.documento || '').trim(),
    signedAtIso,
    methodLabel: getSignatureMethodLabel(inferredMethod),
    verificationCode: (doc.codigoVerificacao || doc.id || '').trim(),
    hashFull,
    hashShort: formatSignatureHashShort(hashFull),
    confirmedReadAtIso: (doc.confirmadoLeituraEm || '').trim(),
    confirmedReadBy: (doc.confirmadoLeituraPor || '').trim(),
    signatureImageUrl,
    signedFileUrl,
    requiresDirectorSignature,
    hasDirectorSignature,
    isFullySigned: hasSignature && (!requiresDirectorSignature || hasDirectorSignature),
    directorName: (doc.diretorAssinadoPorNome || fallbackDirector?.nome || '').trim(),
    directorRole: (doc.diretorAssinadoPorCargo || fallbackDirector?.cargo || DEFAULT_CONTRATADO_PF_CARGO).trim(),
    directorEmail: (doc.diretorAssinadoPorEmail || fallbackDirector?.email || '').trim(),
    directorDocument: (doc.diretorAssinadoPorDocumento || fallbackDirector?.documento || '').trim(),
    directorSignedAtIso,
    directorMethodLabel: getSignatureMethodLabel(
      doc.diretorAssinaturaMetodo || (directorSignatureImageUrl ? 'desenhada' : undefined),
    ),
    directorHashFull,
    directorHashShort: formatSignatureHashShort(directorHashFull),
    directorSignatureImageUrl,
  };
}
