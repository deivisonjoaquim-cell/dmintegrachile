export function parseFlexibleDate(str: string): Date | null {
  if (!str) return null;
  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(str.trim());
  if (brMatch) {
    const [, dd, mm, yyyy] = brMatch;
    return new Date(`${yyyy}-${mm}-${dd}T12:00:00-03:00`);
  }
  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim());
  if (isoDateOnly) {
    return new Date(`${str.trim()}T12:00:00-03:00`);
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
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
