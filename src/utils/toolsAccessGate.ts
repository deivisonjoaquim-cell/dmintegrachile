import type { User } from 'firebase/auth';
import type { Lead, UserProfile } from '../types/domain';
import type { ExtendedToolId } from './breakthroughToolsEngine';

export const TOOLS_ACCESS_STORAGE_KEY = 'dm_tools_registered_profile_v1';

/**
 * Tools available for interactive live preview before free registration.
 * All remaining tools, synced cross-tool persistence, and PDF export require quick signup.
 */
export const PREVIEW_FREE_TOOL_IDS: readonly ExtendedToolId[] = ['quiz_visto'];

export function isToolPreviewAvailable(toolId: ExtendedToolId): boolean {
  return PREVIEW_FREE_TOOL_IDS.includes(toolId);
}

export interface ToolRegisteredProfile {
  nome: string;
  email: string;
  whatsapp: string;
  cidadeUf?: string;
  authMethod: 'form' | 'google';
  leadId?: string;
  registeredAt: string;
  lgpdAceito: boolean;
}

export interface ToolRegistrationFormInput {
  nome: string;
  whatsapp: string;
  email: string;
  cidadeUf?: string;
  lgpdAceito: boolean;
  honeypot?: string;
}

export interface ToolRegistrationValidationResult {
  valid: boolean;
  errorCode: 'none' | 'bot' | 'nome' | 'whatsapp' | 'email' | 'lgpd';
  normalized: {
    nome: string;
    whatsapp: string;
    email: string;
    cidadeUf: string;
  };
}

interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateToolRegistrationInput(
  input: ToolRegistrationFormInput,
): ToolRegistrationValidationResult {
  const nome = String(input.nome || '').trim().slice(0, 200);
  const whatsapp = String(input.whatsapp || '').trim().slice(0, 40);
  const email = String(input.email || '').trim().toLowerCase().slice(0, 200);
  const cidadeUf = String(input.cidadeUf || '').trim().slice(0, 150);

  if (String(input.honeypot || '').trim().length > 0) {
    return { valid: false, errorCode: 'bot', normalized: { nome, whatsapp, email, cidadeUf } };
  }
  if (nome.length < 2) {
    return { valid: false, errorCode: 'nome', normalized: { nome, whatsapp, email, cidadeUf } };
  }
  const phoneDigits = whatsapp.replace(/\D/g, '');
  if (phoneDigits.length < 8 || whatsapp.length < 6) {
    return { valid: false, errorCode: 'whatsapp', normalized: { nome, whatsapp, email, cidadeUf } };
  }
  if (!EMAIL_REGEX.test(email)) {
    return { valid: false, errorCode: 'email', normalized: { nome, whatsapp, email, cidadeUf } };
  }
  if (!input.lgpdAceito) {
    return { valid: false, errorCode: 'lgpd', normalized: { nome, whatsapp, email, cidadeUf } };
  }

  return {
    valid: true,
    errorCode: 'none',
    normalized: { nome, whatsapp, email, cidadeUf },
  };
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readToolRegisteredProfile(
  storage: StorageLike | null = getDefaultStorage(),
): ToolRegisteredProfile | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(TOOLS_ACCESS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ToolRegisteredProfile> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    const nome = String(parsed.nome || '').trim();
    const email = String(parsed.email || '').trim().toLowerCase();
    const whatsapp = String(parsed.whatsapp || '').trim();
    if (nome.length < 2 || !EMAIL_REGEX.test(email)) return null;
    if (parsed.authMethod !== 'google' && whatsapp.replace(/\D/g, '').length < 8) return null;
    return {
      nome: nome.slice(0, 200),
      email: email.slice(0, 200),
      whatsapp: whatsapp.slice(0, 40),
      cidadeUf: typeof parsed.cidadeUf === 'string' && parsed.cidadeUf.trim() ? parsed.cidadeUf.trim().slice(0, 150) : undefined,
      authMethod: parsed.authMethod === 'google' ? 'google' : 'form',
      leadId: typeof parsed.leadId === 'string' && parsed.leadId.trim() ? parsed.leadId.trim().slice(0, 128) : undefined,
      registeredAt:
        typeof parsed.registeredAt === 'string' && parsed.registeredAt.trim()
          ? parsed.registeredAt
          : new Date().toISOString(),
      lgpdAceito: parsed.lgpdAceito !== false,
    };
  } catch {
    return null;
  }
}

export function writeToolRegisteredProfile(
  profile: ToolRegisteredProfile,
  storage: StorageLike | null = getDefaultStorage(),
): ToolRegisteredProfile {
  const sanitized: ToolRegisteredProfile = {
    nome: profile.nome.trim().slice(0, 200),
    email: profile.email.trim().toLowerCase().slice(0, 200),
    whatsapp: profile.whatsapp.trim().slice(0, 40),
    cidadeUf: profile.cidadeUf?.trim() ? profile.cidadeUf.trim().slice(0, 150) : undefined,
    authMethod: profile.authMethod === 'google' ? 'google' : 'form',
    leadId: profile.leadId?.trim() ? profile.leadId.trim().slice(0, 128) : undefined,
    registeredAt: profile.registeredAt || new Date().toISOString(),
    lgpdAceito: Boolean(profile.lgpdAceito),
  };
  if (storage) {
    try {
      storage.setItem(TOOLS_ACCESS_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }
  return sanitized;
}

export function clearToolRegisteredProfile(
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(TOOLS_ACCESS_STORAGE_KEY);
  } catch {
    // Ignore storage restriction
  }
}

export function resolveEffectiveToolRegistrant(params: {
  userProfile?: Pick<UserProfile, 'nome' | 'email' | 'createdAt'> | null;
  firebaseUser?: Pick<User, 'displayName' | 'email'> | null;
  storedProfile?: ToolRegisteredProfile | null;
}): ToolRegisteredProfile | null {
  const authEmail = (params.userProfile?.email || params.firebaseUser?.email || '').trim().toLowerCase();
  if (authEmail && EMAIL_REGEX.test(authEmail)) {
    const authName =
      (params.userProfile?.nome || params.firebaseUser?.displayName || authEmail.split('@')[0] || 'Usuário')
        .trim()
        .slice(0, 200);
    return {
      nome: authName.length >= 2 ? authName : 'Usuário',
      email: authEmail,
      whatsapp: params.storedProfile?.whatsapp || '',
      cidadeUf: params.storedProfile?.cidadeUf,
      authMethod: 'google',
      leadId: params.storedProfile?.leadId,
      registeredAt: params.userProfile?.createdAt || params.storedProfile?.registeredAt || new Date().toISOString(),
      lgpdAceito: true,
    };
  }

  if (params.storedProfile && params.storedProfile.nome.trim().length >= 2 && EMAIL_REGEX.test(params.storedProfile.email)) {
    return params.storedProfile;
  }

  return null;
}

export function buildToolRegistrationLeadPayload(params: {
  nome: string;
  whatsapp: string;
  email: string;
  cidadeUf?: string;
  activeToolId: ExtendedToolId;
  activeToolLabel: string;
  nowIso?: string;
}): Omit<Lead, 'id' | 'createdAt' | 'statusFunil'> {
  const nowIso = params.nowIso || new Date().toISOString();
  const cleanName = params.nome.trim().slice(0, 200);
  const cleanPhone = params.whatsapp.trim().slice(0, 40);
  const cleanEmail = params.email.trim().toLowerCase().slice(0, 200);
  const cleanCity = (params.cidadeUf || '').trim().slice(0, 150) || 'Brasil';
  const cleanToolLabel = params.activeToolLabel.trim().slice(0, 120);

  const notesBody = [
    `[CADASTRO DE ACESSO · CENTRAL DE FERRAMENTAS]`,
    `Ferramenta de entrada: ${cleanToolLabel} (${params.activeToolId})`,
    `Cidade/UF informada: ${cleanCity}`,
    `Consentimento LGPD confirmado em ${nowIso}.`,
  ]
    .join('\n')
    .slice(0, 5800);

  return {
    nome: cleanName,
    whatsapp: cleanPhone,
    email: cleanEmail,
    cidadeUf: cleanCity,
    origem: 'Site',
    interesse: `Ferramentas · ${cleanToolLabel}`.slice(0, 200),
    subcategoriaSugerida: 'Planejamento Migratório · Ferramentas',
    temperatura: 'Morno',
    prioridade: 'Média',
    statusConclusao: 'Concluído',
    utmSource: 'ferramentas_gratuitas',
    utmMedium: 'cadastro_obrigatorio_ferramentas',
    utmCampaign: params.activeToolId,
    notas: notesBody,
    lgpdAceito: true,
    lgpdVersao: '1.0',
    lgpdData: nowIso,
  };
}
