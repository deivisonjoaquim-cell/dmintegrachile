/**
 * Construtores estritos de payloads parciais (`updateDoc`) para mutações do Portal do Cliente.
 *
 * Cada função garante que APENAS as chaves explicitamente autorizadas nas regras
 * `affectedKeys().hasOnly(...)` de `firestore.rules` sejam enviadas ao Firestore,
 * eliminando rejeições por campos extras (ex.: `id`, `email`, `statusAcessoPortal`, etc.).
 */

export const CLIENT_ALLOWED_SELF_UPDATE_KEYS = [
  'nomeCompleto',
  'whatsapp',
  'cpf',
  'dataNascimento',
  'estadoCivil',
  'nacionalidade',
  'naturalidade',
  'enderecoCompleto',
  'profissao',
  'escolaridade',
  'passaporte',
  'preferenciaContato',
  'contatoEmergencia',
  'objetivoChile',
  'dataPrevistaMudanca',
  'lgpdAceito',
  'lgpdAceitoEm',
  'lgpdVersao',
  'updatedAt',
] as const;

export const USER_PROFILE_ALLOWED_SELF_UPDATE_KEYS = [
  'nome',
  'whatsapp',
  'cpf',
  'dataNascimento',
  'estadoCivil',
  'nacionalidade',
  'naturalidade',
  'profissao',
  'escolaridade',
  'enderecoCompleto',
  'passaporteNumero',
  'passaporteValidade',
  'preferenciaContato',
  'contatoEmergencia',
  'objetivoChile',
  'dataPrevistaMudanca',
  'updatedAt',
] as const;

export const GENERATED_DOC_ALLOWED_CLIENT_KEYS = [
  'confirmadoLeituraEm',
  'confirmadoLeituraPor',
  'status',
  'assinaturaUrl',
  'assinaturaDataUrl',
  'assinadoEm',
  'assinaturaMetodo',
  'assinadoPorNome',
  'assinadoPorEmail',
  'assinadoPorDocumento',
  'assinaturaHashSha256',
  'assinaturaUserAgent',
  'assinaturaAceiteTermo',
  'updatedAt',
] as const;

export const BUDGET_ALLOWED_CLIENT_KEYS = [
  'status',
  'aprovadoEm',
  'updatedAt',
] as const;

export const FINANCIAL_RECORD_ALLOWED_CLIENT_KEYS = [
  'comprovanteUrl',
  'updatedAt',
] as const;

export const NOTIFICATION_ALLOWED_CLIENT_KEYS = [
  'lida',
  'lidaEm',
  'updatedAt',
] as const;

export const CASE_ALLOWED_CLIENT_NPS_KEYS = [
  'npsNota',
  'npsComentario',
  'updatedAt',
] as const;

export type PreferenciaContatoValue = 'WhatsApp' | 'E-mail' | 'Ligação' | '';

export interface ClientBasicProfileInput {
  nomeCompleto: string;
  whatsapp?: string;
  cpf?: string;
  dataNascimento?: string;
  estadoCivil?: string;
  nacionalidade?: string;
  naturalidade?: string;
  enderecoCompleto?: string;
  profissao?: string;
  escolaridade?: string;
  passaporte?: string | { numero?: string; emissao?: string; validade?: string };
  passaporteNumero?: string;
  passaporteValidade?: string;
  preferenciaContato?: PreferenciaContatoValue;
  contatoEmergencia?: string;
  objetivoChile?: string;
  dataPrevistaMudanca?: string;
}

const VALID_PREFERENCIA_CONTATO = new Set(['WhatsApp', 'E-mail', 'Ligação']);

function sanitizePreferenciaContato(raw?: string): PreferenciaContatoValue {
  const trimmed = (raw ?? '').trim();
  return VALID_PREFERENCIA_CONTATO.has(trimmed) ? (trimmed as PreferenciaContatoValue) : '';
}

export function buildClientPersonalDataPatch(
  input: ClientBasicProfileInput,
  nowIso = new Date().toISOString(),
): Record<string, unknown> {
  const nome = input.nomeCompleto.trim().slice(0, 200);
  if (nome.length < 2) {
    throw new Error('Informe seu nome completo (mínimo de 2 caracteres).');
  }
  const patch: Record<string, unknown> = {
    nomeCompleto: nome,
    whatsapp: (input.whatsapp ?? '').trim().slice(0, 40),
    enderecoCompleto: (input.enderecoCompleto ?? '').trim().slice(0, 300),
    profissao: (input.profissao ?? '').trim().slice(0, 160),
    updatedAt: nowIso,
  };
  if (input.cpf !== undefined) {
    patch.cpf = input.cpf.trim().slice(0, 20);
  }
  if (input.dataNascimento !== undefined) {
    patch.dataNascimento = input.dataNascimento.trim().slice(0, 30);
  }
  if (input.estadoCivil !== undefined) {
    patch.estadoCivil = input.estadoCivil.trim().slice(0, 60);
  }
  if (input.nacionalidade !== undefined) {
    patch.nacionalidade = input.nacionalidade.trim().slice(0, 80);
  }
  if (input.naturalidade !== undefined) {
    patch.naturalidade = input.naturalidade.trim().slice(0, 120);
  }
  if (input.escolaridade !== undefined) {
    patch.escolaridade = input.escolaridade.trim().slice(0, 120);
  }
  if (input.passaporte !== undefined) {
    if (typeof input.passaporte === 'string') {
      patch.passaporte = input.passaporte.trim().slice(0, 60);
    } else if (input.passaporte && typeof input.passaporte === 'object') {
      const passObj: Record<string, string> = {};
      if (input.passaporte.numero !== undefined) {
        passObj.numero = input.passaporte.numero.trim().slice(0, 60);
      }
      if (input.passaporte.emissao !== undefined) {
        passObj.emissao = input.passaporte.emissao.trim().slice(0, 30);
      }
      if (input.passaporte.validade !== undefined) {
        passObj.validade = input.passaporte.validade.trim().slice(0, 30);
      }
      patch.passaporte = passObj;
    }
  } else if (input.passaporteNumero !== undefined || input.passaporteValidade !== undefined) {
    patch.passaporte = {
      numero: (input.passaporteNumero ?? '').trim().slice(0, 60),
      validade: (input.passaporteValidade ?? '').trim().slice(0, 30),
    };
  }
  if (input.preferenciaContato !== undefined) {
    patch.preferenciaContato = sanitizePreferenciaContato(input.preferenciaContato);
  }
  if (input.contatoEmergencia !== undefined) {
    patch.contatoEmergencia = input.contatoEmergencia.trim().slice(0, 200);
  }
  if (input.objetivoChile !== undefined) {
    patch.objetivoChile = input.objetivoChile.trim().slice(0, 200);
  }
  if (input.dataPrevistaMudanca !== undefined) {
    patch.dataPrevistaMudanca = input.dataPrevistaMudanca.trim().slice(0, 40);
  }
  return patch;
}

export function buildUserBasicProfilePatch(
  input: ClientBasicProfileInput,
  nowIso = new Date().toISOString(),
): Record<string, unknown> {
  const nome = input.nomeCompleto.trim().slice(0, 200);
  if (nome.length < 2) {
    throw new Error('Informe seu nome completo (mínimo de 2 caracteres).');
  }
  const passNum =
    typeof input.passaporte === 'string'
      ? input.passaporte
      : input.passaporte?.numero ?? input.passaporteNumero ?? '';
  const passVal =
    typeof input.passaporte === 'object' && input.passaporte
      ? input.passaporte.validade ?? input.passaporteValidade ?? ''
      : input.passaporteValidade ?? '';

  return {
    nome,
    whatsapp: (input.whatsapp ?? '').trim().slice(0, 40),
    cpf: (input.cpf ?? '').trim().slice(0, 20),
    dataNascimento: (input.dataNascimento ?? '').trim().slice(0, 30),
    estadoCivil: (input.estadoCivil ?? '').trim().slice(0, 60),
    nacionalidade: (input.nacionalidade ?? '').trim().slice(0, 80),
    naturalidade: (input.naturalidade ?? '').trim().slice(0, 120),
    profissao: (input.profissao ?? '').trim().slice(0, 160),
    escolaridade: (input.escolaridade ?? '').trim().slice(0, 120),
    enderecoCompleto: (input.enderecoCompleto ?? '').trim().slice(0, 300),
    passaporteNumero: passNum.trim().slice(0, 60),
    passaporteValidade: passVal.trim().slice(0, 30),
    preferenciaContato: sanitizePreferenciaContato(input.preferenciaContato),
    contatoEmergencia: (input.contatoEmergencia ?? '').trim().slice(0, 200),
    objetivoChile: (input.objetivoChile ?? '').trim().slice(0, 200),
    dataPrevistaMudanca: (input.dataPrevistaMudanca ?? '').trim().slice(0, 40),
    updatedAt: nowIso,
  };
}

export function computeBasicProfileCompleteness(input: {
  nomeCompleto?: string;
  whatsapp?: string;
  cpf?: string;
  dataNascimento?: string;
  estadoCivil?: string;
  nacionalidade?: string;
  profissao?: string;
  enderecoCompleto?: string;
  passaporteNumero?: string;
}): {
  filled: number;
  total: number;
  percentage: number;
  missingLabels: string[];
} {
  const checks: Array<{ ok: boolean; label: string }> = [
    { ok: Boolean(input.nomeCompleto?.trim() && input.nomeCompleto.trim().length >= 2), label: 'Nome completo' },
    { ok: Boolean(input.whatsapp?.trim()), label: 'WhatsApp' },
    { ok: Boolean(input.cpf?.trim()), label: 'CPF' },
    { ok: Boolean(input.dataNascimento?.trim()), label: 'Data de nascimento' },
    { ok: Boolean(input.estadoCivil?.trim()), label: 'Estado civil' },
    { ok: Boolean(input.nacionalidade?.trim()), label: 'Nacionalidade' },
    { ok: Boolean(input.profissao?.trim()), label: 'Profissão' },
    { ok: Boolean(input.enderecoCompleto?.trim()), label: 'Endereço completo' },
    { ok: Boolean(input.passaporteNumero?.trim()), label: 'Passaporte' },
  ];
  const filled = checks.filter((c) => c.ok).length;
  const total = checks.length;
  return {
    filled,
    total,
    percentage: Math.round((filled / total) * 100),
    missingLabels: checks.filter((c) => !c.ok).map((c) => c.label),
  };
}

export function buildClientLgpdAcceptancePatch(
  versao: string,
  nowIso = new Date().toISOString(),
): Record<string, unknown> {
  return {
    lgpdAceito: true,
    lgpdAceitoEm: nowIso,
    lgpdVersao: (versao || '1.0').trim().slice(0, 30),
    updatedAt: nowIso,
  };
}

export function buildGeneratedDocReadConfirmPatch(
  confirmedBy: string,
  nowIso = new Date().toISOString(),
): Record<string, unknown> {
  return {
    confirmadoLeituraEm: nowIso,
    confirmadoLeituraPor: (confirmedBy || 'Cliente').trim().slice(0, 200),
    updatedAt: nowIso,
  };
}

export interface ClientSignaturePatchMeta {
  assinaturaMetodo?: 'desenhada' | 'tipografica' | 'pdf_anexado' | 'externa';
  assinadoPorNome?: string;
  assinadoPorEmail?: string;
  assinadoPorDocumento?: string;
  assinaturaHashSha256?: string;
  assinaturaUserAgent?: string;
  assinaturaAceiteTermo?: boolean;
  confirmadoLeituraEm?: string;
  confirmadoLeituraPor?: string;
}

function appendSignatureMeta(
  target: Record<string, unknown>,
  meta?: ClientSignaturePatchMeta,
  defaultMetodo?: 'desenhada' | 'tipografica' | 'pdf_anexado' | 'externa',
): Record<string, unknown> {
  const metodo = meta?.assinaturaMetodo ?? defaultMetodo;
  if (metodo) target.assinaturaMetodo = metodo;
  if (meta?.assinadoPorNome?.trim()) {
    target.assinadoPorNome = meta.assinadoPorNome.trim().slice(0, 200);
  }
  if (meta?.assinadoPorEmail?.trim()) {
    target.assinadoPorEmail = meta.assinadoPorEmail.trim().toLowerCase().slice(0, 200);
  }
  if (meta?.assinadoPorDocumento?.trim()) {
    target.assinadoPorDocumento = meta.assinadoPorDocumento.trim().slice(0, 80);
  }
  if (meta?.assinaturaHashSha256?.trim()) {
    target.assinaturaHashSha256 = meta.assinaturaHashSha256.trim().slice(0, 128);
  }
  if (meta?.assinaturaUserAgent?.trim()) {
    target.assinaturaUserAgent = meta.assinaturaUserAgent.trim().slice(0, 300);
  }
  if (typeof meta?.assinaturaAceiteTermo === 'boolean') {
    target.assinaturaAceiteTermo = meta.assinaturaAceiteTermo;
  }
  if (meta?.confirmadoLeituraEm?.trim()) {
    target.confirmadoLeituraEm = meta.confirmadoLeituraEm.trim().slice(0, 64);
  }
  if (meta?.confirmadoLeituraPor?.trim()) {
    target.confirmadoLeituraPor = meta.confirmadoLeituraPor.trim().slice(0, 200);
  }
  return target;
}

export function buildGeneratedDocCanvasSignaturePatch(
  signatureDataUrl: string,
  nowIso = new Date().toISOString(),
  meta?: ClientSignaturePatchMeta,
): Record<string, unknown> {
  const clean = (signatureDataUrl || '').trim().replace(/\s+/g, '');
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(clean)) {
    throw new Error('Assinatura desenhada inválida. Desenhe sua assinatura novamente.');
  }
  if (clean.length > 250_000) {
    throw new Error('A imagem da assinatura excede o tamanho seguro. Limpe o quadro e assine novamente.');
  }
  return appendSignatureMeta(
    {
      assinaturaDataUrl: clean,
      status: 'Assinado',
      assinadoEm: nowIso,
      updatedAt: nowIso,
    },
    meta,
    'desenhada',
  );
}

export function buildGeneratedDocPdfSignaturePatch(
  signedPdfUrl: string,
  nowIso = new Date().toISOString(),
  meta?: ClientSignaturePatchMeta,
): Record<string, unknown> {
  const clean = (signedPdfUrl || '').trim();
  if (!clean) {
    throw new Error('Arquivo assinado inválido.');
  }
  if (clean.length > 900_000) {
    throw new Error('O arquivo assinado excede o limite de armazenamento direto (620 KB). Comprima o PDF ou assine diretamente na tela.');
  }
  return appendSignatureMeta(
    {
      assinaturaUrl: clean,
      status: 'Assinado',
      assinadoEm: nowIso,
      updatedAt: nowIso,
    },
    meta,
    'pdf_anexado',
  );
}

export function buildBudgetDecisionPatch(
  decision: 'Aprovado' | 'Recusado',
  nowIso = new Date().toISOString(),
): Record<string, unknown> {
  return {
    status: decision,
    aprovadoEm: nowIso,
    updatedAt: nowIso,
  };
}

export function buildFinancialReceiptPatch(
  comprovanteUrl: string,
  nowIso = new Date().toISOString(),
): Record<string, unknown> {
  return {
    comprovanteUrl: comprovanteUrl.trim(),
    updatedAt: nowIso,
  };
}

export function buildClientNotificationReadPatch(
  nowIso = new Date().toISOString(),
): Record<string, unknown> {
  return {
    lida: true,
    lidaEm: nowIso,
    updatedAt: nowIso,
  };
}

export function buildCaseNpsPatch(
  npsNota: number,
  npsComentario: string,
  nowIso = new Date().toISOString(),
): Record<string, unknown> {
  const safeNota = Number.isFinite(npsNota) ? Math.max(1, Math.min(5, Math.round(npsNota))) : 5;
  return {
    npsNota: safeNota,
    npsComentario: (npsComentario || '').trim().slice(0, 1500),
    updatedAt: nowIso,
  };
}

export function needsUserClientLinkSync(params: {
  persistedUserClientId?: string | null;
  persistedUserStatus?: string | null;
  matchedClientId: string;
  matchedClientPortalLiberado: boolean;
  matchedClientArquivado?: boolean;
  matchedClientUserId?: string | null;
  authUid: string;
}): {
  shouldBeActive: boolean;
  targetStatus: 'ativo' | 'pendente';
  needsUserDocUpdate: boolean;
  needsClientUserIdUpdate: boolean;
} {
  const shouldBeActive = params.matchedClientPortalLiberado === true && !params.matchedClientArquivado;
  const targetStatus: 'ativo' | 'pendente' = shouldBeActive ? 'ativo' : 'pendente';
  const needsUserDocUpdate =
    (params.persistedUserClientId || '') !== params.matchedClientId ||
    (params.persistedUserStatus || '') !== targetStatus;
  const needsClientUserIdUpdate =
    !params.matchedClientUserId || params.matchedClientUserId.trim() === '';
  return {
    shouldBeActive,
    targetStatus,
    needsUserDocUpdate,
    needsClientUserIdUpdate,
  };
}

/**
 * Mescla apenas campos em branco de uma ficha CRM (`clients/{id}`) a partir dos dados básicos
 * já preenchidos pelo cliente em `users/{uid}`, preservando integralmente dados já preenchidos no CRM.
 */
export function mergeUserBasicProfileIntoClient(
  user:
    | {
        nome?: string;
        whatsapp?: string;
        cpf?: string;
        dataNascimento?: string;
        estadoCivil?: string;
        nacionalidade?: string;
        naturalidade?: string;
        profissao?: string;
        escolaridade?: string;
        enderecoCompleto?: string;
        passaporteNumero?: string;
        passaporteValidade?: string;
        preferenciaContato?: string;
        contatoEmergencia?: string;
        objetivoChile?: string;
        dataPrevistaMudanca?: string;
      }
    | null
    | undefined,
  client: {
    nomeCompleto?: string;
    whatsapp?: string;
    cpf?: string;
    dataNascimento?: string;
    estadoCivil?: string;
    nacionalidade?: string;
    naturalidade?: string;
    profissao?: string;
    escolaridade?: string;
    enderecoCompleto?: string;
    passaporte?: string | { numero?: string; emissao?: string; validade?: string };
    preferenciaContato?: string;
    contatoEmergencia?: string;
    objetivoChile?: string;
    dataPrevistaMudanca?: string;
  },
): Record<string, unknown> | null {
  if (!user) return null;
  const patch: Record<string, unknown> = {};

  const copyIfBlank = (clientVal: string | undefined, userVal: string | undefined, key: string) => {
    const c = (clientVal || '').trim();
    const u = (userVal || '').trim();
    if (!c && u) {
      patch[key] = u;
    }
  };

  copyIfBlank(client.nomeCompleto, user.nome, 'nomeCompleto');
  copyIfBlank(client.whatsapp, user.whatsapp, 'whatsapp');
  copyIfBlank(client.cpf, user.cpf, 'cpf');
  copyIfBlank(client.dataNascimento, user.dataNascimento, 'dataNascimento');
  copyIfBlank(client.estadoCivil, user.estadoCivil, 'estadoCivil');
  copyIfBlank(client.nacionalidade, user.nacionalidade, 'nacionalidade');
  copyIfBlank(client.naturalidade, user.naturalidade, 'naturalidade');
  copyIfBlank(client.profissao, user.profissao, 'profissao');
  copyIfBlank(client.escolaridade, user.escolaridade, 'escolaridade');
  copyIfBlank(client.enderecoCompleto, user.enderecoCompleto, 'enderecoCompleto');
  copyIfBlank(client.contatoEmergencia, user.contatoEmergencia, 'contatoEmergencia');
  copyIfBlank(client.objetivoChile, user.objetivoChile, 'objetivoChile');
  copyIfBlank(client.dataPrevistaMudanca, user.dataPrevistaMudanca, 'dataPrevistaMudanca');

  if (!client.preferenciaContato?.trim() && user.preferenciaContato) {
    const sanitized = sanitizePreferenciaContato(user.preferenciaContato);
    if (sanitized) patch.preferenciaContato = sanitized;
  }

  const rawPass = client.passaporte;
  const existingNum =
    typeof rawPass === 'string'
      ? rawPass.trim()
      : rawPass && typeof rawPass === 'object'
        ? (rawPass.numero || '').trim()
        : '';
  const existingVal =
    rawPass && typeof rawPass === 'object' ? (rawPass.validade || '').trim() : '';
  const existingEmissao =
    rawPass && typeof rawPass === 'object' ? (rawPass.emissao || '').trim() : '';

  const nextNum = existingNum || (user.passaporteNumero || '').trim();
  const nextVal = existingVal || (user.passaporteValidade || '').trim();
  if ((nextNum && nextNum !== existingNum) || (nextVal && nextVal !== existingVal)) {
    patch.passaporte = {
      ...(existingEmissao ? { emissao: existingEmissao } : {}),
      numero: nextNum,
      validade: nextVal,
    };
  }

  return Object.keys(patch).length > 0 ? patch : null;
}
