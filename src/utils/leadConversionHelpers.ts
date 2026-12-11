import type {
  Client,
  ClientExtraDocumentPlanItem,
  Lead,
  PaidConsultancyModality,
  UserRole,
} from '../types/domain';

function cleanDigits(value?: string): string {
  return (value || '').replace(/\D/g, '');
}

function normalizeEmail(value?: string): string {
  return (value || '').trim().toLowerCase();
}

/**
 * Localiza cliente existente compatível com um lead por ID convertido, e-mail ou WhatsApp.
 * Prioriza registros ativos (não arquivados), mas retorna arquivado caso seja a única correspondência
 * para que a conversão possa reativá-lo em vez de duplicar ou deixá-lo invisível.
 */
export function findMatchingClientForLead(lead: Lead, clients: Client[]): Client | undefined {
  if (lead.convertedClientId) {
    const byId = clients.find((c) => c.id === lead.convertedClientId);
    if (byId) return byId;
  }

  const leadEmail = normalizeEmail(lead.email);
  const leadPhone = cleanDigits(lead.whatsapp);

  const matches = clients.filter((c) => {
    const emailMatch = Boolean(leadEmail && normalizeEmail(c.email) === leadEmail);
    const phoneMatch = Boolean(leadPhone && leadPhone.length >= 8 && cleanDigits(c.whatsapp) === leadPhone);
    return emailMatch || phoneMatch;
  });

  if (matches.length === 0) return undefined;
  return matches.find((c) => !c.arquivado) || matches[0];
}

/**
 * Verifica se o lead já possui uma ficha de cliente ativa (não arquivada) correspondente.
 */
export function hasActiveLinkedClient(lead: Lead, clients: Client[]): boolean {
  const matched = findMatchingClientForLead(lead, clients);
  return Boolean(matched && !matched.arquivado);
}

/**
 * Identifica leads que foram marcados como Fechado (ou que carregam IDs de conversão),
 * mas ainda não possuem ficha de cliente ativa correspondente na coleção `clients`.
 */
export function findOrphanedConvertedLeads(leads: Lead[], clients: Client[]): Lead[] {
  return leads.filter((lead) => {
    const markedConverted =
      lead.statusFunil === 'Fechado' ||
      Boolean(lead.convertedCaseId) ||
      Boolean(lead.convertedClientId);
    if (!markedConverted) return false;
    return !hasActiveLinkedClient(lead, clients);
  });
}

/**
 * Determina se mover/salvar um lead com `nextStatusFunil` deve acionar conversão automática
 * em Cliente + Processo.
 */
export function shouldAutoConvertOnStageChange(
  lead: Lead,
  nextStatusFunil: Lead['statusFunil'],
  clients: Client[],
  role: UserRole,
): boolean {
  if (nextStatusFunil !== 'Fechado') return false;
  if (role !== 'admin' && role !== 'consultor') return false;
  return !hasActiveLinkedClient(lead, clients);
}

/**
 * Constrói payload de `Client` derivado de um `Lead` rigorosamente dentro dos limites
 * exigidos por `firestore.rules` (`isValidClient`), evitando falhas silenciosas de permissão.
 */
export function buildClientPayloadFromLead(params: {
  clientId: string;
  lead: Lead;
  modality: PaidConsultancyModality;
  extraDocuments?: ClientExtraDocumentPlanItem[];
  nowIso?: string;
}): Client {
  const { clientId, lead, modality, extraDocuments, nowIso = new Date().toISOString() } = params;

  const rawNome = (lead.nome || '').trim();
  const safeNome = (rawNome.length >= 2 ? rawNome : `${rawNome || 'Cliente'} Lead`).slice(0, 200);

  const rawEmail = normalizeEmail(lead.email);
  const safeEmail = (rawEmail.length >= 3 ? rawEmail : `lead-${clientId}@pendente.local`).slice(0, 200);

  const safeWhatsapp = (lead.whatsapp || '').trim().slice(0, 40);
  const safeEndereco = (lead.cidadeUf || '').trim().slice(0, 300);
  const safeObjetivo = (lead.interesse || lead.subcategoriaSugerida || '').trim().slice(0, 200);
  const safeLgpdVersao = (lead.lgpdVersao || '').trim().slice(0, 30);
  const safeLgpdEm = (lead.lgpdData || '').trim().slice(0, 64);

  const payload: Client = {
    id: clientId,
    nomeCompleto: safeNome,
    cpf: '',
    email: safeEmail,
    whatsapp: safeWhatsapp,
    nacionalidade: lead.respostasTriagem?.nacionalidadeBrasileira === false ? 'Estrangeira' : 'Brasileira',
    ...(safeEndereco ? { enderecoCompleto: safeEndereco } : {}),
    ...(safeObjetivo ? { objetivoChile: safeObjetivo } : {}),
    portalLiberado: false,
    statusAcessoPortal: 'Pendente liberação',
    modalidadeConsultoria: modality,
    arquivado: false,
    lgpdAceito: Boolean(lead.lgpdAceito),
    ...(safeLgpdEm ? { lgpdAceitoEm: safeLgpdEm } : {}),
    ...(safeLgpdVersao ? { lgpdVersao: safeLgpdVersao } : {}),
    ...(extraDocuments && extraDocuments.length > 0
      ? { documentosExtrasPlanejados: extraDocuments.slice(0, 40) }
      : {}),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return payload;
}
