import {
  collection,
  deleteDoc,
  doc,
  limit,
  query,
  setDoc,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type {
  B2BDeliveryTransport,
  B2BFollowUpCampaign,
  B2BProspect,
  B2BProspectionAttachmentChunk,
  B2BProspectionAttachmentConfig,
  B2BTrackedDeliveryRecord,
  B2BTrackingSummaryResponse,
} from '../types/domain';
import {
  buildProspectDocumentId,
  normalizeProspectEmail,
  type VerifiedProspectCandidate,
} from '../utils/b2bProspection';
import {
  clearPinnedPdfFromLocalStore,
  computePdfSha256Hex,
  isValidPdfBytes,
  loadPinnedPdfFromLocalStore,
  MAX_B2B_PDF_CHUNKS,
  reassemblePdfBytesFromChunks,
  savePinnedPdfToLocalStore,
  splitPdfBytesToChunks,
  type StoredPinnedPdfRecord,
} from '../utils/b2bPinnedPdfStorage';
import {
  devE2eDeleteDocument,
  devE2eSaveDocument,
  getDevE2eDataset,
  isDevE2eActive,
} from '../utils/devE2eBridge';
import { safeGetDoc, safeGetDocs } from '../utils/firestoreQuotaGuard';

export interface B2BMailStatus {
  ready: boolean;
  provider: 'smtp' | 'brevo' | 'resend' | 'none';
  fromLabel: string;
  hint: string;
  missingVars?: string[];
}

export interface B2BEngineStatus {
  geminiReady: boolean;
  groqReady: boolean;
  openRouterReady: boolean;
  activeSearchEngine: 'gemini' | 'free_chile_web';
  activeSearchLabel: string;
  activeDraftEngine: 'gemini' | 'groq' | 'openrouter' | 'template_es';
  activeDraftLabel: string;
}

export interface B2BServerStatusResponse {
  ok: boolean;
  mail: B2BMailStatus;
  geminiReady: boolean;
  engine?: B2BEngineStatus;
  pinnedAttachment: B2BProspectionAttachmentConfig | null;
}

export interface B2BGroundingSource {
  title: string;
  url: string;
}

export interface B2BSearchStats {
  scannedCount: number;
  websitesEnriched: number;
  pagesScanned: number;
  corporateCount: number;
  sourcesUsed: string[];
  nextPageOffset: number;
}

export interface B2BSearchLeadsResult {
  leads: VerifiedProspectCandidate[];
  discardedDuplicates: number;
  discardedInvalid: number;
  groundingSources: B2BGroundingSource[];
  model: string;
  provider?: 'gemini' | 'hybrid' | 'free_chile_web';
  providerLabel?: string;
  fallbackNotice?: string;
  searchStats?: B2BSearchStats;
}

export interface B2BSendEmailResult {
  ok: true;
  transport: 'smtp' | 'brevo' | 'resend';
  messageId: string;
  sentAt: string;
  attachedFilename: string | null;
  trackingToken?: string;
  trackingPixelActive?: boolean;
}

export interface B2BTestEmailResult {
  ok: true;
  transport: 'smtp' | 'brevo' | 'resend';
  messageId: string;
  attachedFilename: string | null;
  message: string;
}

const B2B_PROSPECTS_COLLECTION = 'b2bProspects';
const B2B_CAMPAIGNS_COLLECTION = 'b2bFollowUpCampaigns';
const B2B_CONFIG_COLLECTION = 'b2bProspectionConfig';
const MAX_PROSPECTS_QUERY = 300;
const MAX_CAMPAIGNS_QUERY = 50;

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

async function getAuthHeaders(
  includeJson = true,
  forceRefresh = false,
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  try {
    const token = await auth.currentUser?.getIdToken(forceRefresh);
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // Allow E2E / unauthenticated error handling from server
  }
  return headers;
}

async function fetchB2BAuthed(
  url: string,
  options: Omit<RequestInit, 'headers'> & { includeJson?: boolean } = {},
): Promise<Response> {
  const { includeJson = true, ...rest } = options;
  let res = await fetch(url, {
    ...rest,
    headers: await getAuthHeaders(includeJson, false),
  });
  if (res.status === 401 && auth.currentUser) {
    res = await fetch(url, {
      ...rest,
      headers: await getAuthHeaders(includeJson, true),
    });
  }
  return res;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const payload = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(payload.error || `Erro HTTP ${res.status} ao comunicar com o servidor.`);
  }
  return payload;
}

export async function fetchB2BProspects(): Promise<B2BProspect[]> {
  if (isDevE2eActive()) {
    const raw = (getDevE2eDataset()[B2B_PROSPECTS_COLLECTION] || []) as B2BProspect[];
    return [...raw].sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
  }

  const boundedSnap = await safeGetDocs(
    query(collection(db, B2B_PROSPECTS_COLLECTION), limit(MAX_PROSPECTS_QUERY)),
  );
  return boundedSnap.docs
    .map((d) => ({ ...(d.data() as B2BProspect), id: d.id }))
    .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
}

export async function saveB2BProspect(prospect: B2BProspect): Promise<B2BProspect> {
  const now = new Date().toISOString();
  const cleanEmail = normalizeProspectEmail(prospect.email);
  const id = prospect.id || buildProspectDocumentId(cleanEmail);
  const normalized: B2BProspect = {
    ...prospect,
    id,
    email: cleanEmail,
    empresa: prospect.empresa.trim().slice(0, 200),
    responsavel: (prospect.responsavel || '').trim().slice(0, 160),
    regiao: prospect.regiao.trim().slice(0, 160),
    nicho: prospect.nicho.trim().slice(0, 140),
    siteOuRede: (prospect.siteOuRede || '').trim().slice(0, 500),
    fonteVerificada: (prospect.fonteVerificada || '').trim().slice(0, 500),
    ...(prospect.assuntoRascunho !== undefined
      ? { assuntoRascunho: prospect.assuntoRascunho.trim().slice(0, 260) }
      : {}),
    ...(prospect.corpoRascunho !== undefined
      ? { corpoRascunho: prospect.corpoRascunho.trim().slice(0, 12000) }
      : {}),
    ...(prospect.cc !== undefined ? { cc: prospect.cc.trim().slice(0, 400) } : {}),
    ...(prospect.anexoNome !== undefined
      ? { anexoNome: prospect.anexoNome.trim().slice(0, 200) }
      : {}),
    ...(prospect.enviadoPor !== undefined
      ? { enviadoPor: prospect.enviadoPor.trim().slice(0, 200) }
      : {}),
    ...(prospect.messageId !== undefined
      ? { messageId: prospect.messageId.trim().slice(0, 240) }
      : {}),
    ...(prospect.campaignId !== undefined
      ? { campaignId: prospect.campaignId.trim().slice(0, 128) }
      : {}),
    ...(prospect.campaignName !== undefined
      ? { campaignName: prospect.campaignName.trim().slice(0, 180) }
      : {}),
    ...(prospect.lastTrackingToken !== undefined
      ? { lastTrackingToken: prospect.lastTrackingToken.trim().slice(0, 128) }
      : {}),
    ...(prospect.notasInternas !== undefined
      ? { notasInternas: prospect.notasInternas.trim().slice(0, 1500) }
      : {}),
    createdAt: prospect.createdAt || now,
    updatedAt: now,
  };

  const payload = stripUndefined(normalized as unknown as Record<string, unknown>);

  if (isDevE2eActive()) {
    devE2eSaveDocument(B2B_PROSPECTS_COLLECTION, id, payload, false);
    return normalized;
  }

  await setDoc(doc(db, B2B_PROSPECTS_COLLECTION, id), payload, { merge: false });
  return normalized;
}

export async function deleteB2BProspect(prospectId: string): Promise<void> {
  if (isDevE2eActive()) {
    devE2eDeleteDocument(B2B_PROSPECTS_COLLECTION, prospectId);
    return;
  }
  await deleteDoc(doc(db, B2B_PROSPECTS_COLLECTION, prospectId));
}

const B2B_CONFIG_CHUNKS_SUBCOLLECTION = 'chunks';
let inFlightRehydratePromise: Promise<B2BProspectionAttachmentConfig | null> | null = null;

async function uploadPdfBytesToServerOnly(
  bytes: Uint8Array,
  filename: string,
): Promise<B2BProspectionAttachmentConfig> {
  const safeBytes = new Uint8Array(bytes.byteLength);
  safeBytes.set(bytes);
  const blob = new Blob([safeBytes], { type: 'application/pdf' });
  const file = new File([blob], filename || 'DM Integra Chile - Alianza B2B (ES).pdf', {
    type: 'application/pdf',
  });
  const form = new FormData();
  form.append('file', file);
  const res = await fetchB2BAuthed('/api/b2b/attachment', {
    method: 'POST',
    includeJson: false,
    body: form,
  });
  const data = await parseJsonOrThrow<{ ok: boolean; pinnedAttachment: B2BProspectionAttachmentConfig }>(res);
  return data.pinnedAttachment;
}

async function loadPinnedPdfFromFirestoreCloud(): Promise<StoredPinnedPdfRecord | null> {
  try {
    const configSnap = await safeGetDoc(doc(db, B2B_CONFIG_COLLECTION, 'default'));
    if (!configSnap.exists()) return null;
    const config = configSnap.data() as B2BProspectionAttachmentConfig;
    const expectedCount = Number(config.chunkCount || 0);
    if (!Number.isFinite(expectedCount) || expectedCount <= 0) return null;

    const chunksSnap = await safeGetDocs(
      query(
        collection(db, B2B_CONFIG_COLLECTION, 'default', B2B_CONFIG_CHUNKS_SUBCOLLECTION),
        limit(MAX_B2B_PDF_CHUNKS),
      ),
    );
    const chunks = chunksSnap.docs.map((d) => d.data() as B2BProspectionAttachmentChunk);
    const bytes = reassemblePdfBytesFromChunks(chunks, config.versionId, expectedCount);
    if (!bytes) return null;

    const record: StoredPinnedPdfRecord = { config, bytes };
    await savePinnedPdfToLocalStore(record);
    return record;
  } catch {
    return null;
  }
}

async function loadBestPersistedPinnedPdf(): Promise<StoredPinnedPdfRecord | null> {
  const localRecord = await loadPinnedPdfFromLocalStore();
  if (localRecord) return localRecord;
  return loadPinnedPdfFromFirestoreCloud();
}

/**
 * Automatically restores the persisted pinned PDF (IndexedDB -> Firestore chunks)
 * back onto the ephemeral Express server container so it never disappears after
 * restarts, cold starts, or tab switches.
 */
export async function rehydratePinnedPdfToServer(): Promise<B2BProspectionAttachmentConfig | null> {
  if (isDevE2eActive()) return null;
  if (inFlightRehydratePromise) return inFlightRehydratePromise;

  const task = (async (): Promise<B2BProspectionAttachmentConfig | null> => {
    const persisted = await loadBestPersistedPinnedPdf();
    if (!persisted) return null;
    try {
      const serverConfig = await uploadPdfBytesToServerOnly(
        persisted.bytes,
        persisted.config.filename,
      );
      const merged: B2BProspectionAttachmentConfig = {
        ...persisted.config,
        ...serverConfig,
        versionId: persisted.config.versionId,
        chunkCount: persisted.config.chunkCount,
        contentSha256: persisted.config.contentSha256,
      };
      await savePinnedPdfToLocalStore({ config: merged, bytes: persisted.bytes });
      return merged;
    } catch {
      // Keep persisted config visible so user still sees the pinned PDF and can retry/download
      return persisted.config;
    }
  })();

  inFlightRehydratePromise = task;
  try {
    return await task;
  } finally {
    inFlightRehydratePromise = null;
  }
}

export async function fetchB2BServerStatus(): Promise<B2BServerStatusResponse> {
  if (isDevE2eActive()) {
    const configDocs = (getDevE2eDataset()[B2B_CONFIG_COLLECTION] || []) as B2BProspectionAttachmentConfig[];
    const pinned = configDocs.find((item) => item.id === 'default') || null;
    return {
      ok: true,
      mail: {
        ready: false,
        provider: 'none',
        fromLabel: '',
        hint: 'Configure SMTP (Gmail App Password) ou RESEND_API_KEY nas variáveis de ambiente do servidor para envios reais.',
      },
      geminiReady: false,
      engine: {
        geminiReady: false,
        groqReady: false,
        openRouterReady: false,
        activeSearchEngine: 'free_chile_web',
        activeSearchLabel: 'Busca Pública Gratuita (Diretórios Chile + OpenStreetMap · sem chave paga)',
        activeDraftEngine: 'template_es',
        activeDraftLabel: 'Motor Executivo em Espanhol (Gratuito)',
      },
      pinnedAttachment: pinned,
    };
  }

  const res = await fetchB2BAuthed('/api/b2b/status', { includeJson: false });
  const status = await parseJsonOrThrow<B2BServerStatusResponse>(res);

  if (!status.pinnedAttachment) {
    const restored = await rehydratePinnedPdfToServer();
    if (restored) {
      return {
        ...status,
        pinnedAttachment: restored,
      };
    }
  }

  return status;
}

export async function searchB2BLeadsViaGemini(params: {
  regiao: string;
  nicho: string;
  quantidade: number;
  existingEmails: string[];
  corporateOnly?: boolean;
  searchMode?: 'fast' | 'deep';
  pageOffset?: number;
}): Promise<B2BSearchLeadsResult> {
  const res = await fetchB2BAuthed('/api/b2b/search', {
    method: 'POST',
    includeJson: true,
    body: JSON.stringify(params),
  });
  return parseJsonOrThrow<B2BSearchLeadsResult>(res);
}

export async function generateB2BDraftViaGemini(params: {
  empresa: string;
  responsavel?: string;
  regiao: string;
  nicho: string;
  siteOuRede?: string;
  stage?: 'initial' | 'followup_1' | 'followup_2';
  tone?: 'executivo' | 'consultivo' | 'direto';
}): Promise<{ subject: string; body: string; model: string; provider?: string }> {
  const res = await fetchB2BAuthed('/api/b2b/draft', {
    method: 'POST',
    includeJson: true,
    body: JSON.stringify(params),
  });
  return parseJsonOrThrow<{ subject: string; body: string; model: string; provider?: string }>(res);
}

export async function uploadPinnedB2BPdf(file: File): Promise<B2BProspectionAttachmentConfig> {
  if (isDevE2eActive()) {
    const cfg: B2BProspectionAttachmentConfig = {
      id: 'default',
      filename: file.name || 'DM Integra Chile - Alianza B2B (ES).pdf',
      storedPath: 'dm-integra-alianza-b2b.pdf',
      sizeBytes: Math.max(1024, file.size || 245760),
      uploadedAt: new Date().toISOString(),
      uploadedBy: 'admin@dmintegrachile.com',
    };
    devE2eSaveDocument(B2B_CONFIG_COLLECTION, 'default', cfg as unknown as Record<string, unknown>, false);
    return cfg;
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isValidPdfBytes(bytes)) {
    throw new Error('Arquivo inválido. Envie um PDF válido (até 10 MB).');
  }

  const serverConfig = await uploadPdfBytesToServerOnly(bytes, file.name);
  const versionId = `v_${Date.now()}`;
  const contentSha256 = await computePdfSha256Hex(bytes);
  const chunks = splitPdfBytesToChunks(bytes, versionId, serverConfig.uploadedAt);

  const enrichedConfig: B2BProspectionAttachmentConfig = {
    ...serverConfig,
    versionId,
    chunkCount: chunks.length,
    ...(contentSha256 ? { contentSha256 } : {}),
  };

  // 1. Immediate durable browser cache (IndexedDB — 0 Firestore reads on future reloads)
  await savePinnedPdfToLocalStore({ config: enrichedConfig, bytes });

  // 2. Cross-device / post-restart cloud backup in Firestore (bounded chunks <= 500 KB base64)
  try {
    await setDoc(
      doc(db, B2B_CONFIG_COLLECTION, 'default'),
      stripUndefined(enrichedConfig as unknown as Record<string, unknown>),
      { merge: false },
    );

    const existingChunksSnap = await safeGetDocs(
      query(
        collection(db, B2B_CONFIG_COLLECTION, 'default', B2B_CONFIG_CHUNKS_SUBCOLLECTION),
        limit(MAX_B2B_PDF_CHUNKS),
      ),
    ).catch(() => null);

    await Promise.all(
      chunks.map((chunk) =>
        setDoc(
          doc(db, B2B_CONFIG_COLLECTION, 'default', B2B_CONFIG_CHUNKS_SUBCOLLECTION, chunk.id),
          chunk,
          { merge: false },
        ),
      ),
    );

    if (existingChunksSnap) {
      const keepIds = new Set(chunks.map((c) => c.id));
      const staleDocs = existingChunksSnap.docs.filter((d) => !keepIds.has(d.id));
      if (staleDocs.length > 0) {
        await Promise.all(staleDocs.map((d) => deleteDoc(d.ref).catch(() => undefined)));
      }
    }
  } catch {
    // IndexedDB + Server cache still keep the PDF available immediately
  }

  return enrichedConfig;
}

export async function removePinnedB2BPdf(): Promise<void> {
  if (isDevE2eActive()) {
    devE2eDeleteDocument(B2B_CONFIG_COLLECTION, 'default');
    return;
  }
  await clearPinnedPdfFromLocalStore();
  const res = await fetchB2BAuthed('/api/b2b/attachment', {
    method: 'DELETE',
    includeJson: false,
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
  try {
    const existingChunksSnap = await safeGetDocs(
      query(
        collection(db, B2B_CONFIG_COLLECTION, 'default', B2B_CONFIG_CHUNKS_SUBCOLLECTION),
        limit(MAX_B2B_PDF_CHUNKS),
      ),
    ).catch(() => null);
    if (existingChunksSnap && existingChunksSnap.docs.length > 0) {
      await Promise.all(existingChunksSnap.docs.map((d) => deleteDoc(d.ref).catch(() => undefined)));
    }
    await deleteDoc(doc(db, B2B_CONFIG_COLLECTION, 'default'));
  } catch {
    // Ignore missing Firestore config doc
  }
}

export async function fetchB2BFollowUpCampaigns(): Promise<B2BFollowUpCampaign[]> {
  if (isDevE2eActive()) {
    const raw = (getDevE2eDataset()[B2B_CAMPAIGNS_COLLECTION] || []) as B2BFollowUpCampaign[];
    return [...raw].sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
  }

  const boundedSnap = await safeGetDocs(
    query(collection(db, B2B_CAMPAIGNS_COLLECTION), limit(MAX_CAMPAIGNS_QUERY)),
  );
  return boundedSnap.docs
    .map((d) => ({ ...(d.data() as B2BFollowUpCampaign), id: d.id }))
    .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
}

export async function saveB2BFollowUpCampaign(
  campaign: B2BFollowUpCampaign,
): Promise<B2BFollowUpCampaign> {
  const now = new Date().toISOString();
  const safeId = String(campaign.id || `camp_${Date.now()}`)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  const sanitizedSteps = (campaign.etapas || []).slice(0, 5).map((step, idx) => ({
    ordem: idx + 1,
    titulo: String(step.titulo || `Etapa ${idx + 1}`).trim().slice(0, 120) || `Etapa ${idx + 1}`,
    diasAposAnterior: Math.max(0, Math.min(60, Math.round(Number(step.diasAposAnterior) || 0))),
    assuntoTemplate: String(step.assuntoTemplate || 'Alianza B2B · {{empresa}}').trim().slice(0, 260),
    corpoTemplate: String(step.corpoTemplate || '').trim().slice(0, 12000),
  }));

  if (sanitizedSteps.length === 0) {
    throw new Error('A campanha precisa ter ao menos 1 etapa de cadência.');
  }

  const normalized: B2BFollowUpCampaign = {
    id: safeId,
    nome: String(campaign.nome || 'Campanha B2B').trim().slice(0, 180),
    ...(campaign.descricao?.trim()
      ? { descricao: campaign.descricao.trim().slice(0, 400) }
      : {}),
    status:
      campaign.status === 'pausada' || campaign.status === 'concluida'
        ? campaign.status
        : 'ativa',
    regiaoAlvo: String(campaign.regiaoAlvo || 'Todas').trim().slice(0, 160) || 'Todas',
    nichoAlvo: String(campaign.nichoAlvo || 'Todos').trim().slice(0, 140) || 'Todos',
    anexarPdfInstitucional: Boolean(campaign.anexarPdfInstitucional),
    intervaloEntreEnviosSeg: Math.max(
      5,
      Math.min(120, Math.round(Number(campaign.intervaloEntreEnviosSeg) || 10)),
    ),
    pararAoResponder: campaign.pararAoResponder !== false,
    etapas: sanitizedSteps,
    totalEnviados: Math.max(0, Math.min(100000, Math.round(Number(campaign.totalEnviados) || 0))),
    totalAberturasUnicas: Math.max(
      0,
      Math.min(100000, Math.round(Number(campaign.totalAberturasUnicas) || 0)),
    ),
    totalAberturas: Math.max(0, Math.min(500000, Math.round(Number(campaign.totalAberturas) || 0))),
    ...(campaign.ultimoDisparoEm ? { ultimoDisparoEm: campaign.ultimoDisparoEm.slice(0, 64) } : {}),
    createdBy: String(campaign.createdBy || 'admin').trim().slice(0, 200) || 'admin',
    createdAt: campaign.createdAt || now,
    updatedAt: now,
  };

  const payload = stripUndefined(normalized as unknown as Record<string, unknown>);

  if (isDevE2eActive()) {
    devE2eSaveDocument(B2B_CAMPAIGNS_COLLECTION, safeId, payload, false);
    return normalized;
  }

  await setDoc(doc(db, B2B_CAMPAIGNS_COLLECTION, safeId), payload, { merge: false });
  return normalized;
}

export async function deleteB2BFollowUpCampaign(campaignId: string): Promise<void> {
  if (isDevE2eActive()) {
    devE2eDeleteDocument(B2B_CAMPAIGNS_COLLECTION, campaignId);
    return;
  }
  await deleteDoc(doc(db, B2B_CAMPAIGNS_COLLECTION, campaignId));
}

export async function fetchB2BTrackingSummary(): Promise<B2BTrackingSummaryResponse> {
  if (isDevE2eActive()) {
    return {
      ok: true,
      totals: { sentCount: 0, uniqueOpens: 0, totalOpens: 0, openRatePct: 0 },
      campaigns: {},
      recentDeliveries: [],
    };
  }
  const res = await fetchB2BAuthed('/api/b2b/tracking/summary', { includeJson: false });
  return parseJsonOrThrow<B2BTrackingSummaryResponse>(res);
}

export async function registerB2BAssistedDelivery(params: {
  campaignId?: string;
  campaignName?: string;
  prospectId?: string;
  prospectName?: string;
  prospectEmpresa?: string;
  to: string;
  subject: string;
  stepOrder?: number;
  stepTitle?: string;
  transport: B2BDeliveryTransport;
}): Promise<{ ok: true; record: B2BTrackedDeliveryRecord }> {
  const res = await fetchB2BAuthed('/api/b2b/tracking/register', {
    method: 'POST',
    includeJson: true,
    body: JSON.stringify(params),
  });
  return parseJsonOrThrow<{ ok: true; record: B2BTrackedDeliveryRecord }>(res);
}

export async function triggerB2BTestOpenEvent(
  token: string,
): Promise<{ ok: true; record: B2BTrackedDeliveryRecord }> {
  const res = await fetchB2BAuthed('/api/b2b/tracking/test-open', {
    method: 'POST',
    includeJson: true,
    body: JSON.stringify({ token }),
  });
  return parseJsonOrThrow<{ ok: true; record: B2BTrackedDeliveryRecord }>(res);
}

export async function sendB2BEmailViaServer(params: {
  to: string;
  cc?: string;
  subject: string;
  body: string;
  attachPinnedPdf: boolean;
  campaignId?: string;
  campaignName?: string;
  prospectId?: string;
  prospectName?: string;
  prospectEmpresa?: string;
  stepOrder?: number;
  stepTitle?: string;
}): Promise<B2BSendEmailResult> {
  const sendOnce = async () =>
    fetchB2BAuthed('/api/b2b/send', {
      method: 'POST',
      includeJson: true,
      body: JSON.stringify({
        ...params,
        requirePinnedPdf: params.attachPinnedPdf,
      }),
    });

  let res = await sendOnce();
  if (res.status === 409 && params.attachPinnedPdf) {
    const payload = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
    if (payload.code === 'PINNED_PDF_MISSING') {
      const restored = await rehydratePinnedPdfToServer();
      if (restored) {
        res = await sendOnce();
      } else {
        throw new Error(
          payload.error ||
            'O PDF institucional fixado não está disponível no servidor. Clique em "Fixar PDF" para reenviá-lo.',
        );
      }
    } else {
      throw new Error(payload.error || `Erro HTTP ${res.status} ao comunicar com o servidor.`);
    }
  }
  return parseJsonOrThrow<B2BSendEmailResult>(res);
}

export async function sendB2BTestEmailViaServer(to?: string): Promise<B2BTestEmailResult> {
  // Ensure the server container has our persisted PDF before running the live test email
  const local = await loadPinnedPdfFromLocalStore();
  if (local) {
    await uploadPdfBytesToServerOnly(local.bytes, local.config.filename).catch(() => undefined);
  }
  const res = await fetchB2BAuthed('/api/b2b/test-mail', {
    method: 'POST',
    includeJson: true,
    body: JSON.stringify({ to }),
  });
  return parseJsonOrThrow<B2BTestEmailResult>(res);
}

export async function downloadPinnedB2BPdf(filename: string): Promise<void> {
  const res = await fetchB2BAuthed('/api/b2b/attachment/download', { includeJson: false });
  let blob: Blob;
  if (res.ok) {
    blob = await res.blob();
  } else {
    const persisted = await loadBestPersistedPinnedPdf();
    if (!persisted) {
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(payload.error || 'Não foi possível baixar o PDF institucional.');
    }
    const copy = new Uint8Array(persisted.bytes.byteLength);
    copy.set(persisted.bytes);
    blob = new Blob([copy], { type: 'application/pdf' });
    // Opportunistically restore to the server container in the background
    void uploadPdfBytesToServerOnly(persisted.bytes, persisted.config.filename).catch(() => undefined);
  }
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename || 'DM Integra Chile - Alianza B2B (ES).pdf';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
}
