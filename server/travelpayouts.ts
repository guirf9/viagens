import type { AppLanguage, TransportOption, TripQuery } from '../src/types/trip.js';
import { diffDays } from '../src/utils/dates.js';
import {
  classifyQueryTravelers,
  classifyTravelers,
  computeAirlineUnitGroupPrice,
} from '../src/utils/travelers.js';
import { getCachedJson, setCachedJson } from './cache.js';
import { getEnv } from './env.js';
import { googleHl, safeLang } from './i18n.js';

const TP_TTL_SECONDS = 4 * 60 * 60; // 4 horas em Cloudflare D1

const AIRLINE_NAMES: Record<string, string> = {
  TP: 'TAP Air Portugal',
  NI: 'Portugália / TAP Express',
  FR: 'Ryanair',
  RK: 'Ryanair UK',
  MW: 'Malta Air',
  RR: 'Buzz',
  LW: 'Lauda Europe',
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
  YW: 'Air Nostrum / Iberia Regional',
  UX: 'Air Europa',
  NT: 'Binter Canarias',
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
  OG: 'PLAY',
  N0: 'Norse Atlantic',
  PC: 'Pegasus',
  TK: 'Turkish Airlines',
  EK: 'Emirates',
  QR: 'Qatar Airways',
  EY: 'Etihad',
  AT: 'Royal Air Maroc',
  DT: 'TAAG',
  VR: 'Cabo Verde Airlines',
  S4: 'Azores Airlines',
  DL: 'Delta',
  UA: 'United',
  AA: 'American Airlines',
  AC: 'Air Canada',
  TS: 'Air Transat',
  WS: 'WestJet',
  LA: 'LATAM',
  AD: 'Azul',
  G3: 'GOL',
  AV: 'Avianca',
  CM: 'Copa Airlines',
  AM: 'Aeroméxico',
  NH: 'ANA',
  JL: 'Japan Airlines',
  SQ: 'Singapore Airlines',
  CX: 'Cathay Pacific',
  CA: 'Air China',
  TR: 'Scoot',
  LS: 'Jet2',
  BY: 'TUI Airways',
  TB: 'TUI fly',
  X3: 'TUI fly',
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

function ryanairSitePath(lang?: AppLanguage): string {
  const l = safeLang(lang);
  if (l === 'en') return 'gb/en';
  if (l === 'es') return 'es/es';
  if (l === 'fr') return 'fr/fr';
  if (l === 'de') return 'de/de';
  return 'pt/pt';
}

const RYANAIR_GROUP_CODES = new Set(['FR', 'RK', 'MW', 'RR', 'LW']);
const EASYJET_CODES = new Set(['U2', 'EC', 'DS']);
const TRANSAVIA_CODES = new Set(['HV', 'TO']);

/** URLs oficiais diretos de cada companhia aérea (para "Ir direto para <Companhia>" abrir SEMPRE o site da companhia). */
const DIRECT_AIRLINE_HOME: Record<string, string> = {
  TP: 'https://www.flytap.com/pt-pt/',
  NI: 'https://www.flytap.com/pt-pt/',
  W6: 'https://wizzair.com/',
  W4: 'https://wizzair.com/',
  W9: 'https://wizzair.com/',
  VY: 'https://www.vueling.com/',
  V7: 'https://www.volotea.com/',
  IB: 'https://www.iberia.com/',
  I2: 'https://www.iberiaexpress.com/',
  YW: 'https://www.iberia.com/',
  UX: 'https://www.aireuropa.com/',
  NT: 'https://www.bintercanarias.com/',
  AF: 'https://www.airfrance.com/',
  KL: 'https://www.klm.com/',
  LH: 'https://www.lufthansa.com/',
  LX: 'https://www.swiss.com/',
  OS: 'https://www.austrian.com/',
  SN: 'https://www.brusselsairlines.com/',
  EW: 'https://www.eurowings.com/',
  AZ: 'https://www.ita-airways.com/',
  BA: 'https://www.britishairways.com/',
  EI: 'https://www.aerlingus.com/',
  A3: 'https://en.aegeanair.com/',
  GQ: 'https://www.skyexpress.gr/',
  LO: 'https://www.lot.com/',
  SK: 'https://www.flysas.com/',
  AY: 'https://www.finnair.com/',
  DY: 'https://www.norwegian.com/',
  D8: 'https://www.norwegian.com/',
  OU: 'https://www.croatiaairlines.com/',
  JU: 'https://www.airserbia.com/',
  RO: 'https://www.tarom.ro/',
  FB: 'https://www.air.bg/',
  KM: 'https://kmmaltairlines.com/',
  BT: 'https://www.airbaltic.com/',
  FI: 'https://www.icelandair.com/',
  PC: 'https://www.flypgs.com/',
  TK: 'https://www.turkishairlines.com/',
  EK: 'https://www.emirates.com/',
  QR: 'https://www.qatarairways.com/',
  EY: 'https://www.etihad.com/',
  AT: 'https://www.royalairmaroc.com/',
  S4: 'https://www.azoresairlines.pt/',
  DL: 'https://www.delta.com/',
  UA: 'https://www.united.com/',
  AA: 'https://www.aa.com/',
  AC: 'https://www.aircanada.com/',
  LA: 'https://www.latamairlines.com/',
  AD: 'https://www.voeazul.com.br/',
  NH: 'https://www.ana.co.jp/',
  JL: 'https://www.jal.co.jp/',
  SQ: 'https://www.singaporeair.com/',
  CA: 'https://www.airchina.com/',
  TR: 'https://www.flyscoot.com/',
  LS: 'https://www.jet2.com/',
  BY: 'https://www.tui.co.uk/flight/',
  TB: 'https://www.tuifly.be/',
  X3: 'https://www.tui.com/flug/',
  OG: 'https://www.flyplay.com/',
  N0: 'https://flynorse.com/',
  TS: 'https://www.airtransat.com/',
  WS: 'https://www.westjet.com/',
  G3: 'https://www.voegol.com.br/',
  AV: 'https://www.avianca.com/',
  CM: 'https://www.copaair.com/',
  AM: 'https://www.aeromexico.com/',
  DT: 'https://www.taag.com/',
  VR: 'https://www.caboverdeairlines.com/',
  CX: 'https://www.cathaypacific.com/',
};

/**
 * Constrói o link DIRETO para o site oficial da companhia aérea (com rota, data e passageiros pré-preenchidos
 * sempre que a companhia suporta deep-link como Ryanair, easyJet e Transavia).
 */
export function buildDirectAirlineBookingUrl(args: {
  airlineCode?: string;
  originIata: string;
  destIata: string;
  date: string;
  adults: number;
  children: number;
  childAges?: number[];
  lang?: AppLanguage;
  fallbackItemLink?: string;
  marker: string;
}): string {
  const code = (args.airlineCode || '').trim().toUpperCase();
  const orig = args.originIata.toUpperCase();
  const dest = args.destIata.toUpperCase();
  const tb = classifyTravelers(args.adults, args.children, args.childAges);
  const loc = safeLang(args.lang);

  if (RYANAIR_GROUP_CODES.has(code)) {
    const params = new URLSearchParams({
      adults: String(tb.ryrAdults),
      teens: String(tb.ryrTeens),
      children: String(tb.ryrChildren),
      infants: String(tb.ryrInfants),
      dateOut: args.date,
      isConnectedFlight: 'false',
      isReturn: 'false',
      originIata: orig,
      destinationIata: dest,
      tpAdults: String(tb.ryrAdults),
      tpTeens: String(tb.ryrTeens),
      tpChildren: String(tb.ryrChildren),
      tpInfants: String(tb.ryrInfants),
      tpStartDate: args.date,
      tpOriginIata: orig,
      tpDestinationIata: dest,
    });
    return `https://www.ryanair.com/${ryanairSitePath(loc)}/trip/flights/select?${params.toString()}`;
  }

  if (EASYJET_CODES.has(code)) {
    const ejLocale = loc === 'en' ? 'en' : loc === 'es' ? 'es' : loc === 'fr' ? 'fr' : loc === 'de' ? 'de' : 'pt';
    return `https://www.easyjet.com/${ejLocale}/buy/flights?dep=${orig}&dest=${dest}&dd=${args.date}&ap=${tb.ejAdults}&cp=${tb.ejChildren}&ip=${tb.ejInfants}`;
  }

  if (TRANSAVIA_CODES.has(code)) {
    const tvLocale = loc === 'en' ? 'en-EU' : loc === 'es' ? 'es-ES' : loc === 'fr' ? 'fr-FR' : loc === 'de' ? 'de-DE' : 'pt-PT';
    return `https://www.transavia.com/${tvLocale}/book-a-flight/flights/search/?routeSelection.departureStation=${orig}&routeSelection.arrivalStation=${dest}&dateSelection.outboundDate=${args.date}&passengers.adultCount=${tb.tvAdults}&passengers.childCount=${tb.tvChildren}&passengers.infantCount=${tb.tvInfants}`;
  }

  if (DIRECT_AIRLINE_HOME[code]) {
    return DIRECT_AIRLINE_HOME[code];
  }

  if (args.fallbackItemLink) {
    const sep = args.fallbackItemLink.includes('?') ? '&' : '?';
    const path = args.fallbackItemLink.startsWith('http')
      ? args.fallbackItemLink
      : `https://www.aviasales.com${args.fallbackItemLink}`;
    return `${path}${sep}marker=${encodeURIComponent(args.marker)}&currency=eur`;
  }
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(
    `Flights from ${orig} to ${dest} on ${args.date} one way`
  )}&curr=EUR&hl=${googleHl(loc)}`;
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
  maxResults?: number;
}): Promise<TransportOption[]> {
  const token = getEnv('TRAVELPAYOUTS_API_TOKEN')?.trim();
  if (!token) return [];

  const orig = args.originIata.toUpperCase();
  const dest = args.destIata.toUpperCase();
  if (!orig || !dest || orig === dest) return [];

  const isMonthQuery = args.departureAt.length === 7;
  const cacheKey = `tp:ow:v3:${orig}:${dest}:${args.departureAt}`;
  let rawItems = await getCachedJson<TpPriceItem[]>(cacheKey);

  if (!rawItems) {
    const params = new URLSearchParams({
      origin: orig,
      destination: dest,
      departure_at: args.departureAt,
      one_way: 'true',
      currency: 'eur',
      sorting: 'price',
      limit: isMonthQuery ? '100' : '12',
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

  const marker = getEnv('AFFILIATE_TRAVELPAYOUTS_MARKER')?.trim() || '828453';
  const tb = classifyQueryTravelers(args.query);
  const seatedPax = tb.seatedPax;
  const maxTransfers = args.isIntercontinental ? 2 : 1;
  const maxDurMin = args.isIntercontinental ? 36 * 60 : 16 * 60;

  const sortedValid = rawItems
    .filter((it) => {
      if (!it.price || it.price <= 0 || !it.departure_at) return false;
      if (args.excludeRyanair && (it.airline === 'FR' || it.airline === 'RK')) return false;
      const tr = it.transfers ?? 0;
      if (tr > maxTransfers) return false;
      const dur = it.duration_to || it.duration || 120;
      if (dur > maxDurMin) return false;
      return true;
    })
    .sort((a, b) => (a.price || 99999) - (b.price || 99999));

  // Em consultas mensais (datas flexíveis), mantém até 2 companhias mais baratas por dia para cobrir o mês inteiro!
  let filtered: TpPriceItem[];
  if (isMonthQuery) {
    const perDateCount = new Map<string, number>();
    const seenDateAirline = new Set<string>();
    const spread: TpPriceItem[] = [];
    const cap = Math.max(args.maxResults ?? 50, 50);
    for (const it of sortedValid) {
      const d = it.departure_at!.slice(0, 10);
      const daKey = `${d}|${(it.airline || '').toUpperCase()}`;
      if (seenDateAirline.has(daKey)) continue;
      const cnt = perDateCount.get(d) || 0;
      if (cnt >= 2) continue;
      seenDateAirline.add(daKey);
      perDateCount.set(d, cnt + 1);
      spread.push(it);
      if (spread.length >= cap) break;
    }
    filtered = spread;
  } else {
    filtered = sortedValid.slice(0, args.maxResults ?? 6);
  }

  return filtered.map((it, idx) => {
    const dep = parseDepIso(it.departure_at!);
    const durMin = it.duration_to || it.duration || 120;
    const arr = addMinutesToIso(it.departure_at!, durMin);
    const unitFare = Math.round(it.price! * 100) / 100;
    const isRyrGroup = RYANAIR_GROUP_CODES.has((it.airline || '').toUpperCase());
    const segCount = (it.transfers ?? 0) + 1;
    const total = computeAirlineUnitGroupPrice(unitFare, tb, isRyrGroup, segCount);
    const perPerson = tb.infants > 0 ? undefined : Math.round((total / seatedPax) * 100) / 100;
    const name = airlineName(it.airline);
    const flightNum = it.flight_number ? `${it.airline || ''}${it.flight_number}`.trim() : '';
    const transfers = it.transfers ?? 0;
    const origCode = it.origin_airport || orig;
    const destCode = it.destination_airport || dest;
    const bookingUrl = buildDirectAirlineBookingUrl({
      airlineCode: it.airline,
      originIata: origCode,
      destIata: destCode,
      date: dep.date,
      adults: args.query.adults,
      children: args.query.children,
      childAges: args.query.childAges,
      lang: args.query.lang,
      fallbackItemLink: it.link,
      marker,
    });

    const infantEst = isRyrGroup
      ? `${tb.ryrInfants} ${tb.ryrInfants === 1 ? 'bebé ao colo' : 'bebés ao colo'} × ${(25 * segCount).toFixed(2)}€ (taxa fixa Ryanair)`
      : `${tb.infants} ${tb.infants === 1 ? 'bebé ao colo' : 'bebés ao colo'} (~10% = ${(Math.round(unitFare * 0.1 * 100) / 100 * tb.infants).toFixed(2)}€)`;
    const notes =
      tb.infants > 0
        ? `Tarifa real ${name}: ${seatedPax} ${seatedPax === 1 ? 'lugar' : 'lugares'} × ${unitFare.toFixed(2)}€ + ${infantEst} = ${total.toFixed(2)}€ total.`
        : `Tarifa real ${name}: ${unitFare.toFixed(2)}€/pessoa × ${seatedPax} ${seatedPax === 1 ? 'pessoa' : 'pessoas'} = ${total.toFixed(2)}€ total.`;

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
      notes,
      bookingUrl,
      compareUrl: `https://www.google.com/travel/flights?q=${encodeURIComponent(
        `Flights from ${origCode} to ${destCode} on ${dep.date} one way`
      )}&curr=EUR&hl=${googleHl(args.query.lang)}`,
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
  exactNights?: number;
}): Promise<TransportOption[]> {
  const token = getEnv('TRAVELPAYOUTS_API_TOKEN')?.trim();
  if (!token) return [];

  const orig = args.originIata.toUpperCase();
  const dest = args.destIata.toUpperCase();
  if (!orig || !dest || orig === dest) return [];

  const isMonthQuery = args.departureAt.length === 7;
  const cacheKey = `tp:rt:v3:${orig}:${dest}:${args.departureAt}:${args.returnAt}`;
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
      limit: isMonthQuery ? '200' : '10',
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

  const marker = getEnv('AFFILIATE_TRAVELPAYOUTS_MARKER')?.trim() || '828453';
  const tb = classifyQueryTravelers(args.query);
  const seatedPax = tb.seatedPax;
  const maxTransfers = args.isIntercontinental ? 2 : 1;
  const maxDurMin = args.isIntercontinental ? 36 * 60 : 16 * 60;

  const valid = rawItems
    .filter((it) => {
      if (!it.price || it.price <= 0 || !it.departure_at || !it.return_at) return false;
      if ((it.transfers ?? 0) > maxTransfers || (it.return_transfers ?? 0) > maxTransfers) return false;
      const dTo = it.duration_to || Math.round((it.duration || 240) / 2);
      const dBack = it.duration_back || dTo;
      if (dTo > maxDurMin || dBack > maxDurMin) return false;
      if (args.exactNights != null) {
        const depD = parseDepIso(it.departure_at).date;
        const retD = parseDepIso(it.return_at).date;
        if (diffDays(depD, retD) !== args.exactNights) return false;
      }
      return true;
    })
    .sort((a, b) => (a.price || 99999) - (b.price || 99999))
    .slice(0, isMonthQuery ? 12 : 5);

  const out: TransportOption[] = [];
  for (let idx = 0; idx < valid.length; idx++) {
    const it = valid[idx];
    const rtUnit = Math.round(it.price! * 100) / 100;
    const isRyrGroup = RYANAIR_GROUP_CODES.has((it.airline || '').toUpperCase());
    const rtSegments = (it.transfers ?? 0) + (it.return_transfers ?? 0) + 2;
    const rtTotal = computeAirlineUnitGroupPrice(rtUnit, tb, isRyrGroup, rtSegments);
    const rtPerPax = Math.round((rtTotal / seatedPax) * 100) / 100;
    const outTotal = Math.round((rtTotal / 2) * 100) / 100;
    const inTotal = Math.round((rtTotal - outTotal) * 100) / 100;
    const halfPerPax = tb.infants > 0 ? undefined : Math.round((outTotal / seatedPax) * 100) / 100;
    const inHalfPerPax = tb.infants > 0 ? undefined : Math.round((inTotal / seatedPax) * 100) / 100;
    const rtNote =
      tb.infants > 0
        ? `Tarifa real ida+volta (${rtTotal.toFixed(2)}€ total para ${seatedPax} ${seatedPax === 1 ? 'lugar' : 'lugares'} + ${tb.infants} ${tb.infants === 1 ? 'bebé ao colo' : 'bebés ao colo'} — metade contabilizada neste sentido).`
        : `Tarifa real ida+volta (${rtTotal.toFixed(2)}€ total / ${rtPerPax.toFixed(2)}€/pessoa para ${seatedPax} ${seatedPax === 1 ? 'pessoa' : 'pessoas'} — metade contabilizada neste sentido).`;
    const name = airlineName(it.airline);
    const flightNum = it.flight_number ? `${it.airline || ''}${it.flight_number}`.trim() : '';
    const origCode = it.origin_airport || orig;
    const destCode = it.destination_airport || dest;

    const depOut = parseDepIso(it.departure_at!);
    const durTo = it.duration_to || Math.round((it.duration || 240) / 2);
    const arrOut = addMinutesToIso(it.departure_at!, durTo);

    const depIn = parseDepIso(it.return_at!);
    const durBack = it.duration_back || durTo;
    const arrIn = addMinutesToIso(it.return_at!, durBack);

    const outBookingUrl = buildDirectAirlineBookingUrl({
      airlineCode: it.airline,
      originIata: origCode,
      destIata: destCode,
      date: depOut.date,
      adults: args.query.adults,
      children: args.query.children,
      childAges: args.query.childAges,
      lang: args.query.lang,
      fallbackItemLink: it.link,
      marker,
    });
    const inBookingUrl = buildDirectAirlineBookingUrl({
      airlineCode: it.airline,
      originIata: destCode,
      destIata: origCode,
      date: depIn.date,
      adults: args.query.adults,
      children: args.query.children,
      childAges: args.query.childAges,
      lang: args.query.lang,
      fallbackItemLink: it.link,
      marker,
    });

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
        notes: rtNote,
        bookingUrl: outBookingUrl,
        compareUrl: `https://www.google.com/travel/flights?q=${encodeURIComponent(
          `Flights from ${origCode} to ${destCode} on ${depOut.date} through ${depIn.date}`
        )}&curr=EUR&hl=${googleHl(args.query.lang)}`,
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
        pricePerPerson: inHalfPerPax,
        approximate: false,
        notes: rtNote,
        bookingUrl: inBookingUrl,
        compareUrl: `https://www.google.com/travel/flights?q=${encodeURIComponent(
          `Flights from ${origCode} to ${destCode} on ${depOut.date} through ${depIn.date}`
        )}&curr=EUR&hl=${googleHl(args.query.lang)}`,
      }
    );
  }
  return out;
}
