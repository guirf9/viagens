import type { CabinClass, FlightSearchParams } from './types.js';

/**
 * Codificador Protobuf leve (wire format oficial) para o parâmetro `tfs=` do Google Flights.
 * Sem dependências externas: gera URLs exatas com origem, destino, datas, passageiros e cabine.
 */

function encodeVarint(val: number): number[] {
  const out: number[] = [];
  let v = val >>> 0;
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  out.push(v);
  return out;
}

function encodeFieldVarint(fieldNum: number, val: number): number[] {
  return [...encodeVarint((fieldNum << 3) | 0), ...encodeVarint(val)];
}

function encodeFieldBytes(fieldNum: number, bytes: number[]): number[] {
  return [...encodeVarint((fieldNum << 3) | 2), ...encodeVarint(bytes.length), ...bytes];
}

function encodeFieldString(fieldNum: number, str: string): number[] {
  return encodeFieldBytes(fieldNum, Array.from(Buffer.from(str, 'utf8')));
}

function encodeAirport(iata: string): number[] {
  return encodeFieldString(2, iata.trim().toUpperCase());
}

function encodeFlightLeg(date: string, fromIata: string, toIata: string): number[] {
  return [
    ...encodeFieldString(2, date),
    ...encodeFieldBytes(13, encodeAirport(fromIata)),
    ...encodeFieldBytes(14, encodeAirport(toIata)),
  ];
}

const CABIN_CODE: Record<CabinClass, number> = {
  economy: 1,
  premium: 2,
  business: 3,
  first: 4,
};

export function encodeGoogleFlightsTfs(params: {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate?: string;
  adults?: number;
  children?: number;
  infantsInSeat?: number;
  infantsOnLap?: number;
  cabin?: CabinClass;
}): string {
  const isRt = Boolean(params.returnDate);
  const bytes: number[] = [];

  // Field 3: repeated FlightData legs (flights.proto schema)
  bytes.push(...encodeFieldBytes(3, encodeFlightLeg(params.departureDate, params.origin, params.destination)));
  if (isRt && params.returnDate) {
    bytes.push(...encodeFieldBytes(3, encodeFlightLeg(params.returnDate, params.destination, params.origin)));
  }

  // Field 8: repeated passengers (1=adult, 2=child, 3=infant_in_seat, 4=infant_on_lap)
  const adults = Math.max(1, Math.min(9, params.adults ?? 1));
  const children = Math.max(0, Math.min(9, params.children ?? 0));
  const infantsSeat = Math.max(0, Math.min(9, params.infantsInSeat ?? 0));
  const infantsLap = Math.max(0, Math.min(9, params.infantsOnLap ?? 0));

  for (let i = 0; i < adults; i++) bytes.push(...encodeFieldVarint(8, 1));
  for (let i = 0; i < children; i++) bytes.push(...encodeFieldVarint(8, 2));
  for (let i = 0; i < infantsSeat; i++) bytes.push(...encodeFieldVarint(8, 3));
  for (let i = 0; i < infantsLap; i++) bytes.push(...encodeFieldVarint(8, 4));

  // Field 9: cabin class (1=Economy, 2=Premium, 3=Business, 4=First)
  bytes.push(...encodeFieldVarint(9, CABIN_CODE[params.cabin || 'economy'] || 1));

  // Field 19: trip type (1 = Round-trip, 2 = One-way)
  bytes.push(...encodeFieldVarint(19, isRt ? 1 : 2));

  return Buffer.from(bytes).toString('base64');
}

export function buildGoogleFlightsTfsUrl(params: FlightSearchParams): string {
  const tfs = encodeGoogleFlightsTfs({
    origin: params.origin,
    destination: params.destination,
    departureDate: params.departureDate,
    returnDate: params.returnDate,
    adults: params.adults,
    children: params.children,
    infantsInSeat: params.infantsInSeat,
    infantsOnLap: params.infantsOnLap,
    cabin: params.cabin,
  });
  const q = new URLSearchParams({
    tfs,
    tfu: 'EgQIABABIgA',
    hl: 'en',
    gl: 'us',
    curr: (params.currency || 'EUR').toUpperCase(),
  });
  return `https://www.google.com/travel/flights/search?${q.toString()}`;
}

export function parseMoneyString(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return raw;
  if (typeof raw !== 'string') return null;
  let clean = raw.replace(/[^0-9.,]/g, '');
  if (!clean) return null;
  const hasComma = clean.includes(',');
  const hasDot = clean.includes('.');
  if (hasComma && hasDot) {
    clean =
      clean.lastIndexOf(',') > clean.lastIndexOf('.')
        ? clean.replace(/\./g, '').replace(',', '.')
        : clean.replace(/,/g, '');
  } else if (hasComma) {
    clean = /,\d{3}(?:,\d{3})*$/.test(clean) ? clean.replace(/,/g, '') : clean.replace(',', '.');
  } else if (hasDot) {
    clean = /\.\d{3}(?:\.\d{3})*$/.test(clean) ? clean.replace(/\./g, '') : clean;
  }
  const n = Number(clean);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function addDaysIso(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function diffDaysIso(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

export function to24hTime(raw: string): string | null {
  const s = raw.replace(/\u202f|\u00a0/g, ' ').trim();
  const m12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m12) {
    let h = Number(m12[1]);
    const min = m12[2];
    const ap = m12[3].toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${min}`;
  }
  const m24 = s.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    return `${String(Number(m24[1])).padStart(2, '0')}:${m24[2]}`;
  }
  return null;
}
