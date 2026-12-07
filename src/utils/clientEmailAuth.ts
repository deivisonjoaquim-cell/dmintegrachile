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
