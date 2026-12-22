const DAY_MS = 86400000;

const MONTHS = [
  'janeiro',
  'fevereiro',
  'marco',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export function parseDate(s: string): Date {
  return new Date(`${s}T00:00:00Z`);
}

export function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(s: string, n: number): string {
  return toDateStr(new Date(parseDate(s).getTime() + n * DAY_MS));
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / DAY_MS);
}

export function weekdayOf(s: string): number {
  return parseDate(s).getUTCDay();
}

export function todayStr(): string {
  return toDateStr(new Date());
}

export function isDateStr(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(parseDate(s).getTime());
}

export function isTimeStr(s: unknown): s is string {
  return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

export function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function fromMinutes(total: number): string {
  const t = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

/** Soma minutos a uma data/hora e devolve a nova data/hora (passa para o dia seguinte se necessário). */
export function addMinutesTo(date: string, time: string, minutes: number): { date: string; time: string } {
  const total = toMinutes(time) + minutes;
  const dayShift = Math.floor(total / 1440);
  return { date: addDays(date, dayShift), time: fromMinutes(total) };
}

/** Interpreta "Maio 2027 (Verão)" -> { year: 2027, month: 4 } */
export function parseMonthLabel(label: string): { year: number; month: number } | null {
  const norm = label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const month = MONTHS.findIndex((m) => norm.includes(m));
  const yearMatch = norm.match(/(20\d{2})/);
  if (month < 0 || !yearMatch) return null;
  return { year: Number(yearMatch[1]), month };
}

/** Datas de partida candidatas dentro do mês (meio da semana e fim de semana) para comparar preços. */
export function candidateDatesForMonth(label: string): string[] {
  const parsed = parseMonthLabel(label);
  if (!parsed) return [];
  const { year, month } = parsed;
  const targets: Array<{ weekday: number; from: number }> = [
    { weekday: 2, from: 2 }, // 1ª terça
    { weekday: 4, from: 9 }, // quinta da 2ª semana
    { weekday: 6, from: 16 }, // sábado da 3ª semana
    { weekday: 3, from: 22 }, // quarta da 4ª semana
  ];
  const today = todayStr();
  const out: string[] = [];
  for (const t of targets) {
    for (let day = t.from; day < t.from + 7; day++) {
      const d = new Date(Date.UTC(year, month, day));
      if (d.getUTCMonth() !== month) break;
      if (d.getUTCDay() === t.weekday) {
        const s = toDateStr(d);
        if (s > today) out.push(s);
        break;
      }
    }
  }
  return out;
}

export function formatDatePt(s: string): string {
  return parseDate(s).toLocaleDateString('pt-PT', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDayHeading(s: string): string {
  return parseDate(s).toLocaleDateString('pt-PT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}
