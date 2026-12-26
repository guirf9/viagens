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
  enero: 1, febrero: 2, marzo: 3, mayo: 5, junio: 6, julio: 7, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
  // FR
  janvier: 1, fevrier: 2, février: 2, mars: 3, avril: 4, mai: 5, juin: 6,
  juillet: 7, aout: 8, août: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12, décembre: 12,
  // DE
  januar: 1, februar: 2, maerz: 3, märz: 3, juni: 6, juli: 7, oktober: 10, dezember: 12,
};

export interface MonthWindowBounds {
  year: number;
  month: number;
  monthYm: string;
  monthFirstDate: string;
  startDate: string;
  endDate: string;
  nextMonthYm: string;
  nextMonthFirstDate: string;
  allDates: string[];
}

/** Devolve os limites exatos do mês flexível escolhido (respeitando o mínimo de amanhã+1 dia). */
export function resolveFlexibleMonthBounds(monthLabel: string): MonthWindowBounds {
  const clean = (monthLabel || '').trim().toLowerCase();
  const yearMatch = clean.match(/\b(20\d{2})\b/);
  let year = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear();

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
    if (month > 12) {
      month -= 12;
      year += 1;
    }
  }

  const today = todayStr();
  const minDate = addDays(today, 2);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, '0');
  const monthYm = `${year}-${mm}`;
  const monthFirstDate = `${monthYm}-01`;
  const monthLastDate = `${monthYm}-${String(daysInMonth).padStart(2, '0')}`;

  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextMonthYm = `${nextYear}-${String(nextMonth).padStart(2, '0')}`;
  const nextMonthFirstDate = `${nextMonthYm}-01`;

  const allDates: string[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const s = `${monthYm}-${String(day).padStart(2, '0')}`;
    if (s >= minDate) allDates.push(s);
  }
  if (allDates.length === 0) {
    for (let offset = 7; offset <= 28; offset++) {
      allDates.push(addDays(today, offset));
    }
  }

  return {
    year,
    month,
    monthYm,
    monthFirstDate,
    startDate: allDates[0],
    endDate: allDates[allDates.length - 1] || monthLastDate,
    nextMonthYm,
    nextMonthFirstDate,
    allDates,
  };
}

/** Seleciona `count` datas bem espaçadas ao longo de todo o mês (cobrindo dias úteis e fins de semana). */
export function spreadDatesInMonth(monthLabel: string, count = 6): string[] {
  const { allDates } = resolveFlexibleMonthBounds(monthLabel);
  if (allDates.length <= count) return allDates;
  const out: string[] = [];
  const step = (allDates.length - 1) / Math.max(1, count - 1);
  for (let i = 0; i < count; i++) {
    const idx = Math.min(allDates.length - 1, Math.round(i * step));
    const d = allDates[idx];
    if (!out.includes(d)) out.push(d);
  }
  return out;
}

/** Devolve 4–5 datas de partida candidatas dentro de um mês flexível (suporta PT/EN/ES/FR/DE, ex: "Fevereiro 2027", "March 2027"). */
export function candidateDatesForMonth(monthLabel: string): string[] {
  return spreadDatesInMonth(monthLabel, 5);
}
