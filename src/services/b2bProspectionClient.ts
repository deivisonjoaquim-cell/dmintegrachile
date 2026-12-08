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
  devE2eDeleteDocument,
  devE2eSaveDocument,
  getDevE2eDataset,
  isDevE2eActive,
} from '../utils/devE2eBridge';
import { safeGetDocs } from '../utils/firestoreQuotaGuard';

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

export interface B2BSearchLeadsResult {
  leads: VerifiedProspectCandidate[];
  discardedDuplicates: number;
  discardedInvalid: number;
  groundingSources: B2BGroundingSource[];
  model: string;
  provider?: 'gemini' | 'free_chile_web';
  providerLabel?: string;
  fallbackNotice?: string;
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

async function getAuthHeaders(includeJson = true): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // Allow E2E / unauthenticated error handling from server
  }
  return headers;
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

  const headers = await getAuthHeaders(false);
  const res = await fetch('/api/b2b/status', { headers });
  return parseJsonOrThrow<B2BServerStatusResponse>(res);
}

export async function searchB2BLeadsViaGemini(params: {
  regiao: string;
  nicho: string;
  quantidade: number;
  existingEmails: string[];
}): Promise<B2BSearchLeadsResult> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/b2b/search', {
    method: 'POST',
    headers,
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
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/b2b/draft', {
    method: 'POST',
    headers,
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

  const form = new FormData();
  form.append('file', file);
  const headers = await getAuthHeaders(false);
  const res = await fetch('/api/b2b/attachment', {
    method: 'POST',
    headers,
    body: form,
  });
  const data = await parseJsonOrThrow<{ ok: boolean; pinnedAttachment: B2BProspectionAttachmentConfig }>(res);
  try {
    await setDoc(
      doc(db, B2B_CONFIG_COLLECTION, 'default'),
      stripUndefined(data.pinnedAttachment as unknown as Record<string, unknown>),
      { merge: false },
    );
  } catch {
    // Server disk metadata remains authoritative even if Firestore metadata sync is skipped
  }
  return data.pinnedAttachment;
}

export async function removePinnedB2BPdf(): Promise<void> {
  if (isDevE2eActive()) {
    devE2eDeleteDocument(B2B_CONFIG_COLLECTION, 'default');
    return;
  }
  const headers = await getAuthHeaders(false);
  const res = await fetch('/api/b2b/attachment', {
    method: 'DELETE',
    headers,
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
  try {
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
  const headers = await getAuthHeaders(false);
  const res = await fetch('/api/b2b/tracking/summary', { headers });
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
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/b2b/tracking/register', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  return parseJsonOrThrow<{ ok: true; record: B2BTrackedDeliveryRecord }>(res);
}

export async function triggerB2BTestOpenEvent(
  token: string,
): Promise<{ ok: true; record: B2BTrackedDeliveryRecord }> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/b2b/tracking/test-open', {
    method: 'POST',
    headers,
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
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/b2b/send', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  return parseJsonOrThrow<B2BSendEmailResult>(res);
}

export async function sendB2BTestEmailViaServer(to?: string): Promise<B2BTestEmailResult> {
  const headers = await getAuthHeaders(true);
  const res = await fetch('/api/b2b/test-mail', {
    method: 'POST',
    headers,
    body: JSON.stringify({ to }),
  });
  return parseJsonOrThrow<B2BTestEmailResult>(res);
}

export async function downloadPinnedB2BPdf(filename: string): Promise<void> {
  const headers = await getAuthHeaders(false);
  const res = await fetch('/api/b2b/attachment/download', { headers });
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(payload.error || 'Não foi possível baixar o PDF institucional.');
  }
  const blob = await res.blob();
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename || 'DM Integra Chile - Alianza B2B (ES).pdf';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
}
