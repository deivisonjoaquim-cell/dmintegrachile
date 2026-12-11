export function parseFlexibleDate(str: string): Date | null {
  if (!str) return null;
  const trimmed = str.trim();
  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (brMatch) {
    const [, dd, mm, yyyy] = brMatch;
    const d = new Date(`${yyyy}-${mm}-${dd}T12:00:00-03:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoDateOnly) {
    const d = new Date(`${trimmed}T12:00:00-03:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Normaliza qualquer representação de data (YYYY-MM-DD, DD/MM/YYYY ou ISO timestamp)
 * para o formato estrito YYYY-MM-DD aceito por `<input type="date">`.
 * Evita que datas legadas ou timestamps ISO façam o campo ficar em branco.
 */
export function normalizeDateInputValue(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoDateOnly) {
    return trimmed;
  }

  const isoPrefix = /^(\d{4})-(\d{2})-(\d{2})T/.exec(trimmed);
  if (isoPrefix) {
    return `${isoPrefix[1]}-${isoPrefix[2]}-${isoPrefix[3]}`;
  }

  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (brMatch) {
    const [, dd, mm, yyyy] = brMatch;
    return `${yyyy}-${mm}-${dd}`;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return '';
  return toIsoDate(parsed);
}

/**
 * Calcula a idade exata em anos completos a partir de uma data de nascimento.
 * Retorna `null` se a data estiver vazia, inválida ou no futuro.
 */
export function calculateAgeFromBirthDate(
  birthDate?: string | null,
  referenceDate: Date = new Date(),
): number | null {
  const iso = normalizeDateInputValue(birthDate);
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) return null;

  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth() + 1;
  const refDay = referenceDate.getDate();

  let age = refYear - year;
  if (refMonth < month || (refMonth === month && refDay < day)) {
    age -= 1;
  }
  if (age < 0 || age > 130) return null;
  return age;
}

export function formatDateBR(input?: string | Date | null): string {
  if (!input) return '—';
  const d = typeof input === 'string' ? parseFlexibleDate(input) : input;
  if (!d || Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function formatDateTimeBR(input?: string | Date | null): string {
  if (!input) return '—';
  const d = typeof input === 'string' ? parseFlexibleDate(input) : input;
  if (!d || Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function toIsoDate(d: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
  return parts;
}
