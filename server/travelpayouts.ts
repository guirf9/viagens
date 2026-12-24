import type { TransportOption, TripQuery } from '../src/types/trip.js';
import { getCachedJson, setCachedJson } from './cache.js';
import { getEnv } from './env.js';

const TP_TTL_SECONDS = 4 * 60 * 60; // 4 horas em Cloudflare D1

const AIRLINE_NAMES: Record<string, string> = {
  TP: 'TAP Air Portugal',
  FR: 'Ryanair',
  RK: 'Ryanair UK',
  U2: 'easyJet',
  EC: 'easyJet Europe',
  DS: 'easyJet Switzerland',
  W6: 'Wizz Air',
  W4: 'Wizz Air Malta',
  W9: 'Wizz Air UK',
  VY: 'Vueling',
  HV: 'Transavia',
  TO: 'Transavia France',
  V7: 'Volotea',
  IB: 'Iberia',
  I2: 'Iberia Express',
  UX: 'Air Europa',
  AF: 'Air France',
  KL: 'KLM',
  LH: 'Lufthansa',
  LX: 'SWISS',
  OS: 'Austrian',
  SN: 'Brussels Airlines',
  EW: 'Eurowings',
  AZ: 'ITA Airways',
  BA: 'British Airways',
  EI: 'Aer Lingus',
  A3: 'Aegean',
  GQ: 'SKY express',
  LO: 'LOT',
  SK: 'SAS',
  AY: 'Finnair',
  DY: 'Norwegian',
  D8: 'Norwegian',
  OU: 'Croatia Airlines',
  JU: 'Air Serbia',
  RO: 'TAROM',
  FB: 'Bulgaria Air',
  KM: 'KM Malta Airlines',
  BT: 'airBaltic',
  FI: 'Icelandair',
  PC: 'Pegasus',
  TK: 'Turkish Airlines',
  EK: 'Emirates',
  QR: 'Qatar Airways',
  EY: 'Etihad',
  AT: 'Royal Air Maroc',
  S4: 'Azores Airlines',
  DL: 'Delta',
  UA: 'United',
  AA: 'American Airlines',
  AC: 'Air Canada',
  LA: 'LATAM',
  AD: 'Azul',
  NH: 'ANA',
  JL: 'Japan Airlines',
  SQ: 'Singapore Airlines',
  CA: 'Air China',
  TR: 'Scoot',
  LS: 'Jet2',
};

interface TpPriceItem {
  origin?: string;
  destination?: string;
  origin_airport?: string;
  destination_airport?: string;
  price?: number;
  airline?: string;
  flight_number?: string;
  departure_at?: string;
  return_at?: string;
  transfers?: number;
  return_transfers?: number;
  duration?: number;
  duration_to?: number;
  duration_back?: number;
  link?: string;
}

export function travelpayoutsConfigured(): boolean {
  return Boolean(getEnv('TRAVELPAYOUTS_API_TOKEN')?.trim());
}

function airlineName(code?: string): string {
  const c = (code || '').trim().toUpperCase();
  return AIRLINE_NAMES[c] || c || 'Companhia Aérea';
}

function formatDur(mins: number): string {
  const safe = Math.max(40, Math.round(mins));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}h${m ? ` ${String(m).padStart(2, '0')}m` : ''}`;
}

function addMinutesToIso(iso: string, addMin: number): { date: string; time: string } {
  const m = iso.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (!m) return { date: iso.slice(0, 10), time: '12:00' };
  const [y, mo, d] = m[1].split('-').map(Number);
  const [hh, mm] = m[2].split(':').map(Number);
  const dt = new Date(Date.UTC(y, mo - 1, d, hh, mm) + Math.max(40, addMin) * 60000);
  const outY = dt.getUTCFullYear();
  const outMo = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const outD = String(dt.getUTCDate()).padStart(2, '0');
  const outH = String(dt.getUTCHours()).padStart(2, '0');
  const outM = String(dt.getUTCMinutes()).padStart(2, '0');
  return { date: `${outY}-${outMo}-${outD}`, time: `${outH}:${outM}` };
}

function parseDepIso(iso: string): { date: string; time: string } {
  const m = iso.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (!m) return { date: iso.slice(0, 10), time: '09:00' };
  return { date: m[1], time: m[2] };
}

function buildAviasalesBookingUrl(itemLink: string | undefined, marker: string): string {
  if (!itemLink) return `https://www.aviasales.com/?marker=${encodeURIComponent(marker)}`;
  const sep = itemLink.includes('?') ? '&' : '?';
  const path = itemLink.startsWith('http') ? itemLink : `https://www.aviasales.com${itemLink}`;
  return `${path}${sep}marker=${encodeURIComponent(marker)}&currency=eur`;
}

/**
 * Pesquisa voos reais de 1 sentido na Travelpayouts Flight Data API v3 (200 pedidos/hora gratuitos!).
 * - Em datas exatas: passar `departureAt = 'YYYY-MM-DD'`
 * - Em datas flexíveis: passar `departureAt = 'YYYY-MM'` (devolve os dias mais baratos do mês!)
 */
export async function fetchTravelpayoutsOneWayFlights(args: {
  query: TripQuery;
  legIndex: number;
  direction: 'ida' | 'intercidades' | 'volta';
  originIata: string;
  destIata: string;
  fromCity: string;
  toCity: string;
  departureAt: string; // YYYY-MM-DD ou YYYY-MM
  isIntercontinental?: boolean;
  excludeRyanair?: boolean;
}): Promise<TransportOption[]> {
  const token = getEnv('TRAVELPAYOUTS_API_TOKEN')?.trim();
  if (!token) return [];

  const orig = args.originIata.toUpperCase();
  const dest = args.destIata.toUpperCase();
  if (!orig || !dest || orig === dest) return [];

  const cacheKey = `tp:ow:${orig}:${dest}:${args.departureAt}`;
  let rawItems = await getCachedJson<TpPriceItem[]>(cacheKey);

  if (!rawItems) {
    const params = new URLSearchParams({
      origin: orig,
      destination: dest,
      departure_at: args.departureAt,
      one_way: 'true',
      currency: 'eur',
      sorting: 'price',
      limit: '12',
      unique: 'false',
      token,
    });

    try {
      const res = await fetch(`https://api.travelpayouts.com/aviasales/v3/prices_for_dates?${params.toString()}`, {
        headers: { 'User-Agent': 'FairTryp/1.0 (https://fairtryp.com)' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { success?: boolean; data?: TpPriceItem[] };
      rawItems = Array.isArray(data.data) ? data.data : [];
      if (rawItems.length > 0) {
        setCachedJson(cacheKey, rawItems, TP_TTL_SECONDS);
      }
    } catch {
      return [];
    }
  }

  const marker = getEnv('AFFILIATE_TRAVELPAYOUTS_MARKER')?.trim() || '623574';
  const paxCount = Math.max(1, args.query.adults + args.query.children);
  const maxTransfers = args.isIntercontinental ? 2 : 1;
  const maxDurMin = args.isIntercontinental ? 36 * 60 : 16 * 60;

  const filtered = rawItems
    .filter((it) => {
      if (!it.price || it.price <= 0 || !it.departure_at) return false;
      if (args.excludeRyanair && (it.airline === 'FR' || it.airline === 'RK')) return false;
      const tr = it.transfers ?? 0;
      if (tr > maxTransfers) return false;
      const dur = it.duration_to || it.duration || 120;
      if (dur > maxDurMin) return false;
      return true;
    })
    .sort((a, b) => (a.price || 99999) - (b.price || 99999))
    .slice(0, 6);

  return filtered.map((it, idx) => {
    const dep = parseDepIso(it.departure_at!);
    const durMin = it.duration_to || it.duration || 120;
    const arr = addMinutesToIso(it.departure_at!, durMin);
    const perPerson = Math.round(it.price! * 100) / 100;
    const total = Math.round(perPerson * paxCount * 100) / 100;
    const name = airlineName(it.airline);
    const flightNum = it.flight_number ? `${it.airline || ''}${it.flight_number}`.trim() : '';
    const transfers = it.transfers ?? 0;
    const origCode = it.origin_airport || orig;
    const destCode = it.destination_airport || dest;
    const bookingUrl = buildAviasalesBookingUrl(it.link, marker);

    return {
      id: `tp-${args.legIndex}-${dep.date}-${idx}-${it.airline || 'xx'}`,
      legIndex: args.legIndex,
      direction: args.direction,
      mode: 'aviao',
      provider: flightNum ? `${name} (${flightNum})` : name,
      from: `${args.fromCity} (${origCode})`,
      to: `${args.toCity} (${destCode})`,
      date: dep.date,
      departTime: dep.time,
      arriveDate: arr.date,
      arriveTime: arr.time,
      durationLabel: formatDur(durMin),
      stopsLabel: transfers === 0 ? 'Direto' : `${transfers} ${transfers === 1 ? 'escala' : 'escalas'}`,
      priceTotal: total,
      pricePerPerson: perPerson,
      approximate: false,
      notes: `Tarifa real ${name}: ${perPerson.toFixed(2)}€/pessoa × ${paxCount} ${paxCount === 1 ? 'pessoa' : 'pessoas'} = ${total.toFixed(2)}€ total.`,
      bookingUrl,
      compareUrl: `https://www.google.com/travel/flights?q=${encodeURIComponent(
        `Flights from ${origCode} to ${destCode} on ${dep.date} one way`
      )}&curr=EUR&hl=pt-PT`,
    };
  });
}

/**
 * Pesquisa voos reais ida + volta na Travelpayouts API v3 (exato ou mês inteiro em datas flexíveis).
 */
export async function fetchTravelpayoutsRoundTripFlights(args: {
  query: TripQuery;
  originIata: string;
  destIata: string;
  departureAt: string; // YYYY-MM-DD ou YYYY-MM
  returnAt: string; // YYYY-MM-DD ou YYYY-MM
  isIntercontinental?: boolean;
}): Promise<TransportOption[]> {
  const token = getEnv('TRAVELPAYOUTS_API_TOKEN')?.trim();
  if (!token) return [];

  const orig = args.originIata.toUpperCase();
  const dest = args.destIata.toUpperCase();
  if (!orig || !dest || orig === dest) return [];

  const cacheKey = `tp:rt:${orig}:${dest}:${args.departureAt}:${args.returnAt}`;
  let rawItems = await getCachedJson<TpPriceItem[]>(cacheKey);

  if (!rawItems) {
    const params = new URLSearchParams({
      origin: orig,
      destination: dest,
      departure_at: args.departureAt,
      return_at: args.returnAt,
      one_way: 'false',
      currency: 'eur',
      sorting: 'price',
      limit: '10',
      unique: 'false',
      token,
    });

    try {
      const res = await fetch(`https://api.travelpayouts.com/aviasales/v3/prices_for_dates?${params.toString()}`, {
        headers: { 'User-Agent': 'FairTryp/1.0 (https://fairtryp.com)' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { success?: boolean; data?: TpPriceItem[] };
      rawItems = Array.isArray(data.data) ? data.data : [];
      if (rawItems.length > 0) {
        setCachedJson(cacheKey, rawItems, TP_TTL_SECONDS);
      }
    } catch {
      return [];
    }
  }

  const marker = getEnv('AFFILIATE_TRAVELPAYOUTS_MARKER')?.trim() || '623574';
  const paxCount = Math.max(1, args.query.adults + args.query.children);
  const maxTransfers = args.isIntercontinental ? 2 : 1;
  const maxDurMin = args.isIntercontinental ? 36 * 60 : 16 * 60;

  const valid = rawItems
    .filter((it) => {
      if (!it.price || it.price <= 0 || !it.departure_at || !it.return_at) return false;
      if ((it.transfers ?? 0) > maxTransfers || (it.return_transfers ?? 0) > maxTransfers) return false;
      const dTo = it.duration_to || Math.round((it.duration || 240) / 2);
      const dBack = it.duration_back || dTo;
      if (dTo > maxDurMin || dBack > maxDurMin) return false;
      return true;
    })
    .sort((a, b) => (a.price || 99999) - (b.price || 99999))
    .slice(0, 5);

  const out: TransportOption[] = [];
  for (let idx = 0; idx < valid.length; idx++) {
    const it = valid[idx];
    const rtPerPax = Math.round(it.price! * 100) / 100;
    const rtTotal = Math.round(rtPerPax * paxCount * 100) / 100;
    const outTotal = Math.round((rtTotal / 2) * 100) / 100;
    const inTotal = Math.round((rtTotal - outTotal) * 100) / 100;
    const halfPerPax = Math.round((outTotal / paxCount) * 100) / 100;
    const name = airlineName(it.airline);
    const flightNum = it.flight_number ? `${it.airline || ''}${it.flight_number}`.trim() : '';
    const origCode = it.origin_airport || orig;
    const destCode = it.destination_airport || dest;
    const bookingUrl = buildAviasalesBookingUrl(it.link, marker);

    const depOut = parseDepIso(it.departure_at!);
    const durTo = it.duration_to || Math.round((it.duration || 240) / 2);
    const arrOut = addMinutesToIso(it.departure_at!, durTo);

    const depIn = parseDepIso(it.return_at!);
    const durBack = it.duration_back || durTo;
    const arrIn = addMinutesToIso(it.return_at!, durBack);

    const trOut = it.transfers ?? 0;
    const trIn = it.return_transfers ?? 0;

    out.push(
      {
        id: `tp-rt-out-${depOut.date}-${idx}-${it.airline || 'xx'}`,
        legIndex: 0,
        direction: 'ida',
        mode: 'aviao',
        provider: flightNum ? `${name} (${flightNum})` : name,
        from: `${args.query.origin.trim()} (${origCode})`,
        to: `${args.query.destination.trim()} (${destCode})`,
        date: depOut.date,
        departTime: depOut.time,
        arriveDate: arrOut.date,
        arriveTime: arrOut.time,
        durationLabel: formatDur(durTo),
        stopsLabel: trOut === 0 ? 'Direto' : `${trOut} ${trOut === 1 ? 'escala' : 'escalas'}`,
        priceTotal: outTotal,
        pricePerPerson: halfPerPax,
        approximate: false,
        notes: `Tarifa real ida+volta (${rtTotal.toFixed(2)}€ total / ${rtPerPax.toFixed(2)}€/pessoa para ${paxCount} ${paxCount === 1 ? 'pessoa' : 'pessoas'} — metade contabilizada neste sentido).`,
        bookingUrl,
        compareUrl: `https://www.google.com/travel/flights?q=${encodeURIComponent(
          `Flights from ${origCode} to ${destCode} on ${depOut.date} through ${depIn.date}`
        )}&curr=EUR&hl=pt-PT`,
      },
      {
        id: `tp-rt-in-${depIn.date}-${idx}-${it.airline || 'xx'}`,
        legIndex: 1,
        direction: 'volta',
        mode: 'aviao',
        provider: name,
        from: `${args.query.destination.trim()} (${destCode})`,
        to: `${args.query.origin.trim()} (${origCode})`,
        date: depIn.date,
        departTime: depIn.time,
        arriveDate: arrIn.date,
        arriveTime: arrIn.time,
        durationLabel: formatDur(durBack),
        stopsLabel: trIn === 0 ? 'Direto' : `${trIn} ${trIn === 1 ? 'escala' : 'escalas'}`,
        priceTotal: inTotal,
        pricePerPerson: Math.round((inTotal / paxCount) * 100) / 100,
        approximate: false,
        notes: `Tarifa real ida+volta (${rtTotal.toFixed(2)}€ total / ${rtPerPax.toFixed(2)}€/pessoa para ${paxCount} ${paxCount === 1 ? 'pessoa' : 'pessoas'} — metade contabilizada neste sentido).`,
        bookingUrl,
        compareUrl: `https://www.google.com/travel/flights?q=${encodeURIComponent(
          `Flights from ${origCode} to ${destCode} on ${depOut.date} through ${depIn.date}`
        )}&curr=EUR&hl=pt-PT`,
      }
    );
  }
  return out;
}
