import type {
  AppLanguage,
  LodgingOption,
  LodgingTier,
  SourceLink,
  TransportOption,
  TransportSegment,
  TripQuery,
} from '../src/types/trip.js';
import { classifyQueryTravelers, formatGroupCountPt } from '../src/utils/travelers.js';
import { getCachedJson, setCachedJson } from './cache.js';
import { getEnv } from './env.js';
import { buildGoogleHotelsUrl } from './googleHotels.js';
import { googleHl, safeLang, serverT } from './i18n.js';
import { iataFor, lodgingLink, transportLinks } from './links.js';

const APIFY_FLIGHT_TTL = 6 * 60 * 60; // 6 horas na Cloudflare D1
const APIFY_HOTEL_TTL = 12 * 60 * 60; // 12 horas na Cloudflare D1
const APIFY_FLIGHTS_ACTOR = 'lergassy~google-flights-scraper';
const APIFY_HOTELS_ACTOR = 'lergassy~google-hotels-scraper';

const apifyFlightMemCache = new Map<string, TransportOption[]>();
const apifyHotelMemCache = new Map<string, { options: LodgingOption[]; sources: SourceLink[] }>();
let apifyCooldownUntilMem = 0;

export function apifyConfigured(): boolean {
  return Boolean(getEnv('APIFY_TOKEN')?.trim());
}

export async function isApifyInCooldown(): Promise<boolean> {
  const now = Date.now();
  if (apifyCooldownUntilMem > now) return true;
  const d1Until = await getCachedJson<number>('gf:cool:v1:apify');
  if (typeof d1Until === 'number' && d1Until > now) {
    apifyCooldownUntilMem = d1Until;
    return true;
  }
  return false;
}

export function markApifyCooldown(ttlSeconds: number): void {
  const until = Date.now() + ttlSeconds * 1000;
  apifyCooldownUntilMem = until;
  setCachedJson('gf:cool:v1:apify', until, ttlSeconds);
}

const APIFY_AIRPORT_GROUPS: Record<string, string> = {
  NYC: 'JFK,EWR,LGA',
  TYO: 'HND,NRT',
  LON: 'LHR,LGW,STN,LTN',
  PAR: 'CDG,ORY,BVA',
  ROM: 'FCO,CIA',
  MIL: 'MXP,LIN,BGY',
  GIG: 'GIG,SDU',
  GRU: 'GRU,CGH',
  BKK: 'BKK,DMK',
  BRU: 'BRU,CRL',
  EZE: 'EZE,AEP',
  REK: 'KEF',
};

function apifyAirportCode(code: string | null): string | null {
  if (!code) return null;
  const c = code.trim().toUpperCase();
  return APIFY_AIRPORT_GROUPS[c] || c;
}

function parsePriceNum(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v;
  if (typeof v === 'string') {
    let clean = v.replace(/[^0-9.,]/g, '');
    if (!clean) return null;
    const hasComma = clean.includes(',');
    const hasDot = clean.includes('.');
    if (hasComma && hasDot) {
      // O separador que aparece por último é decimal; o outro é separador de milhares
      if (clean.lastIndexOf(',') > clean.lastIndexOf('.')) {
        clean = clean.replace(/\./g, '').replace(',', '.');
      } else {
        clean = clean.replace(/,/g, '');
      }
    } else if (hasComma) {
      // Ex.: "1,905" ou "2,200" (3 dígitos finais) = milhares; "108,50" = decimal
      clean = /,\d{3}(?:,\d{3})*$/.test(clean) ? clean.replace(/,/g, '') : clean.replace(',', '.');
    } else if (hasDot) {
      // Ex.: "1.905" em formato europeu = milhares; "108.50" = decimal
      clean = /\.\d{3}(?:\.\d{3})*$/.test(clean) ? clean.replace(/\./g, '') : clean;
    }
    const n = Number(clean);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
}

function parseIsoDateTime(raw: unknown, fallbackDate: string, fallbackTime: string): { date: string; time: string } {
  if (typeof raw !== 'string' || !raw.trim()) return { date: fallbackDate, time: fallbackTime };
  const s = raw.trim();
  const iso = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{1,2}):(\d{2})/);
  if (iso) {
    return { date: iso[1], time: `${iso[2].padStart(2, '0')}:${iso[3]}` };
  }
  const hm = s.match(/(\d{1,2}):(\d{2})/);
  if (hm) {
    return { date: fallbackDate, time: `${hm[1].padStart(2, '0')}:${hm[2]}` };
  }
  return { date: fallbackDate, time: fallbackTime };
}

function formatDurationMin(mins: number): string {
  const safe = Math.max(30, Math.round(mins));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}h${m ? ` ${String(m).padStart(2, '0')}m` : ''}`;
}

async function runApifyActorSync(
  actorId: string,
  input: Record<string, unknown>,
  httpTimeoutSec = 28,
  actorTimeoutSec = 35
): Promise<Record<string, unknown>[]> {
  const token = getEnv('APIFY_TOKEN')?.trim();
  if (!token) return [];
  if (await isApifyInCooldown()) return [];

  const url =
    `https://api.apify.com/v2/acts/${actorId}/run-sync-get-dataset-items` +
    `?token=${encodeURIComponent(token)}&timeout=${actorTimeoutSec}&memory=256`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(httpTimeoutSec * 1000),
    });

    // 402 = saldo mensal gratuito ($5) esgotado; 401/403 = token inválido; 429 = rate limit
    if (res.status === 402 || res.status === 401 || res.status === 403) {
      markApifyCooldown(3 * 60 * 60);
      return [];
    }
    if (res.status === 429) {
      markApifyCooldown(15 * 60);
      return [];
    }
    if (!res.ok) return [];

    const data = (await res.json()) as unknown;
    const rows = Array.isArray(data)
      ? data.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      : [];

    // Deteta limite diário do plano gratuito Apify (ex.: 10 runs/dia no lergassy~google-flights-scraper, reset às 00:00 UTC)
    const dailyLimitHit = rows.some(
      (r) =>
        r.kind === 'free-daily-limit' ||
        (r.type === 'notice' &&
          typeof r.notice === 'string' &&
          /daily.*limit|limit is used up|runs a day/i.test(r.notice))
    );
    if (dailyLimitHit) {
      const now = new Date();
      const nextUtcMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 2, 0);
      const secUntilReset = Math.max(10 * 60, Math.min(12 * 60 * 60, Math.round((nextUtcMidnight - Date.now()) / 1000)));
      markApifyCooldown(secUntilReset);
      return [];
    }

    return rows;
  } catch {
    return [];
  }
}

interface RawApifyLeg {
  airline?: string;
  operatedBy?: string;
  flightNumber?: string;
  flight_number?: string;
  departureAirport?: string | { code?: string; id?: string; name?: string };
  arrivalAirport?: string | { code?: string; id?: string; name?: string };
  departureAirportName?: string;
  arrivalAirportName?: string;
  origin?: string;
  destination?: string;
  from?: string;
  fromName?: string;
  to?: string;
  toName?: string;
  departAt?: string;
  arriveAt?: string;
  departureTime?: string;
  arrivalTime?: string;
  durationMinutes?: number;
  duration?: number;
}

function extractAirportLabel(
  ap: string | { code?: string; id?: string; name?: string } | undefined,
  explicitName: string | undefined,
  fallbackCity: string,
  fallbackCode: string
): { code: string; label: string } {
  if (ap && typeof ap === 'object') {
    const code = (ap.code || ap.id || fallbackCode).toUpperCase();
    const name = ap.name || explicitName || fallbackCity;
    return { code, label: `${name} (${code})` };
  }
  const code = (typeof ap === 'string' && ap.trim().length <= 4 ? ap.trim() : fallbackCode).toUpperCase();
  const name = explicitName || (typeof ap === 'string' && ap.trim().length > 4 ? ap.trim() : fallbackCity);
  return { code, label: `${name} (${code})` };
}

function mapApifyFlightRow(args: {
  row: Record<string, unknown>;
  idx: number;
  legIndex: number;
  direction: 'ida' | 'intercidades' | 'volta';
  fallbackDate: string;
  fromCity: string;
  toCity: string;
  depIata: string;
  arrIata: string;
  query: TripQuery;
  isRoundTripHalf: boolean;
  rtPriceTotal?: number;
}): TransportOption | null {
  const {
    row,
    idx,
    legIndex,
    direction,
    fallbackDate,
    fromCity,
    toCity,
    depIata,
    arrIata,
    query,
    isRoundTripHalf,
  } = args;

  const rawPrice =
    parsePriceNum(row.totalPrice) ??
    parsePriceNum(row.price) ??
    args.rtPriceTotal ??
    null;
  if (!rawPrice || rawPrice <= 0) return null;

  const rawLegs = Array.isArray(row.legs)
    ? (row.legs as RawApifyLeg[])
    : Array.isArray(row.segments)
      ? (row.segments as RawApifyLeg[])
      : [];

  const depCodeFirst = depIata.split(',')[0];
  const arrCodeFirst = arrIata.split(',')[0];

  const firstLeg = rawLegs[0];
  const lastLeg = rawLegs[rawLegs.length - 1];

  const depDT = parseIsoDateTime(
    firstLeg?.departAt || firstLeg?.departureTime || row.departAt || row.departureTime,
    fallbackDate,
    '08:30'
  );
  const arrDT = parseIsoDateTime(
    lastLeg?.arriveAt || lastLeg?.arrivalTime || row.arriveAt || row.arrivalTime,
    depDT.date,
    '11:00'
  );

  const fromAp = extractAirportLabel(
    firstLeg?.departureAirport || firstLeg?.origin || firstLeg?.from || (row.departAirport as string | undefined) || (row.origin as string | undefined),
    firstLeg?.departureAirportName || firstLeg?.fromName,
    fromCity,
    depCodeFirst
  );
  const toAp = extractAirportLabel(
    lastLeg?.arrivalAirport || lastLeg?.destination || lastLeg?.to || (row.arriveAirport as string | undefined) || (row.destination as string | undefined),
    lastLeg?.arrivalAirportName || lastLeg?.toName,
    toCity,
    arrCodeFirst
  );

  const airlinesFromLegs = Array.from(
    new Set(rawLegs.map((l) => l.airline || l.operatedBy).filter((x): x is string => Boolean(x && x.trim())))
  );
  const airlineStr =
    (typeof row.airline === 'string' && row.airline.trim()) ||
    (airlinesFromLegs.length > 1 ? airlinesFromLegs.slice(0, 2).join(' + ') : airlinesFromLegs[0]) ||
    'Companhia Aérea';
  const primaryAirline = airlinesFromLegs[0] || airlineStr.split('+')[0].trim();

  const flightNums = Array.isArray(row.flightNumbers)
    ? row.flightNumbers.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : firstLeg?.flightNumber || firstLeg?.flight_number
      ? [String(firstLeg.flightNumber || firstLeg.flight_number)]
      : [];
  const flightTag = rawLegs.length <= 1 && flightNums[0] ? ` (${flightNums[0]})` : '';

  const durMin =
    (typeof row.totalDurationMinutes === 'number' && row.totalDurationMinutes > 0
      ? row.totalDurationMinutes
      : typeof row.durationMinutes === 'number' && row.durationMinutes > 0
        ? row.durationMinutes
        : rawLegs.reduce((s, l) => s + (l.durationMinutes || l.duration || 0), 0)) || 150;

  const stopsCount =
    typeof row.stops === 'number'
      ? Math.max(0, row.stops)
      : rawLegs.length >= 2
        ? rawLegs.length - 1
        : 0;

  const layovers = Array.isArray(row.layovers)
    ? (row.layovers as Array<{ airport?: string; city?: string; durationMinutes?: number; duration?: number }>)
    : [];
  let stopsLabel = 'Direto';
  if (stopsCount === 1) {
    const lv = layovers[0];
    const hub = lv?.city || lv?.airport || '';
    const lvMin = lv?.durationMinutes || lv?.duration || 0;
    const lvDur = lvMin > 0 ? ` (${formatDurationMin(lvMin)})` : '';
    stopsLabel = hub ? `1 escala em ${hub}${lvDur}` : '1 escala';
  } else if (stopsCount > 1) {
    stopsLabel = `${stopsCount} escalas`;
  }

  const tb = classifyQueryTravelers(query);
  const seatedPax = tb.seatedPax;
  const legTotal = isRoundTripHalf
    ? direction === 'ida'
      ? Math.round((rawPrice / 2) * 100) / 100
      : Math.round((rawPrice - Math.round((rawPrice / 2) * 100) / 100) * 100) / 100
    : Math.round(rawPrice * 100) / 100;
  const perPerson = tb.infants > 0 ? undefined : Math.round((legTotal / seatedPax) * 100) / 100;

  const links = transportLinks(
    { mode: 'aviao', provider: primaryAirline, from: fromCity, to: toCity, date: depDT.date },
    query
  );
  const googleUrl =
    (typeof row.googleFlightsUrl === 'string' && row.googleFlightsUrl.startsWith('http')
      ? row.googleFlightsUrl
      : null) ||
    `https://www.google.com/travel/flights?q=${encodeURIComponent(
      `Flights from ${fromAp.code} to ${toAp.code} on ${depDT.date}`
    )}&curr=EUR&hl=${googleHl(query.lang)}`;

  let segments: TransportSegment[] | undefined;
  if (rawLegs.length >= 2) {
    segments = rawLegs.map((seg) => {
      const sDep = parseIsoDateTime(seg.departAt || seg.departureTime, depDT.date, '08:30');
      const sArr = parseIsoDateTime(seg.arriveAt || seg.arrivalTime, sDep.date, '10:30');
      const sAir = seg.airline || seg.operatedBy || primaryAirline;
      const sFrom = extractAirportLabel(seg.departureAirport || seg.origin || seg.from, seg.departureAirportName || seg.fromName, fromCity, fromAp.code);
      const sTo = extractAirportLabel(seg.arrivalAirport || seg.destination || seg.to, seg.arrivalAirportName || seg.toName, toCity, toAp.code);
      const sLink = transportLinks(
        { mode: 'aviao', provider: sAir, from: sFrom.code, to: sTo.code, date: sDep.date },
        query
      );
      return {
        provider: sAir,
        flightNumber: seg.flightNumber || seg.flight_number || undefined,
        from: sFrom.label,
        to: sTo.label,
        date: sDep.date,
        departTime: sDep.time,
        arriveDate: sArr.date,
        arriveTime: sArr.time,
        priceTotal: 0,
        pricePerPerson: 0,
        bookingUrl: sLink.bookingUrl || googleUrl,
      };
    });
  }

  const groupLabel = formatGroupCountPt(tb);
  const notes =
    tb.infants > 0
      ? isRoundTripHalf
        ? `Tarifa real ida+volta (${rawPrice.toFixed(2)}€ total para ${groupLabel} — bebé ao colo já incluído; metade contabilizada neste sentido).`
        : `Tarifa real Google Voos para ${groupLabel}: ${legTotal.toFixed(2)}€ total (bebé ao colo já incluído segundo a política da companhia).`
      : isRoundTripHalf
        ? `Tarifa real ida+volta (${rawPrice.toFixed(2)}€ total / ${(rawPrice / seatedPax).toFixed(2)}€/pessoa para ${seatedPax} ${seatedPax === 1 ? 'pessoa' : 'pessoas'} — metade contabilizada neste sentido).`
        : `Tarifa real Google Voos: ${(perPerson ?? legTotal).toFixed(2)}€/pessoa × ${seatedPax} ${seatedPax === 1 ? 'pessoa' : 'pessoas'} = ${legTotal.toFixed(2)}€ total.`;

  return {
    id: `apify-gf-${legIndex}-${depDT.date}-${idx}`,
    legIndex,
    direction,
    mode: 'aviao',
    provider: `${airlineStr}${flightTag}`,
    from: fromAp.label,
    to: toAp.label,
    date: depDT.date,
    departTime: depDT.time,
    arriveDate: arrDT.date,
    arriveTime: arrDT.time,
    durationLabel: formatDurationMin(durMin),
    stopsLabel,
    priceTotal: legTotal,
    pricePerPerson: perPerson,
    approximate: false,
    notes,
    bookingUrl: rawLegs.length >= 2 && airlinesFromLegs.length > 1 ? googleUrl : links.bookingUrl,
    compareUrl: links.compareUrl || googleUrl,
    segments,
  };
}

/**
 * Pesquisa Google Voos LIVE (1 sentido) via Apify (`lergassy~google-flights-scraper`, ~$0,008/pesquisa com $5/mês grátis)
 * com cache persistente de 6h em Cloudflare D1.
 */
export async function fetchApifyOneWayFlights(args: {
  query: TripQuery;
  legIndex: number;
  direction: 'ida' | 'intercidades' | 'volta';
  fromCity: string;
  toCity: string;
  date: string;
  originIataOverride?: string | null;
  destIataOverride?: string | null;
}): Promise<TransportOption[]> {
  if (!apifyConfigured()) return [];

  const depIata = apifyAirportCode(args.originIataOverride || iataFor(args.fromCity));
  const arrIata = apifyAirportCode(args.destIataOverride || iataFor(args.toCity));
  if (!depIata || !arrIata || depIata === arrIata) return [];

  const tb = classifyQueryTravelers(args.query);
  const cacheKey = `apify:gf:ow:v1|${depIata}|${arrIata}|${args.date}|${tb.rawAdults}|${tb.agesKey}`;
  const cached = apifyFlightMemCache.get(cacheKey) || (await getCachedJson<TransportOption[]>(cacheKey));
  if (cached) {
    apifyFlightMemCache.set(cacheKey, cached);
    return cached.map((o, i) => ({
      ...o,
      id: `apify-gf-${args.legIndex}-${o.date}-${i}`,
      legIndex: args.legIndex,
      direction: args.direction,
    }));
  }

  const rows = await runApifyActorSync(APIFY_FLIGHTS_ACTOR, {
    origin: depIata,
    destination: arrIata,
    departureDate: args.date,
    adults: tb.gfAdults,
    children: tb.gfChildren,
    infantsOnLap: tb.gfInfantsOnLap,
    infantsInSeat: tb.gfInfantsInSeat,
    cabinClass: 'economy',
    currency: 'EUR',
    market: 'pt',
    language: safeLang(args.query.lang),
    sortBy: 'price',
    maxResults: 8,
    kayakWhenGoogleEmpty: false,
    includePriceInsights: false,
    includeRunSummary: false,
  });

  const mapped = rows
    .filter((r) => !r.error && r.type !== 'search_summary' && r.type !== 'run_summary')
    .map((row, idx) =>
      mapApifyFlightRow({
        row,
        idx,
        legIndex: args.legIndex,
        direction: args.direction,
        fallbackDate: args.date,
        fromCity: args.fromCity,
        toCity: args.toCity,
        depIata,
        arrIata,
        query: args.query,
        isRoundTripHalf: false,
      })
    )
    .filter((x): x is TransportOption => x !== null)
    .sort((a, b) => a.priceTotal - b.priceTotal)
    .slice(0, 8);

  if (mapped.length > 0) {
    apifyFlightMemCache.set(cacheKey, mapped);
    setCachedJson(cacheKey, mapped, APIFY_FLIGHT_TTL);
  }
  return mapped;
}

/**
 * Pesquisa Google Voos LIVE (ida + volta numa única execução!) via Apify (`lergassy~google-flights-scraper`)
 * com cache persistente de 6h em Cloudflare D1.
 */
export async function fetchApifyRoundTripFlights(
  query: TripQuery,
  outboundDate: string,
  returnDate: string,
  originIataOverride?: string | null,
  destIataOverride?: string | null
): Promise<TransportOption[]> {
  if (!apifyConfigured()) return [];

  const depIata = apifyAirportCode(originIataOverride || iataFor(query.origin.trim()));
  const arrIata = apifyAirportCode(destIataOverride || iataFor(query.destination.trim()));
  if (!depIata || !arrIata || depIata === arrIata) return [];

  const tb = classifyQueryTravelers(query);
  const cacheKey = `apify:gf:rt:v1|${depIata}|${arrIata}|${outboundDate}|${returnDate}|${tb.rawAdults}|${tb.agesKey}`;
  const cached = apifyFlightMemCache.get(cacheKey) || (await getCachedJson<TransportOption[]>(cacheKey));
  if (cached) {
    apifyFlightMemCache.set(cacheKey, cached);
    return cached;
  }

  // Executa ida (tarifa ida+volta) e volta em PARALELO com `resolveReturnFlights: false` (~8–12s total em vez de >45s sequenciais!)
  const commonInput = {
    adults: tb.gfAdults,
    children: tb.gfChildren,
    infantsOnLap: tb.gfInfantsOnLap,
    infantsInSeat: tb.gfInfantsInSeat,
    cabinClass: 'economy',
    currency: 'EUR',
    market: 'pt',
    language: safeLang(query.lang),
    sortBy: 'price',
    maxResults: 6,
    resolveReturnFlights: false,
    kayakWhenGoogleEmpty: false,
    includePriceInsights: false,
    includeRunSummary: false,
  };

  const [outRowsRaw, inRowsRaw] = await Promise.all([
    runApifyActorSync(
      APIFY_FLIGHTS_ACTOR,
      {
        ...commonInput,
        origin: depIata,
        destination: arrIata,
        departureDate: outboundDate,
      },
      26
    ),
    runApifyActorSync(
      APIFY_FLIGHTS_ACTOR,
      {
        ...commonInput,
        origin: arrIata,
        destination: depIata,
        departureDate: returnDate,
      },
      26
    ),
  ]);

  const filterValid = (list: Record<string, unknown>[]) =>
    list.filter((r) => !r.error && r.type !== 'search_summary' && r.type !== 'run_summary');

  const outOptions = filterValid(outRowsRaw)
    .map((row, idx) =>
      mapApifyFlightRow({
        row,
        idx,
        legIndex: 0,
        direction: 'ida',
        fallbackDate: outboundDate,
        fromCity: query.origin.trim(),
        toCity: query.destination.trim(),
        depIata,
        arrIata,
        query,
        isRoundTripHalf: false,
      })
    )
    .filter((x): x is TransportOption => x !== null)
    .sort((a, b) => a.priceTotal - b.priceTotal)
    .slice(0, 6);

  const inOptions = filterValid(inRowsRaw)
    .map((row, idx) =>
      mapApifyFlightRow({
        row,
        idx,
        legIndex: 1,
        direction: 'volta',
        fallbackDate: returnDate,
        fromCity: query.destination.trim(),
        toCity: query.origin.trim(),
        depIata: arrIata,
        arrIata: depIata,
        query,
        isRoundTripHalf: false,
      })
    )
    .filter((x): x is TransportOption => x !== null)
    .sort((a, b) => a.priceTotal - b.priceTotal)
    .slice(0, 6);

  const combined = [...outOptions, ...inOptions];
  if (outOptions.length > 0 && inOptions.length > 0) {
    apifyFlightMemCache.set(cacheKey, combined);
    setCachedJson(cacheKey, combined, APIFY_FLIGHT_TTL);
  }
  return combined;
}

/**
 * Pesquisa Google Hotels LIVE via Apify (`lergassy~google-hotels-scraper`, ~$0,024/cidade nos $5/mês grátis)
 * ordenado por menor preço (`sortBy: 'lowest_price'`), com fotos, coordenadas GPS e idades de crianças (>=2 anos).
 */
export async function fetchApifyGoogleHotels(args: {
  query: TripQuery;
  city: string;
  country?: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  tier?: LodgingTier;
}): Promise<{ options: LodgingOption[]; sources: SourceLink[] }> {
  if (!apifyConfigured()) return { options: [], sources: [] };

  const tier: LodgingTier = args.tier || 'budget';
  const lang: AppLanguage = safeLang(args.query.lang);
  const st = serverT(lang);
  const city = args.city.trim();
  const tb = classifyQueryTravelers(args.query);
  const hotelAges = tb.hotelChildrenAges;
  const childrenCount = tb.childAges.length;
  const cacheKey = `apify:gh:v3|${tier}|${city.toLowerCase()}|${args.checkIn}|${args.checkOut}|${tb.rawAdults}|${hotelAges.join(',') || 'none'}|inf${tb.infants}|${lang}`;

  const cached =
    apifyHotelMemCache.get(cacheKey) ||
    (await getCachedJson<{ options: LodgingOption[]; sources: SourceLink[] }>(cacheKey));
  if (cached) {
    apifyHotelMemCache.set(cacheKey, cached);
    return cached;
  }

  const locationStr = args.country ? `${city}, ${args.country}` : city;
  const input: Record<string, unknown> = {
    locations: [locationStr],
    checkIn: args.checkIn,
    checkOut: args.checkOut,
    adults: tb.rawAdults,
    children: hotelAges.length,
    currency: 'EUR',
    sortBy: tier === 'budget' ? 'lowest_price' : tier === 'luxury' ? 'highest_rating' : 'relevance',
    maxHotelsPerLocation: tier === 'budget' ? 8 : 14,
    includeOffers: false,
    includeReviews: false,
    language: lang,
    market: lang === 'en' ? 'gb' : lang,
  };
  if (hotelAges.length > 0) {
    input.childrenAges = hotelAges;
  }

  const rows = await runApifyActorSync(APIFY_HOTELS_ACTOR, input, 24, 300);
  const rooms = tb.rooms;
  const infantCribNote =
    tb.infants > 0
      ? ` + ${tb.infants} ${tb.infants === 1 ? 'bebé' : 'bebés'} (<2 anos, berço habitualmente grátis).`
      : '';

  const options: LodgingOption[] = [];
  for (let idx = 0; idx < rows.length; idx++) {
    const r = rows[idx];
    if (r.error) continue;
    const name = typeof r.name === 'string' ? r.name.trim() : '';
    if (!name) continue;

    const rawNight = parsePriceNum(r.cheapestOfferPerNight) ?? parsePriceNum(r.pricePerNight);
    const rawTotal =
      parsePriceNum(r.cheapestOfferTotal) ??
      parsePriceNum(r.totalPrice) ??
      parsePriceNum(r.totalWithTaxes);

    let total: number;
    let perNight: number;
    if (rawTotal && rawTotal > 0) {
      const normalizedTotal =
        args.nights >= 2 && rawNight && rawNight > 0 && rawTotal < rawNight * args.nights * 0.75
          ? rawNight * args.nights
          : rawTotal;
      total = Math.round(normalizedTotal);
      perNight = Math.round(rawNight && rawNight > 0 ? rawNight : normalizedTotal / Math.max(1, args.nights));
    } else if (rawNight && rawNight > 0) {
      perNight = Math.round(rawNight);
      total = Math.round(rawNight * Math.max(1, args.nights));
    } else {
      continue;
    }

    const rawRating = typeof r.rating === 'number' ? r.rating : null;
    const rating10 =
      rawRating && rawRating > 0
        ? Math.round((rawRating <= 5 ? rawRating * 2 : rawRating) * 10) / 10
        : null;
    const reviewCount = typeof r.reviewCount === 'number' ? r.reviewCount : 0;
    const stars = typeof r.hotelClass === 'number' ? r.hotelClass : null;

    const pType = String(r.propertyType || r.hotelClassLabel || '');
    const isHostel = /hostel|albergue|ostello/i.test(`${pType} ${name}`);
    const isVr = /vacation|rental|apartment/i.test(pType);
    const kind = isHostel
      ? st.accommTypes.hostel
      : isVr
        ? st.accommTypes.vacationRental
        : st.accommTypes.hotel;

    const photosArr = Array.isArray(r.photos) ? r.photos : [];
    const firstPhoto =
      (typeof r.thumbnail === 'string' && r.thumbnail) ||
      (typeof photosArr[0] === 'string'
        ? photosArr[0]
        : photosArr[0] && typeof photosArr[0] === 'object'
          ? String((photosArr[0] as Record<string, unknown>).url || (photosArr[0] as Record<string, unknown>).thumbnail || '')
          : '') ||
      undefined;

    const lat = typeof r.latitude === 'number' ? r.latitude : undefined;
    const lon = typeof r.longitude === 'number' ? r.longitude : undefined;

    const checkInTime =
      typeof r.checkInTime === 'string' && r.checkInTime.match(/\d{2}:\d{2}/)
        ? r.checkInTime.match(/\d{2}:\d{2}/)![0]
        : '15:00';
    const checkOutTime =
      typeof r.checkOutTime === 'string' && r.checkOutTime.match(/\d{2}:\d{2}/)
        ? r.checkOutTime.match(/\d{2}:\d{2}/)![0]
        : '11:00';

    const bookingSearchUrl = lodgingLink({
      name,
      city,
      checkIn: args.checkIn,
      checkOut: args.checkOut,
      query: args.query,
    });
    const googleHotelsUrl =
      (typeof r.hotelUrl === 'string' && r.hotelUrl.startsWith('http') ? r.hotelUrl : null) ||
      buildGoogleHotelsUrl({
        name,
        city,
        checkIn: args.checkIn,
        checkOut: args.checkOut,
        adults: args.query.adults,
        children: childrenCount,
        lang,
      });

    const directLink =
      typeof r.bookingUrl === 'string' && r.bookingUrl.startsWith('http')
        ? r.bookingUrl
        : typeof r.website === 'string' && r.website.startsWith('http')
          ? r.website
          : undefined;

    options.push({
      id: `apify-gh-${city}-${idx}`,
      city,
      name,
      kind,
      stars,
      area: `${city}${reviewCount > 0 ? ` (${st.reviewsWord(reviewCount)})` : ''}`,
      pricePerNight: perNight,
      priceTotal: total,
      checkInTime,
      checkOutTime,
      rating: rating10,
      approximate: false,
      availableConfirmed: true,
      roomsCount: rooms,
      providerName: 'Google Hotels',
      imageUrl: firstPhoto,
      lat,
      lon,
      directHotelUrl: directLink,
      googleHotelsUrl,
      notes: `${st.confirmedVia('Google Hotels')}${infantCribNote}`,
      bookingUrl: directLink || bookingSearchUrl,
    });
  }

  options.sort((a, b) => (a.priceTotal ?? Infinity) - (b.priceTotal ?? Infinity));
  const sources: SourceLink[] =
    options.length > 0
      ? [
          {
            title: st.googleHotelsSource(city),
            url: buildGoogleHotelsUrl({
              city,
              checkIn: args.checkIn,
              checkOut: args.checkOut,
              adults: args.query.adults,
              children: childrenCount,
              lang,
            }),
          },
        ]
      : [];

  const result = { options: options.slice(0, 14), sources };
  if (result.options.length > 0) {
    apifyHotelMemCache.set(cacheKey, result);
    setCachedJson(cacheKey, result, APIFY_HOTEL_TTL);
  }
  return result;
}
