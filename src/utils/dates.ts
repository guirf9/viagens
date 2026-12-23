import type { AppLanguage } from '../types/trip';

const LOCALE_MAP: Record<AppLanguage, string> = {
  pt: 'pt-PT',
  en: 'en-GB',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
};

export function todayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isDateStr(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

export function isTimeStr(s: unknown): s is string {
  return typeof s === 'string' && /^\d{2}:\d{2}$/.test(s);
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function diffDays(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

export function formatDateLocale(dateStr: string, lang: AppLanguage = 'pt'): string {
  if (!isDateStr(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  return new Intl.DateTimeFormat(LOCALE_MAP[lang] || 'pt-PT', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatDatePt(dateStr: string): string {
  return formatDateLocale(dateStr, 'pt');
}

export function formatDayHeadingLocale(dateStr: string, lang: AppLanguage = 'pt'): string {
  if (!isDateStr(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  const raw = new Intl.DateTimeFormat(LOCALE_MAP[lang] || 'pt-PT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(dt);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function formatDayHeading(dateStr: string): string {
  return formatDayHeadingLocale(dateStr, 'pt');
}

export function toMinutes(hm: string): number {
  const [h, m] = hm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function fromMinutes(total: number): string {
  const clamped = ((total % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const MONTH_LOOKUP: Record<string, number> = {
  // PT
  janeiro: 1, fevereiro: 2, marco: 3, março: 3, abril: 4, maio: 5, junho: 6,
  julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12,
  // EN
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  // ES
  enero: 1, febrero: 2, mayo: 5, junio: 6, julio: 7, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
  // FR
  janvier: 1, fevrier: 2, février: 2, mars: 3, avril: 4, mai: 5, juin: 6,
  juillet: 7, aout: 8, août: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12, décembre: 12,
  // DE
  januar: 1, februar: 2, maerz: 3, märz: 3, juni: 6, juli: 7, oktober: 10, dezember: 12,
};

/** Devolve 4–5 datas de partida candidatas dentro de um mês flexível (suporta PT/EN/ES/FR/DE, ex: "Fevereiro 2027", "March 2027"). */
export function candidateDatesForMonth(monthLabel: string): string[] {
  const clean = (monthLabel || '').trim().toLowerCase();
  const yearMatch = clean.match(/\b(20\d{2})\b/);
  const year = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear();

  let month = 0;
  for (const [name, num] of Object.entries(MONTH_LOOKUP)) {
    if (clean.includes(name)) {
      month = num;
      break;
    }
  }
  if (!month) {
    const numMatch = clean.match(/\b(0?[1-9]|1[0-2])\b/);
    month = numMatch ? Number(numMatch[1]) : new Date().getMonth() + 2;
  }

  const today = todayStr();
  const minDate = addDays(today, 2);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const sampleDays = [3, 8, 14, 20, 26].filter((d) => d <= daysInMonth);
  const out: string[] = [];
  for (const day of sampleDays) {
    const s = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (s >= minDate) out.push(s);
  }
  if (out.length === 0) {
    out.push(addDays(today, 14), addDays(today, 21), addDays(today, 28));
  }
  return out;
}
