import crypto from 'node:crypto';
import type { VerifiedSupabaseTokenUser } from './supabaseServer.ts';

export const BOOTSTRAP_TOKEN_PREFIX = 'dm_boot.';
export const BOOTSTRAP_ADMIN_UID = 'admin-bootstrap-local';
export const BOOTSTRAP_ADMIN_EMAIL = 'deivisonjoaquim@gmail.com';
export const BOOTSTRAP_ADMIN_NAME = 'Administrador Principal';
const DEFAULT_TOKEN_TTL_MS = 2 * 60 * 60 * 1000; // 2 horas
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const MAX_REVOKED_JTIS = 1000;

export interface BootstrapAdminSessionPayload {
  sub: string;
  email: string;
  nome: string;
  role: 'admin';
  jti: string;
  iat: number;
  exp: number;
}

export interface BootstrapAdminStatus {
  supabaseConfigured: boolean;
  passcodeConfigured: boolean;
  claimed: boolean;
  canClaimFirstRun: boolean;
  canLoginWithPasscode: boolean;
  adminEmail: string;
}

export interface BootstrapAdminAuthOptions {
  getEnvPasscode?: () => string;
  isSupabaseConfigured?: () => boolean;
  getAdminEmail?: () => string;
  sessionSecret?: Buffer;
  tokenTtlMs?: number;
  nowFn?: () => number;
}

interface StoredScryptCredential {
  saltHex: string;
  hashHex: string;
  claimedAt: string;
}

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function timingSafeStringMatch(a: string, b: string): boolean {
  const hashA = sha256Buffer(a);
  const hashB = sha256Buffer(b);
  return crypto.timingSafeEqual(hashA, hashB);
}

function hashPasswordScrypt(password: string): StoredScryptCredential {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64);
  return {
    saltHex: salt.toString('hex'),
    hashHex: derived.toString('hex'),
    claimedAt: new Date().toISOString(),
  };
}

function verifyPasswordScrypt(password: string, stored: StoredScryptCredential): boolean {
  const salt = Buffer.from(stored.saltHex, 'hex');
  const expected = Buffer.from(stored.hashHex, 'hex');
  const derived = crypto.scryptSync(password, salt, expected.length);
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function createBootstrapAdminAuthService(options: BootstrapAdminAuthOptions = {}) {
  const getEnvPasscode =
    options.getEnvPasscode ?? (() => (process.env.ADMIN_BOOTSTRAP_PASSCODE || '').trim());
  const isSupabaseConfigured = options.isSupabaseConfigured ?? (() => false);
  const getAdminEmail = options.getAdminEmail ?? (() => BOOTSTRAP_ADMIN_EMAIL);
  const tokenTtlMs = options.tokenTtlMs ?? DEFAULT_TOKEN_TTL_MS;
  const nowFn = options.nowFn ?? (() => Date.now());

  const envSecretRaw = (process.env.ADMIN_BOOTSTRAP_SESSION_SECRET || '').trim();
  const signingSecret: Buffer =
    options.sessionSecret ??
    (envSecretRaw.length >= 16
      ? crypto.createHash('sha256').update(envSecretRaw, 'utf8').digest()
      : crypto.randomBytes(32));

  let claimedCredential: StoredScryptCredential | null = null;
  let claimingLock = false;
  const revokedJtis = new Set<string>();

  function signToken(payload: BootstrapAdminSessionPayload): string {
    const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const signature = crypto
      .createHmac('sha256', signingSecret)
      .update(encodedPayload, 'utf8')
      .digest('base64url');
    return `${BOOTSTRAP_TOKEN_PREFIX}${encodedPayload}.${signature}`;
  }

  function issueSession(): {
    token: string;
    expiresAt: string;
    user: {
      uid: string;
      email: string;
      nome: string;
      role: 'admin';
      status: 'ativo';
    };
  } {
    const now = nowFn();
    const exp = now + tokenTtlMs;
    const email = getAdminEmail().trim().toLowerCase() || BOOTSTRAP_ADMIN_EMAIL;
    const payload: BootstrapAdminSessionPayload = {
      sub: BOOTSTRAP_ADMIN_UID,
      email,
      nome: BOOTSTRAP_ADMIN_NAME,
      role: 'admin',
      jti: crypto.randomBytes(12).toString('hex'),
      iat: now,
      exp,
    };
    return {
      token: signToken(payload),
      expiresAt: new Date(exp).toISOString(),
      user: {
        uid: payload.sub,
        email: payload.email,
        nome: payload.nome,
        role: 'admin',
        status: 'ativo',
      },
    };
  }

  function getStatus(): BootstrapAdminStatus {
    const supabaseConfigured = Boolean(isSupabaseConfigured());
    const passcodeConfigured = Boolean(getEnvPasscode());
    const claimed = Boolean(claimedCredential);
    const canClaimFirstRun = !supabaseConfigured && !passcodeConfigured && !claimed;
    const canLoginWithPasscode = passcodeConfigured || (!supabaseConfigured && claimed);
    return {
      supabaseConfigured,
      passcodeConfigured,
      claimed,
      canClaimFirstRun,
      canLoginWithPasscode,
      adminEmail: getAdminEmail().trim().toLowerCase() || BOOTSTRAP_ADMIN_EMAIL,
    };
  }

  function claimFirstRunPassword(params: {
    password: unknown;
    confirmPassword?: unknown;
  }):
    | { ok: true; session: ReturnType<typeof issueSession> }
    | { ok: false; statusCode: number; error: string } {
    if (claimingLock) {
      return {
        ok: false,
        statusCode: 409,
        error: 'A senha provisória já está sendo configurada. Aguarde um instante.',
      };
    }

    const status = getStatus();
    if (status.passcodeConfigured) {
      return {
        ok: false,
        statusCode: 409,
        error: 'Uma senha provisória já está configurada nas variáveis de ambiente do servidor.',
      };
    }
    if (status.supabaseConfigured) {
      return {
        ok: false,
        statusCode: 403,
        error:
          'O Supabase já está ativo neste ambiente. Use o login corporativo do Supabase ou configure ADMIN_BOOTSTRAP_PASSCODE nos Secrets do servidor.',
      };
    }
    if (status.claimed) {
      return {
        ok: false,
        statusCode: 409,
        error:
          'A senha provisória de administrador já foi definida neste ambiente. Utilize o formulário de login.',
      };
    }

    if (typeof params.password !== 'string') {
      return {
        ok: false,
        statusCode: 400,
        error: 'Informe uma senha provisória válida.',
      };
    }
    const password = params.password;
    if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
      return {
        ok: false,
        statusCode: 400,
        error: `A senha provisória deve ter entre ${MIN_PASSWORD_LENGTH} e ${MAX_PASSWORD_LENGTH} caracteres.`,
      };
    }
    if (
      params.confirmPassword !== undefined &&
      (typeof params.confirmPassword !== 'string' || params.confirmPassword !== password)
    ) {
      return {
        ok: false,
        statusCode: 400,
        error: 'A confirmação da senha não confere.',
      };
    }

    claimingLock = true;
    try {
      if (claimedCredential) {
        return {
          ok: false,
          statusCode: 409,
          error: 'A senha provisória de administrador já foi definida.',
        };
      }
      claimedCredential = hashPasswordScrypt(password);
      return { ok: true, session: issueSession() };
    } finally {
      claimingLock = false;
    }
  }

  function loginWithPasscode(params: {
    password: unknown;
  }):
    | { ok: true; session: ReturnType<typeof issueSession> }
    | { ok: false; statusCode: number; error: string } {
    if (typeof params.password !== 'string' || !params.password) {
      return {
        ok: false,
        statusCode: 400,
        error: 'Informe a senha provisória de administrador.',
      };
    }
    if (params.password.length > MAX_PASSWORD_LENGTH) {
      return {
        ok: false,
        statusCode: 401,
        error: 'Senha provisória inválida.',
      };
    }

    const envPasscode = getEnvPasscode();
    // Env passcode always overrides any claimed fallback hash
    if (envPasscode) {
      if (!timingSafeStringMatch(params.password, envPasscode)) {
        return {
          ok: false,
          statusCode: 401,
          error: 'Senha provisória inválida.',
        };
      }
      return { ok: true, session: issueSession() };
    }

    if (isSupabaseConfigured()) {
      return {
        ok: false,
        statusCode: 403,
        error:
          'O login provisório foi desativado porque o Supabase já está configurado. Entre com sua conta corporativa do Supabase.',
      };
    }

    if (!claimedCredential) {
      return {
        ok: false,
        statusCode: 409,
        error:
          'Nenhuma senha provisória foi definida ainda. Defina a senha inicial de administrador primeiro.',
      };
    }

    if (!verifyPasswordScrypt(params.password, claimedCredential)) {
      return {
        ok: false,
        statusCode: 401,
        error: 'Senha provisória inválida.',
      };
    }

    return { ok: true, session: issueSession() };
  }

  function verifyBearerToken(rawToken: string): VerifiedSupabaseTokenUser | null {
    if (!rawToken || !rawToken.startsWith(BOOTSTRAP_TOKEN_PREFIX)) {
      return null;
    }
    const body = rawToken.slice(BOOTSTRAP_TOKEN_PREFIX.length);
    const dotIndex = body.indexOf('.');
    if (dotIndex <= 0) return null;
    const encodedPayload = body.slice(0, dotIndex);
    const providedSig = body.slice(dotIndex + 1);
    if (!encodedPayload || !providedSig) return null;

    const expectedSig = crypto
      .createHmac('sha256', signingSecret)
      .update(encodedPayload, 'utf8')
      .digest('base64url');

    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (
      providedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return null;
    }

    let parsed: BootstrapAdminSessionPayload;
    try {
      parsed = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8'),
      ) as BootstrapAdminSessionPayload;
    } catch {
      return null;
    }

    if (
      !parsed ||
      parsed.sub !== BOOTSTRAP_ADMIN_UID ||
      parsed.role !== 'admin' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.jti !== 'string' ||
      parsed.exp <= nowFn() ||
      revokedJtis.has(parsed.jti)
    ) {
      return null;
    }

    return {
      uid: parsed.sub,
      email: parsed.email.toLowerCase(),
      name: parsed.nome,
      picture: '',
      email_verified: true,
    };
  }

  function revokeBearerToken(rawToken: string): void {
    if (!rawToken || !rawToken.startsWith(BOOTSTRAP_TOKEN_PREFIX)) return;
    const verified = verifyBearerToken(rawToken);
    if (!verified) return;
    try {
      const encodedPayload = rawToken.slice(BOOTSTRAP_TOKEN_PREFIX.length).split('.')[0];
      const parsed = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8'),
      ) as BootstrapAdminSessionPayload;
      if (parsed.jti) {
        if (revokedJtis.size >= MAX_REVOKED_JTIS) {
          const first = revokedJtis.values().next().value;
          if (first) revokedJtis.delete(first);
        }
        revokedJtis.add(parsed.jti);
      }
    } catch {
      // ignore malformed token
    }
  }

  return {
    getStatus,
    claimFirstRunPassword,
    loginWithPasscode,
    verifyBearerToken,
    revokeBearerToken,
  };
}
