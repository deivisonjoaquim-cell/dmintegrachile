export interface ClientSignupInput {
  nome: string;
  email: string;
  password: string;
  confirmPassword: string;
  lgpdAceito: boolean;
}

export interface ClientLoginInput {
  email: string;
  password: string;
}

export interface ValidationResult<T> {
  valid: boolean;
  error?: string;
  normalized?: T;
}

export interface PasswordStrengthInfo {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  meetsMinimum: boolean;
}

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeAuthEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function normalizeAuthName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 160);
}

export function isValidAuthEmail(raw: string): boolean {
  const email = normalizeAuthEmail(raw);
  return email.length >= 5 && email.length <= 200 && SIMPLE_EMAIL_REGEX.test(email);
}

export function evaluatePasswordStrength(password: string): PasswordStrengthInfo {
  const value = password || '';
  if (value.length === 0) {
    return { score: 0, label: 'Mínimo de 6 caracteres', meetsMinimum: false };
  }
  if (value.length < 6) {
    return { score: 1, label: 'Muito curta (mín. 6 caracteres)', meetsMinimum: false };
  }

  let points = 1;
  if (value.length >= 8) points += 1;
  if (/[A-Za-z]/.test(value) && /\d/.test(value)) points += 1;
  if (/[^A-Za-z0-9]/.test(value) || (/[a-z]/.test(value) && /[A-Z]/.test(value) && value.length >= 10)) {
    points += 1;
  }

  const score = Math.min(4, Math.max(1, points)) as 1 | 2 | 3 | 4;
  const labels: Record<1 | 2 | 3 | 4, string> = {
    1: 'Fraca — adicione números ou mais caracteres',
    2: 'Razoável',
    3: 'Boa',
    4: 'Forte',
  };
  return { score, label: labels[score], meetsMinimum: true };
}

export function validateClientSignupInput(
  input: ClientSignupInput,
): ValidationResult<{ nome: string; email: string; password: string }> {
  const nome = normalizeAuthName(input.nome || '');
  const email = normalizeAuthEmail(input.email || '');
  const password = input.password || '';
  const confirmPassword = input.confirmPassword || '';

  if (nome.length < 2) {
    return { valid: false, error: 'Informe seu nome completo (mínimo de 2 caracteres).' };
  }
  if (!isValidAuthEmail(email)) {
    return { valid: false, error: 'Informe um endereço de e-mail válido.' };
  }
  if (password.length < 6) {
    return { valid: false, error: 'A senha precisa ter pelo menos 6 caracteres.' };
  }
  if (password.length > 128) {
    return { valid: false, error: 'A senha deve ter no máximo 128 caracteres.' };
  }
  if (password !== confirmPassword) {
    return { valid: false, error: 'As senhas informadas não coincidem.' };
  }
  if (!input.lgpdAceito) {
    return {
      valid: false,
      error: 'Confirme o consentimento de privacidade (LGPD) para criar sua conta no Portal.',
    };
  }

  return { valid: true, normalized: { nome, email, password } };
}

export function validateClientLoginInput(
  input: ClientLoginInput,
): ValidationResult<{ email: string; password: string }> {
  const email = normalizeAuthEmail(input.email || '');
  const password = input.password || '';

  if (!isValidAuthEmail(email)) {
    return { valid: false, error: 'Informe um endereço de e-mail válido.' };
  }
  if (!password) {
    return { valid: false, error: 'Informe sua senha para entrar.' };
  }

  return { valid: true, normalized: { email, password } };
}

export function validatePasswordResetEmail(rawEmail: string): ValidationResult<{ email: string }> {
  const email = normalizeAuthEmail(rawEmail || '');
  if (!isValidAuthEmail(email)) {
    return { valid: false, error: 'Informe o e-mail cadastrado para receber o link de redefinição.' };
  }
  return { valid: true, normalized: { email } };
}

export function shouldRequireEmailVerification(
  _user: { emailVerified?: boolean | null } | null | undefined,
  _isDevE2e = false,
): boolean {
  // Não bloqueamos mais o acesso aguardando o e-mail automático do Firebase porque provedores
  // fora do Gmail (Outlook, Hotmail, iCloud, Yahoo, UOL, corporativos) frequentemente bloqueiam
  // ou descartam silenciosamente o remetente padrão do Firebase Auth. O vínculo com o processo
  // pago pode ser feito manualmente pelo administrador em 1 clique ou ao confirmar o e-mail.
  return false;
}

export function isEmailVerificationPending(
  user: { emailVerified?: boolean | null } | null | undefined,
  isDevE2e = false,
): boolean {
  if (isDevE2e || !user) return false;
  return user.emailVerified !== true;
}

export type EmailAuthErrorContext = 'login' | 'signup' | 'reset' | 'verify';

export function mapFirebaseEmailAuthErrorPT(
  err: unknown,
  context: EmailAuthErrorContext,
): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg = `${code} ${err instanceof Error ? err.message : String(err)}`;

  if (msg.includes('email-already-in-use')) {
    return 'Este e-mail já possui cadastro. Faça login na aba "Entrar com e-mail", recupere sua senha ou entre com Google.';
  }
  if (
    msg.includes('invalid-credential') ||
    msg.includes('wrong-password') ||
    msg.includes('user-not-found') ||
    msg.includes('invalid-login-credentials')
  ) {
    if (context === 'reset') {
      return 'Não encontramos uma conta com senha para este e-mail. Se você entrou antes com Google, use o botão "Continuar com Google".';
    }
    return 'E-mail ou senha incorretos. Confira os dados ou clique em "Esqueci minha senha".';
  }
  if (msg.includes('weak-password')) {
    return 'Escolha uma senha mais forte com pelo menos 6 caracteres.';
  }
  if (msg.includes('invalid-email')) {
    return 'O endereço de e-mail informado é inválido.';
  }
  if (msg.includes('too-many-requests')) {
    return 'Muitas tentativas em sequência. Aguarde alguns minutos antes de tentar novamente.';
  }
  if (msg.includes('user-disabled')) {
    return 'Esta conta está desativada no momento. Entre em contato com a equipe de consultoria.';
  }
  if (msg.includes('operation-not-allowed')) {
    return 'O cadastro por e-mail e senha ainda não foi ativado no Firebase Authentication. Ative o provedor "E-mail/senha" no console do Firebase.';
  }
  if (msg.includes('network-request-failed')) {
    return 'Sem conexão com a internet no momento. Verifique sua rede e tente novamente.';
  }

  switch (context) {
    case 'signup':
      return 'Não foi possível concluir seu cadastro agora. Tente novamente em instantes.';
    case 'reset':
      return 'Não foi possível enviar o e-mail de redefinição de senha agora. Tente novamente.';
    case 'verify':
      return 'Não foi possível reenviar o e-mail de confirmação agora. Aguarde um instante e tente novamente.';
    default:
      return 'Não foi possível entrar com e-mail e senha. Verifique seus dados e tente novamente.';
  }
}

export interface ClientEmailProviderInfo {
  isValid: boolean;
  normalizedEmail: string;
  domain: string;
  isGoogleDomain: boolean;
  providerLabel: string;
  shortTag: string;
  adminHint: string;
}

const GOOGLE_EMAIL_DOMAINS = new Set(['gmail.com', 'googlemail.com']);

const KNOWN_EXTERNAL_PROVIDERS: Array<{ domains: string[]; label: string }> = [
  {
    domains: ['outlook.com', 'outlook.com.br', 'hotmail.com', 'hotmail.com.br', 'live.com', 'msn.com'],
    label: 'Outlook / Hotmail',
  },
  {
    domains: ['icloud.com', 'me.com', 'mac.com'],
    label: 'Apple iCloud',
  },
  {
    domains: ['yahoo.com', 'yahoo.com.br', 'ymail.com'],
    label: 'Yahoo Mail',
  },
  {
    domains: ['uol.com.br', 'bol.com.br', 'terra.com.br', 'globo.com', 'globomail.com', 'ig.com.br'],
    label: 'E-mail brasileiro',
  },
  {
    domains: ['proton.me', 'protonmail.com'],
    label: 'Proton Mail',
  },
];

export function classifyClientEmailProvider(rawEmail: string | undefined | null): ClientEmailProviderInfo {
  const normalizedEmail = normalizeAuthEmail(rawEmail || '');
  if (!isValidAuthEmail(normalizedEmail)) {
    return {
      isValid: false,
      normalizedEmail,
      domain: '',
      isGoogleDomain: false,
      providerLabel: 'E-mail não informado',
      shortTag: 'E-mail pendente',
      adminHint: 'Aceita qualquer e-mail: Gmail (entra com Google) ou Outlook, Hotmail, iCloud, Yahoo e corporativos (cria senha no Portal, sem depender de e-mail de confirmação).',
    };
  }

  const atIndex = normalizedEmail.lastIndexOf('@');
  const domain = atIndex >= 0 ? normalizedEmail.slice(atIndex + 1) : '';
  const isGoogleDomain = GOOGLE_EMAIL_DOMAINS.has(domain);

  if (isGoogleDomain) {
    return {
      isValid: true,
      normalizedEmail,
      domain,
      isGoogleDomain: true,
      providerLabel: 'Gmail / Google',
      shortTag: 'Gmail',
      adminHint: 'Conta Gmail: o cliente pode entrar em 1 clique com Google ou criar senha no Portal usando este mesmo e-mail.',
    };
  }

  const known = KNOWN_EXTERNAL_PROVIDERS.find((p) => p.domains.includes(domain));
  const providerLabel = known ? known.label : `Domínio próprio (${domain})`;

  return {
    isValid: true,
    normalizedEmail,
    domain,
    isGoogleDomain: false,
    providerLabel,
    shortTag: 'Sem Gmail · Senha',
    adminHint: `E-mail fora do Gmail (${providerLabel}): funciona com acesso imediato! O cliente cria a senha em "Criar cadastro" sem precisar aguardar e-mail de confirmação, e a equipe libera/vincula o processo em 1 clique no painel.`,
  };
}

export interface ClientPortalLinkState {
  statusText: string;
  detailText: string;
  isNonGoogle: boolean;
  isLinked: boolean;
}

export function describeClientPortalLinkState(client: {
  email?: string;
  userId?: string;
  portalLiberado?: boolean;
}): ClientPortalLinkState {
  const provider = classifyClientEmailProvider(client.email);
  const isLinked = Boolean(client.userId);
  const isNonGoogle = provider.isValid && !provider.isGoogleDomain;

  if (isLinked) {
    return {
      statusText: isNonGoogle ? 'Conta vinculada (e-mail e senha)' : 'Conta vinculada',
      detailText: isNonGoogle
        ? `Acesso sincronizado para ${provider.normalizedEmail} (${provider.providerLabel}).`
        : 'Conta do cliente sincronizada com o Portal.',
      isNonGoogle,
      isLinked: true,
    };
  }

  if (isNonGoogle) {
    return {
      statusText: 'Sem Gmail · Cliente cria senha no 1º acesso',
      detailText: `O cliente cria senha em /acompanhar com ${provider.normalizedEmail} (acesso imediato, sem depender de e-mail de confirmação) e você pode vincular/liberar manualmente em Acessos & Online ou na ficha do cliente.`,
      isNonGoogle: true,
      isLinked: false,
    };
  }

  return {
    statusText: 'Ativa no 1º acesso (Google ou senha)',
    detailText: 'Será vinculado automaticamente assim que o cliente entrar com este e-mail no Portal.',
    isNonGoogle: false,
    isLinked: false,
  };
}

export function buildClientPortalInviteMessage(params: {
  clientName: string;
  clientEmail: string;
  modalityName: string;
  portalUrl: string;
}): string {
  const name = (params.clientName || 'Cliente').trim();
  const provider = classifyClientEmailProvider(params.clientEmail);
  const emailDisplay = provider.normalizedEmail || (params.clientEmail || '').trim();
  const modality = (params.modalityName || 'Consultoria').trim();
  const url = params.portalUrl.trim();

  if (provider.isValid && !provider.isGoogleDomain) {
    return [
      `Olá, ${name}! Seu Portal do Cliente D&M Integra Chile (${modality}) está liberado.`,
      `Como seu e-mail (${emailDisplay}) não é Gmail, siga este passo rápido:`,
      `1) Acesse ${url}`,
      `2) Clique em "Criar cadastro" e informe o e-mail ${emailDisplay} para criar sua senha`,
      `3) O acesso é imediato (não precisa esperar e-mail de confirmação) — assim que concluir, avise por aqui se quiser que eu vincule seu processo na hora.`,
    ].join('\n');
  }

  return `Olá, ${name}! Seu Portal do Cliente D&M Integra Chile (${modality}) está liberado. Acesse em ${url} entrando com Google ou criando sua senha com o e-mail ${emailDisplay}.`;
}


