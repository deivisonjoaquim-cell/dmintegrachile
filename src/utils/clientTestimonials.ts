import type { ClientTestimonial, EmpresaConfig } from '../types/domain';
import { sanitizeFirestoreData } from './firestoreUtils';

export type LegacyAuthorizedTestimonial = NonNullable<
  EmpresaConfig['depoimentosAutorizados']
>[number];

export interface PublicTestimonialDisplayItem {
  id: string;
  nome: string;
  cidadeOrigem?: string;
  cidadeDestino?: string;
  subcategoria?: string;
  depoimento: string;
  avaliacao?: number;
  createdAt?: string;
  source: 'firestore' | 'legacy';
}

export interface BuildTestimonialInput {
  id: string;
  nome: string;
  cidadeOrigem?: string;
  cidadeDestino?: string;
  tipoVisto?: string;
  categoriaParceiro?: string;
  depoimento: string;
  videoUrl?: string;
  videoMimeType?: string;
  duracaoSegundos?: number;
  avaliacao?: number;
  autorizado: boolean;
  nowIso?: string;
  /** Only trusted staff callers may pre-approve; non-staff is always forced to false. */
  allowStaffPreApproval?: boolean;
  aprovado?: boolean;
}

const SAFE_TESTIMONIAL_VIDEO_RE = /^\/uploads\/testimonials\/[a-zA-Z0-9_\-.]+$/;
const VALID_DOC_ID_RE = /^[a-zA-Z0-9_\-]+$/;

export function validateTestimonialDraft(input: {
  nome: string;
  depoimento: string;
  autorizado: boolean;
  avaliacao?: number;
}): { ok: true } | { ok: false; reason: 'nome_curto' | 'depoimento_curto' | 'sem_autorizacao' } {
  const nome = (input.nome || '').trim();
  const depoimento = (input.depoimento || '').trim();
  if (nome.length < 2) return { ok: false, reason: 'nome_curto' };
  if (depoimento.length < 10) return { ok: false, reason: 'depoimento_curto' };
  if (!input.autorizado) return { ok: false, reason: 'sem_autorizacao' };
  return { ok: true };
}

/**
 * Builds a Firestore payload strictly conforming to `isValidClientTestimonial` in firestore.rules.
 * Non-staff submissions MUST always persist `aprovado: false` so moderation happens in the admin panel.
 */
export function buildClientTestimonialPayload(input: BuildTestimonialInput): ClientTestimonial {
  const validation = validateTestimonialDraft({
    nome: input.nome,
    depoimento: input.depoimento,
    autorizado: input.autorizado,
    avaliacao: input.avaliacao,
  });
  if (!validation.ok) {
    throw new Error(`TESTIMONIAL_INVALID:${validation.reason}`);
  }
  if (!VALID_DOC_ID_RE.test(input.id)) {
    throw new Error('TESTIMONIAL_INVALID:id');
  }

  const now = input.nowIso || new Date().toISOString();
  const safeVideoUrl =
    input.videoUrl && SAFE_TESTIMONIAL_VIDEO_RE.test(input.videoUrl)
      ? input.videoUrl.slice(0, 500)
      : '';

  const approved = Boolean(input.allowStaffPreApproval && input.aprovado);

  return sanitizeFirestoreData<ClientTestimonial>({
    id: input.id,
    nome: input.nome.trim().slice(0, 140),
    cidadeOrigem: (input.cidadeOrigem || '').trim().slice(0, 120),
    cidadeDestino: (input.cidadeDestino || '').trim().slice(0, 120),
    tipoVisto: (input.tipoVisto || '').trim().slice(0, 120),
    categoriaParceiro: (input.categoriaParceiro || '').trim().slice(0, 100),
    depoimento: input.depoimento.trim().slice(0, 1200),
    videoUrl: safeVideoUrl,
    videoMimeType: safeVideoUrl ? (input.videoMimeType || 'video/webm').slice(0, 60) : '',
    duracaoSegundos: safeVideoUrl
      ? Math.max(0, Math.min(45, Math.round(Number(input.duracaoSegundos || 0))))
      : 0,
    avaliacao: Math.max(1, Math.min(5, Math.round(Number(input.avaliacao ?? 5)))),
    autorizado: true,
    aprovado: approved,
    honeypot: '',
    createdAt: now,
    updatedAt: now,
  });
}

function normalizeDedupKey(nome: string, depoimento: string): string {
  return `${nome}::${depoimento}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Merges real approved+authorized Firestore testimonials with any legacy config records,
 * filtering out unapproved/unauthorized/blank entries and deduplicating cleanly.
 */
export function mergeVerifiedTestimonials(
  cloudItems: ClientTestimonial[] | undefined | null,
  legacyItems: EmpresaConfig['depoimentosAutorizados'] | undefined | null,
  maxItems = 12,
): PublicTestimonialDisplayItem[] {
  const seenIds = new Set<string>();
  const seenContent = new Set<string>();
  const result: PublicTestimonialDisplayItem[] = [];

  const cloudSorted = [...(cloudItems || [])]
    .filter((item) => item && item.aprovado === true && item.autorizado === true)
    .filter((item) => (item.nome || '').trim().length >= 2 && (item.depoimento || '').trim().length >= 10)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

  for (const item of cloudSorted) {
    const contentKey = normalizeDedupKey(item.nome, item.depoimento);
    if (seenIds.has(item.id) || seenContent.has(contentKey)) continue;
    seenIds.add(item.id);
    seenContent.add(contentKey);
    result.push({
      id: item.id,
      nome: item.nome.trim(),
      cidadeOrigem: item.cidadeOrigem?.trim() || undefined,
      cidadeDestino: item.cidadeDestino?.trim() || undefined,
      subcategoria: item.tipoVisto?.trim() || item.categoriaParceiro?.trim() || undefined,
      depoimento: item.depoimento.trim(),
      avaliacao: item.avaliacao,
      createdAt: item.createdAt,
      source: 'firestore',
    });
  }

  for (const item of legacyItems || []) {
    if (!item || !item.autorizado) continue;
    const nome = (item.nome || '').trim();
    const depoimento = (item.depoimento || '').trim();
    if (nome.length < 2 || depoimento.length < 10) continue;
    const contentKey = normalizeDedupKey(nome, depoimento);
    if (seenIds.has(item.id) || seenContent.has(contentKey)) continue;
    seenIds.add(item.id);
    seenContent.add(contentKey);
    result.push({
      id: item.id,
      nome,
      cidadeOrigem: item.cidadeOrigem?.trim() || undefined,
      subcategoria: item.subcategoria?.trim() || undefined,
      depoimento,
      createdAt: item.dataAutorizacao || undefined,
      source: 'legacy',
    });
  }

  return maxItems > 0 ? result.slice(0, maxItems) : result;
}

export function splitTestimonialsByStatus(items: ClientTestimonial[]): {
  pending: ClientTestimonial[];
  approved: ClientTestimonial[];
} {
  const sorted = [...items].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const pending: ClientTestimonial[] = [];
  const approved: ClientTestimonial[] = [];
  for (const item of sorted) {
    if (item.aprovado && item.autorizado) {
      approved.push(item);
    } else {
      pending.push(item);
    }
  }
  return { pending, approved };
}
