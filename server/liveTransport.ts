import type {
  AppLanguage,
  SourceLink,
  TransportLegGroup,
  TransportOption,
  TransportSegment,
  TripQuery,
} from '../src/types/trip.js';
import { addDays, candidateDatesForMonth, diffDays, todayStr } from '../src/utils/dates.js';
import { localizeDynamicText } from '../src/utils/localizeDynamic.js';
import { geocodeCity, haversineKm, normalizeText, type GeoPlace } from './geo.js';
import { googleHl, safeLang, serverT } from './i18n.js';
import { resolveGlobalIata } from './links.js';
import {
  fetchSerpApiOneWayFlights,
  fetchSerpApiRoundTripFlights,
  fetchSerpApiTransit,
  serpApiConfigured,
  type SerpTransitResult,
} from './serpapi.js';
import { fetchRegioJetLeg, resolveRegioJetCity } from './regiojet.js';
import {
  fetchTravelpayoutsOneWayFlights,
  fetchTravelpayoutsRoundTripFlights,
  travelpayoutsConfigured,
} from './travelpayouts.js';

const UA = { 'User-Agent': 'FairTryp/1.0 (https://fairtryp.com)' };

interface FlixCity {
  id: string;
  name: string;
  country: string;
  location?: { lat: number; lon: number };
}

interface FlixResultItem {
  uid: string;
  status: string;
  transfer_type?: string;
  provider?: string;
  departure: { date: string; station_id: string };
  arrival: { date: string; station_id: string };
  duration?: { hours: number; minutes: number };
  price?: {
    total: number;
    average?: number;
    total_with_platform_fee?: number;
    average_with_platform_fee?: number;
  };
  available?: { seats?: number };
  legs?: Array<{ means_of_transport?: string }>;
}

interface RyanairAirport {
  code: string;
  name: string;
  city?: { name?: string; code?: string };
  country?: { code?: string };
  coordinates?: { latitude: number; longitude: number };
}

interface MatchedAirport {
  airport: RyanairAirport;
  distanceKm: number;
  isNearbyHub: boolean;
}

const ryanairAirportsCacheByLang = new Map<AppLanguage, RyanairAirport[]>();

function ryanairMarket(lang: AppLanguage): string {
  if (lang === 'en') return 'en-gb';
  if (lang === 'es') return 'es-es';
  if (lang === 'fr') return 'fr-fr';
  if (lang === 'de') return 'de-de';
  return 'pt-pt';
}

function ryanairSitePath(lang: AppLanguage): string {
  if (lang === 'en') return 'gb/en';
  if (lang === 'es') return 'es/es';
  if (lang === 'fr') return 'fr/fr';
  if (lang === 'de') return 'de/de';
  return 'pt/pt';
}

async function getRyanairAirports(lang: AppLanguage = 'pt'): Promise<RyanairAirport[]> {
  const cached = ryanairAirportsCacheByLang.get(lang);
  if (cached) return cached;
  try {
    const res = await fetch(`https://www.ryanair.com/api/views/locate/5/airports/${lang}/active`, {
      headers: UA,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as RyanairAirport[];
    if (Array.isArray(data) && data.length > 0) {
      ryanairAirportsCacheByLang.set(lang, data);
      return data;
    }
  } catch {
    // ignore
  }
  return [];
}

async function resolveRyanairAirports(
  cityName: string,
  geo: GeoPlace | null,
  allowNearbyHubRadiusKm = 0,
  lang: AppLanguage = 'pt'
): Promise<MatchedAirport[]> {
  const airports = await getRyanairAirports(lang);
  if (airports.length === 0) return [];

  const norm = normalizeText(cityName);
  const nameMatches = airports.filter((a) => {
    const code = normalizeText(a.code);
    const name = normalizeText(a.name);
    const cname = normalizeText(a.city?.name || '');
    return (
      code === norm ||
      name === norm ||
      cname === norm ||
      name.startsWith(`${norm} `) ||
      cname.startsWith(`${norm} `) ||
      name.endsWith(` ${norm}`)
    );
  });
  if (nameMatches.length > 0) {
    return nameMatches.slice(0, 4).map((airport) => ({
      airport,
      distanceKm: 0,
      isNearbyHub: false,
    }));
  }

  if (geo) {
    const withDist = airports
      .map((a) => {
        const lat = a.coordinates?.latitude;
        const lon = a.coordinates?.longitude;
        if (lat == null || lon == null) return null;
        return { airport: a, distanceKm: Math.round(haversineKm(geo.lat, geo.lon, lat, lon)) };
      })
      .filter((x): x is { airport: RyanairAirport; distanceKm: number } => x !== null)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    const close = withDist.filter((x) => x.distanceKm < 45);
    if (close.length > 0) {
      return close.slice(0, 2).map((x) => ({ ...x, isNearbyHub: false }));
    }

    if (allowNearbyHubRadiusKm > 45) {
      return withDist
        .filter((x) => x.distanceKm <= allowNearbyHubRadiusKm)
        .slice(0, 6)
        .map((x) => ({ ...x, isNearbyHub: true }));
    }
  }

  return [];
}

async function resolveFlixCity(
  cityName: string,
  geo: GeoPlace | null,
  lang: AppLanguage = 'pt'
): Promise<FlixCity | null> {
  try {
    const cleanCity = cityName.replace(/[~!@#$%^&*+=<>?]/g, '').trim();
    const cc = geo?.countryCode ? `&country=${geo.countryCode.toLowerCase()}` : '';
    const url = `https://global.api.flixbus.com/search/autocomplete/cities?q=${encodeURIComponent(cleanCity)}&lang=${lang}${cc}`;
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const list = (await res.json()) as FlixCity[];
    if (!Array.isArray(list) || list.length === 0) return null;

    const norm = normalizeText(cleanCity);
    const exact = list.find((c) => normalizeText(c.name) === norm);
    if (exact) return exact;

    if (geo) {
      const nearby = list.find(
        (c) =>
          c.location &&
          haversineKm(geo.lat, geo.lon, c.location.lat, c.location.lon) <= 35
      );
      if (nearby) return nearby;
    }

    return list[0];
  } catch {
    return null;
  }
}

function buildFlixBookingUrl(args: {
  fromCity: FlixCity;
  toCity: FlixCity;
  date: string;
  adults: number;
  children: number;
  lang?: AppLanguage;
}): string {
  const [y, m, d] = args.date.split('-');
  const loc = safeLang(args.lang);
  const host = loc === 'pt' ? 'shop.flixbus.pt' : 'shop.flixbus.com';
  const params = new URLSearchParams({
    departureCity: args.fromCity.id,
    arrivalCity: args.toCity.id,
    route: `${args.fromCity.name}-${args.toCity.name}`,
    rideDate: `${d}.${m}.${y}`,
    adult: String(Math.max(1, args.adults)),
    _locale: loc,
  });
  if (args.children > 0) params.set('children', String(args.children));
  return `https://${host}/search?${params.toString()}`;
}

function buildRyanairBookingUrl(args: {
  originIata: string;
  destIata: string;
  date: string;
  adults: number;
  children: number;
  lang?: AppLanguage;
}): string {
  const params = new URLSearchParams({
    adults: String(Math.max(1, args.adults)),
    teens: '0',
    children: String(Math.max(0, args.children)),
    infants: '0',
    dateOut: args.date,
    isConnectedFlight: 'false',
    isReturn: 'false',
    originIata: args.originIata,
    destinationIata: args.destIata,
    tpAdults: String(Math.max(1, args.adults)),
    tpChildren: String(Math.max(0, args.children)),
    tpStartDate: args.date,
    tpOriginIata: args.originIata,
    tpDestinationIata: args.destIata,
  });
  return `https://www.ryanair.com/${ryanairSitePath(safeLang(args.lang))}/trip/flights/select?${params.toString()}`;
}

function parseIsoLocal(iso: string): { date: string; time: string } {
  const m = iso.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (!m) return { date: iso.slice(0, 10), time: '00:00' };
  return { date: m[1], time: m[2] };
}

async function fetchFlixLeg(args: {
  legIndex: number;
  direction: 'ida' | 'intercidades' | 'volta';
  fromCity: FlixCity;
  toCity: FlixCity;
  date: string;
  adults: number;
  children: number;
  lang?: AppLanguage;
}): Promise<TransportOption[]> {
  const [y, m, d] = args.date.split('-');
  const loc = safeLang(args.lang);
  const paxCount = Math.max(1, args.adults + args.children);
  const productsObj: Record<string, number> = { adult: Math.max(1, args.adults) };
  if (args.children > 0) productsObj.children = args.children;

  const url =
    `https://global.api.flixbus.com/search/service/v4/search` +
    `?from_city_id=${encodeURIComponent(args.fromCity.id)}` +
    `&to_city_id=${encodeURIComponent(args.toCity.id)}` +
    `&departure_date=${d}.${m}.${y}` +
    `&products=${encodeURIComponent(JSON.stringify(productsObj))}` +
    `&currency=EUR&locale=${loc}&search_by=cities&include_after_midnight_rides=1`;

  try {
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(9000) });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      stations?: Record<string, { name?: string }>;
      trips?: Array<{ results?: Record<string, FlixResultItem> }>;
    };

    const stations = data.stations || {};
    const resultsMap = data.trips?.[0]?.results || {};
    const valid = Object.values(resultsMap)
      .filter((r) => {
        if (r.status !== 'available') return false;
        const price = r.price?.total_with_platform_fee ?? r.price?.total ?? 0;
        if (price <= 0) return false;
        if (typeof r.available?.seats === 'number' && r.available.seats < paxCount) return false;
        return true;
      })
      .sort(
        (a, b) =>
          (a.price?.total_with_platform_fee ?? a.price?.total ?? 0) -
          (b.price?.total_with_platform_fee ?? b.price?.total ?? 0)
      );

    const buses = valid.filter((r) => !r.legs?.some((l) => l.means_of_transport === 'train')).slice(0, 5);
    const trains = valid.filter((r) => r.legs?.some((l) => l.means_of_transport === 'train')).slice(0, 4);
    const available = [...buses, ...trains];
    const bookingUrl = buildFlixBookingUrl(args);

    return available.map((r, idx) => {
      const dep = parseIsoLocal(r.departure.date);
      const arr = parseIsoLocal(r.arrival.date);
      const depStation = stations[r.departure.station_id]?.name || args.fromCity.name;
      const arrStation = stations[r.arrival.station_id]?.name || args.toCity.name;
      const isTrain = r.legs?.some((l) => l.means_of_transport === 'train');
      const h = r.duration?.hours ?? 0;
      const min = r.duration?.minutes ?? 0;
      const durationLabel = `${h}h${min ? ` ${String(min).padStart(2, '0')}m` : ''}`;

      const ticketOnlyTotal = Math.round((r.price?.total || 0) * 100) / 100;
      const totalWithFee = Math.round((r.price?.total_with_platform_fee ?? ticketOnlyTotal) * 100) / 100;
      const fee = Math.round((totalWithFee - ticketOnlyTotal) * 100) / 100;
      const perPersonTicket = Math.round((r.price?.average ?? ticketOnlyTotal / paxCount) * 100) / 100;
      const perPersonFinal = Math.round((totalWithFee / paxCount) * 100) / 100;
      const seatsNote =
        typeof r.available?.seats === 'number' ? ` · ${r.available.seats} lugares livres` : '';
      const feeText = fee > 0 ? ` + ${fee.toFixed(2)}€ taxa FlixBus` : '';

      const legsCount = r.legs?.length || 1;
      const transfers = Math.max(0, legsCount - 1);
      const rawTransfer = (r.transfer_type || '').trim();
      const stopsLabel =
        transfers >= 1
          ? `${transfers} ${transfers === 1 ? 'transbordo' : 'transbordos'}`
          : /transfer|mudan|transbord|umstieg|corresp/i.test(rawTransfer)
            ? 'Transferência'
            : 'Direto';

      return {
        id: `flix-${args.legIndex}-${args.date}-${idx}`,
        legIndex: args.legIndex,
        direction: args.direction,
        mode: isTrain ? 'comboio' : 'autocarro',
        provider: isTrain ? 'FlixTrain' : 'FlixBus',
        from: depStation,
        to: arrStation,
        date: dep.date,
        departTime: dep.time,
        arriveDate: arr.date,
        arriveTime: arr.time,
        durationLabel,
        stopsLabel,
        priceTotal: totalWithFee,
        pricePerPerson: perPersonFinal,
        approximate: false,
        notes: `Bilhete: ${perPersonTicket.toFixed(2)}€/pessoa × ${paxCount} ${paxCount === 1 ? 'pessoa' : 'pessoas'} = ${ticketOnlyTotal.toFixed(2)}€${feeText} (total final ${totalWithFee.toFixed(2)}€)${seatsNote}.`,
        bookingUrl,
      };
    });
  } catch {
    return [];
  }
}

interface RyanairFare {
  outbound?: {
    departureAirport?: { iataCode: string; name: string };
    arrivalAirport?: { iataCode: string; name: string };
    departureDate?: string;
    arrivalDate?: string;
    price?: { value: number };
    flightNumber?: string;
  };
}

async function fetchRyanairLeg(args: {
  legIndex: number;
  direction: 'ida' | 'intercidades' | 'volta';
  originIata: string;
  destIata: string;
  dateFrom: string;
  dateTo: string;
  adults: number;
  children: number;
  maxResults?: number;
  nearbyHubNote?: string;
  lang?: AppLanguage;
}): Promise<TransportOption[]> {
  const loc = safeLang(args.lang);
  const fetchRange = async (fromD: string, toD: string) => {
    const url =
      `https://www.ryanair.com/api/farfnd/v4/oneWayFares` +
      `?departureAirportIataCode=${args.originIata}` +
      `&arrivalAirportIataCode=${args.destIata}` +
      `&outboundDepartureDateFrom=${fromD}` +
      `&outboundDepartureDateTo=${toD}` +
      `&currency=EUR&market=${ryanairMarket(loc)}`;
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(9000) });
    if (!res.ok) return [];
    const data = (await res.json()) as { fares?: RyanairFare[] };
    return (data.fares || [])
      .map((f) => f.outbound)
      .filter(
        (o): o is NonNullable<RyanairFare['outbound']> =>
          Boolean(o?.departureDate && o?.arrivalDate && o?.price?.value && o.price.value > 0)
      );
  };

  try {
    let rawFares = await fetchRange(args.dateFrom, args.dateTo);
    let nearbyDateNote = '';

    if (rawFares.length === 0 && args.dateFrom === args.dateTo) {
      const tomorrow = addDays(todayStr(), 1);
      const wideFrom = addDays(args.dateFrom, -3) < tomorrow ? tomorrow : addDays(args.dateFrom, -3);
      const wideTo = addDays(args.dateTo, 3);
      rawFares = await fetchRange(wideFrom, wideTo);
      if (rawFares.length > 0) {
        nearbyDateNote = 'Sem voo no dia exato — voo real mais próximo (±3 dias). ';
      }
    }

    const fares = rawFares
      .sort((a, b) => (a.price?.value || 0) - (b.price?.value || 0))
      .slice(0, args.maxResults ?? 6);

    const paxCount = Math.max(1, args.adults + args.children);

    return fares.map((f, idx) => {
      const dep = parseIsoLocal(f.departureDate!);
      const arr = parseIsoLocal(f.arrivalDate!);
      const depMs = new Date(f.departureDate!).getTime();
      const arrMs = new Date(f.arrivalDate!).getTime();
      const diffMin = Math.max(30, Math.round((arrMs - depMs) / 60000));
      const h = Math.floor(diffMin / 60);
      const min = diffMin % 60;
      const perPerson = Math.round(f.price!.value * 100) / 100;
      const total = Math.round(perPerson * paxCount * 100) / 100;

      return {
        id: `ryr-${args.legIndex}-${dep.date}-${idx}`,
        legIndex: args.legIndex,
        direction: args.direction,
        mode: 'aviao',
        provider: `Ryanair (${f.flightNumber || 'Direto'})`,
        from: `${f.departureAirport?.name || args.originIata} (${args.originIata})`,
        to: `${f.arrivalAirport?.name || args.destIata} (${args.destIata})`,
        date: dep.date,
        departTime: dep.time,
        arriveDate: arr.date,
        arriveTime: arr.time,
        durationLabel: `${h}h${min ? ` ${String(min).padStart(2, '0')}m` : ''}`,
        stopsLabel: 'Direto',
        priceTotal: total,
        pricePerPerson: perPerson,
        approximate: false,
        notes: `${nearbyDateNote}${args.nearbyHubNote ? `${args.nearbyHubNote} ` : ''}Tarifa real ${f.flightNumber || ''}: ${perPerson.toFixed(2)}€/pessoa × ${paxCount} ${paxCount === 1 ? 'pessoa' : 'pessoas'} = ${total.toFixed(2)}€ total (mala de cabine pequena incluída).`,
        bookingUrl: buildRyanairBookingUrl({
          originIata: args.originIata,
          destIata: args.destIata,
          date: dep.date,
          adults: args.adults,
          children: args.children,
          lang: loc,
        }),
        compareUrl: `https://www.google.com/travel/flights?q=${encodeURIComponent(
          `Flights from ${args.originIata} to ${args.destIata} on ${dep.date} one way`
        )}&curr=EUR&hl=${googleHl(loc)}`,
      };
    });
  } catch {
    return [];
  }
}

/* ------------------------------------------------------------------ */
/* RYANAIR 1 ESCALA v2 + JUNÇÃO CROSS-AIRLINE LOW-COST                */
/* Usa janelas horárias exatas (manhã/tarde/noite) na Ryanair para    */
/* encontrar ligações tanto na IDA como na VOLTA, e combina também    */
/* Ryanair + outras low-cost (Vueling, easyJet, Wizz Air, Transavia). */
/* ------------------------------------------------------------------ */

const ryanairRoutesCache = new Map<string, Set<string>>();
const ryanairDepCache = new Map<string, NonNullable<RyanairFare['outbound']>[]>();

const NON_SCHENGEN_HUBS = new Set([
  'STN', 'LTN', 'MAN', 'BHX', 'BRS', 'EDI', 'EMA', 'LBA', 'LPL', 'NCL', 'GLA', 'PIK', 'BOH', 'EXT',
  'DUB', 'ORK', 'SNN', 'BFS', 'NOC', 'KIR', 'SOF', 'OTP', 'TIA', 'TGD', 'SKP', 'BEG', 'SJJ', 'RAK',
  'AGA', 'FEZ', 'TNG', 'CMN', 'PFO', 'LCA',
]);

const PRIORITY_HUBS = new Set([
  'STN', 'BGY', 'MAD', 'BCN', 'DUB', 'CRL', 'BVA', 'MLA', 'CIA', 'FCO', 'MXP',
  'AGP', 'VLC', 'PMI', 'BER', 'VIE', 'NAP', 'BLQ', 'MAN', 'EDI', 'BUD', 'WMI', 'KRK',
]);

const CROSS_AIRLINE_HUBS = new Set([
  'BCN', 'MAD', 'FCO', 'MXP', 'STN', 'LGW', 'VIE', 'BUD', 'AMS', 'ORY', 'BVA', 'DUB', 'AGP', 'VLC', 'MLA', 'BER', 'BRU',
]);

function hhmmToMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minToHhmm(totalMin: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMin)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

async function getRyanairRoutes(iata: string): Promise<Set<string>> {
  const code = iata.toUpperCase();
  const cached = ryanairRoutesCache.get(code);
  if (cached) return cached;
  try {
    const res = await fetch(
      `https://www.ryanair.com/api/views/locate/searchWidget/routes/pt/airport/${code}`,
      { headers: UA, signal: AbortSignal.timeout(7000) }
    );
    if (!res.ok) return new Set();
    const list = (await res.json()) as Array<{ arrivalAirport?: { code?: string } }>;
    const set = new Set<string>();
    for (const item of list) {
      if (item.arrivalAirport?.code) set.add(item.arrivalAirport.code.toUpperCase());
    }
    ryanairRoutesCache.set(code, set);
    return set;
  } catch {
    return new Set();
  }
}

/**
 * Obtém TODOS os voos reais da Ryanair saindo de `originIata` em `date` (dia completo + janela matinal 05:00-14:30)
 * para não perder voos da manhã que permitem ligações no MESMO DIA.
 */
async function fetchRyanairDepartures(
  originIata: string,
  date: string,
  lang: AppLanguage = 'pt'
): Promise<NonNullable<RyanairFare['outbound']>[]> {
  const key = `${lang}|${originIata.toUpperCase()}|${date}`;
  const cached = ryanairDepCache.get(key);
  if (cached) return cached;

  const base =
    `https://www.ryanair.com/api/farfnd/v4/oneWayFares` +
    `?departureAirportIataCode=${originIata.toUpperCase()}` +
    `&outboundDepartureDateFrom=${date}` +
    `&outboundDepartureDateTo=${date}` +
    `&currency=EUR&market=${ryanairMarket(lang)}&limit=200`;

  const fetchList = async (url: string) => {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(8000) });
      if (!r.ok) return [];
      const d = (await r.json()) as { fares?: RyanairFare[] };
      return (d.fares || [])
        .map((f) => f.outbound)
        .filter(
          (o): o is NonNullable<RyanairFare['outbound']> =>
            Boolean(o?.arrivalAirport?.iataCode && o.departureDate && o.arrivalDate && o.price?.value && o.price.value > 0)
        );
    } catch {
      return [];
    }
  };

  const [allDay, morning] = await Promise.all([
    fetchList(base),
    fetchList(`${base}&outboundDepartureTimeFrom=05:00&outboundDepartureTimeTo=14:30`),
  ]);

  const seen = new Set<string>();
  const merged: NonNullable<RyanairFare['outbound']>[] = [];
  for (const f of [...allDay, ...morning]) {
    const k = `${f.arrivalAirport!.iataCode!.toUpperCase()}|${f.departureDate}`;
    if (seen.has(k)) continue;
    seen.add(k);
    merged.push(f);
  }
  if (merged.length > 0) ryanairDepCache.set(key, merged);
  return merged;
}

function formatHmDuration(mins: number): string {
  const safe = Math.max(15, Math.round(mins));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}h${m ? ` ${String(m).padStart(2, '0')}m` : ''}`;
}

async function fetchRyanairConnectingLeg(args: {
  legIndex: number;
  direction: 'ida' | 'intercidades' | 'volta';
  originIata: string;
  destIata: string;
  date: string;
  adults: number;
  children: number;
  nearbyHubNote?: string;
  lang?: AppLanguage;
}): Promise<TransportOption[]> {
  const loc = safeLang(args.lang);
  try {
    const origCode = args.originIata.toUpperCase();
    const destCode = args.destIata.toUpperCase();
    const [origRoutes, destRoutes] = await Promise.all([
      getRyanairRoutes(origCode),
      getRyanairRoutes(destCode),
    ]);
    const commonHubs = new Set(
      Array.from(origRoutes).filter((c) => destRoutes.has(c) && c !== origCode && c !== destCode)
    );
    if (commonHubs.size === 0) return [];

    const allDeps = await fetchRyanairDepartures(origCode, args.date, loc);
    const matchingHubDeps = allDeps.filter((o) => commonHubs.has(o.arrivalAirport!.iataCode!.toUpperCase()));
    if (matchingHubDeps.length === 0) return [];

    // Prioriza hubs grandes + tarifas baratas (até 14 candidatos, permitindo 1 voo matinal + 1 barato no mesmo hub)
    const ranked = [...matchingHubDeps].sort((a, b) => {
      const ha = a.arrivalAirport!.iataCode!.toUpperCase();
      const hb = b.arrivalAirport!.iataCode!.toUpperCase();
      const scoreA = (a.price?.value || 9999) - (PRIORITY_HUBS.has(ha) ? 18 : 0);
      const scoreB = (b.price?.value || 9999) - (PRIORITY_HUBS.has(hb) ? 18 : 0);
      return scoreA - scoreB;
    });

    const perHubCount = new Map<string, number>();
    const leg1Candidates: NonNullable<RyanairFare['outbound']>[] = [];
    for (const f of ranked) {
      const hc = f.arrivalAirport!.iataCode!.toUpperCase();
      const cnt = perHubCount.get(hc) || 0;
      if (cnt >= 2) continue;
      perHubCount.set(hc, cnt + 1);
      leg1Candidates.push(f);
      if (leg1Candidates.length >= 14) break;
    }

    const paxCount = Math.max(1, args.adults + args.children);
    const maxLayoverMin = 18 * 60;

    // Usa outboundDepartureTimeFrom/To para obter EXATAMENTE o voo mais barato DEPOIS de f1 aterrar!
    const fetchHubToDestWindow = async (
      hubCode: string,
      targetDate: string,
      timeFrom?: string,
      timeTo?: string
    ) => {
      let u =
        `https://www.ryanair.com/api/farfnd/v4/oneWayFares` +
        `?departureAirportIataCode=${hubCode}` +
        `&arrivalAirportIataCode=${destCode}` +
        `&outboundDepartureDateFrom=${targetDate}` +
        `&outboundDepartureDateTo=${targetDate}` +
        `&currency=EUR&market=${ryanairMarket(loc)}`;
      if (timeFrom) u += `&outboundDepartureTimeFrom=${encodeURIComponent(timeFrom)}`;
      if (timeTo) u += `&outboundDepartureTimeTo=${encodeURIComponent(timeTo)}`;
      try {
        const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(7000) });
        if (!r.ok) return [];
        const d = (await r.json()) as { fares?: RyanairFare[] };
        return (d.fares || [])
          .map((f) => f.outbound)
          .filter(
            (o): o is NonNullable<RyanairFare['outbound']> =>
              Boolean(o?.departureDate && o?.arrivalDate && o?.price?.value && o.price.value > 0)
          );
      } catch {
        return [];
      }
    };

    const combos: Array<{ opt: TransportOption; sameDay: boolean; layoverMin: number }> = [];

    await Promise.all(
      leg1Candidates.map(async (f1) => {
        const hubCode = f1.arrivalAirport!.iataCode!.toUpperCase();
        const hubName = f1.arrivalAirport!.name || hubCode;
        const arr1 = parseIsoLocal(f1.arrivalDate!);
        const arr1Min = hhmmToMin(arr1.time);
        const minLayover = NON_SCHENGEN_HUBS.has(hubCode) ? 150 : 115;

        const queries: Promise<NonNullable<RyanairFare['outbound']>[]>[] = [];

        // 1) Ligação no MESMO DIA de chegada ao hub (a partir de arr1 + minLayover até 23:59)
        const earliestSameDayMin = arr1Min + minLayover;
        if (earliestSameDayMin <= 22 * 60 + 45) {
          queries.push(
            fetchHubToDestWindow(hubCode, arr1.date, minToHhmm(earliestSameDayMin), '23:59')
          );
        }

        // 2) Ligação na MANHÃ/DIA SEGUINTE dentro da janela de 18h (evita ser tapada por voos noturnos fora da janela!)
        const nextDayAfterArr = addDays(arr1.date, 1);
        const earliestNextMin = Math.max(5 * 60, arr1Min + minLayover - 24 * 60);
        const latestNextMin = Math.min(23 * 60 + 45, arr1Min + maxLayoverMin - 24 * 60);
        if (latestNextMin >= earliestNextMin && arr1Min >= 9 * 60) {
          queries.push(
            fetchHubToDestWindow(
              hubCode,
              nextDayAfterArr,
              minToHhmm(earliestNextMin),
              minToHhmm(latestNextMin)
            )
          );
        }

        const f2Lists = await Promise.all(queries);
        const seenF2 = new Set<string>();
        const f2List = f2Lists.flat().filter((f2) => {
          const k = `${f2.departureDate}|${f2.flightNumber || ''}`;
          if (seenF2.has(k)) return false;
          seenF2.add(k);
          return true;
        });

        for (const f2 of f2List) {
          const arr1Ms = new Date(f1.arrivalDate!).getTime();
          const dep2Ms = new Date(f2.departureDate!).getTime();
          const layoverMin = Math.round((dep2Ms - arr1Ms) / 60000);
          if (layoverMin < minLayover || layoverMin > maxLayoverMin) continue;

          const dep1 = parseIsoLocal(f1.departureDate!);
          const dep2 = parseIsoLocal(f2.departureDate!);
          const arr2 = parseIsoLocal(f2.arrivalDate!);

          const flight1Min = Math.max(45, Math.round((arr1Ms - new Date(f1.departureDate!).getTime()) / 60000));
          const flight2Min = Math.max(45, Math.round((new Date(f2.arrivalDate!).getTime() - dep2Ms) / 60000));
          const totalDurationMin = flight1Min + layoverMin + flight2Min;

          const p1PerPax = Math.round(f1.price!.value * 100) / 100;
          const p2PerPax = Math.round(f2.price!.value * 100) / 100;
          const p1Total = Math.round(p1PerPax * paxCount * 100) / 100;
          const p2Total = Math.round(p2PerPax * paxCount * 100) / 100;
          const combinedPerPax = Math.round((p1PerPax + p2PerPax) * 100) / 100;
          const combinedTotal = Math.round((p1Total + p2Total) * 100) / 100;

          const url1 = buildRyanairBookingUrl({
            originIata: origCode,
            destIata: hubCode,
            date: dep1.date,
            adults: args.adults,
            children: args.children,
            lang: loc,
          });
          const url2 = buildRyanairBookingUrl({
            originIata: hubCode,
            destIata: destCode,
            date: dep2.date,
            adults: args.adults,
            children: args.children,
            lang: loc,
          });

          const seg1: TransportSegment = {
            provider: 'Ryanair',
            flightNumber: f1.flightNumber || undefined,
            from: `${f1.departureAirport?.name || origCode} (${origCode})`,
            to: `${hubName} (${hubCode})`,
            date: dep1.date,
            departTime: dep1.time,
            arriveDate: arr1.date,
            arriveTime: arr1.time,
            priceTotal: p1Total,
            pricePerPerson: p1PerPax,
            bookingUrl: url1,
          };

          const seg2: TransportSegment = {
            provider: 'Ryanair',
            flightNumber: f2.flightNumber || undefined,
            from: `${hubName} (${hubCode})`,
            to: `${f2.arrivalAirport?.name || destCode} (${destCode})`,
            date: dep2.date,
            departTime: dep2.time,
            arriveDate: arr2.date,
            arriveTime: arr2.time,
            priceTotal: p2Total,
            pricePerPerson: p2PerPax,
            bookingUrl: url2,
          };

          const sameDay = dep1.date === arr2.date;
          const layoverLabel = formatHmDuration(layoverMin);
          const overnightTag = dep2.date !== arr1.date ? ' · escala noturna' : '';

          combos.push({
            sameDay,
            layoverMin,
            opt: {
              id: `ryr-conn-${args.legIndex}-${dep1.date}-${hubCode}-${dep2.time}`,
              legIndex: args.legIndex,
              direction: args.direction,
              mode: 'aviao',
              provider: `Ryanair (via ${hubName} · 2 voos)`,
              from: seg1.from,
              to: seg2.to,
              date: dep1.date,
              departTime: dep1.time,
              arriveDate: arr2.date,
              arriveTime: arr2.time,
              durationLabel: formatHmDuration(totalDurationMin),
              stopsLabel: `1 escala em ${hubName} (${layoverLabel}${overnightTag})`,
              priceTotal: combinedTotal,
              pricePerPerson: combinedPerPax,
              approximate: false,
              notes: `${args.nearbyHubNote ? `${args.nearbyHubNote} ` : ''}Combinação self-transfer de 2 voos Ryanair (${p1PerPax.toFixed(2)}€ + ${p2PerPax.toFixed(2)}€ = ${combinedPerPax.toFixed(2)}€/pessoa × ${paxCount} = ${combinedTotal.toFixed(2)}€). Reserve os 2 bilhetes separados nos links abaixo.`,
              bookingUrl: url1,
              compareUrl: `https://www.google.com/travel/flights?q=${encodeURIComponent(
                `Flights from ${origCode} to ${destCode} on ${dep1.date} one way`
              )}&curr=EUR&hl=${googleHl(loc)}`,
              segments: [seg1, seg2],
            },
          });
        }
      })
    );

    // Ordena por preço crescente (favorecendo ligações no mesmo dia quando preço semelhante)
    // Mantém a melhor opção NO MESMO DIA e (se mais barata) a melhor com escala noturna por hub, até 8 opções no total
    combos.sort((a, b) => {
      if (Math.abs(a.opt.priceTotal - b.opt.priceTotal) <= 6 && a.sameDay !== b.sameDay) {
        return a.sameDay ? -1 : 1;
      }
      return a.opt.priceTotal - b.opt.priceTotal;
    });

    const seenHubMode = new Set<string>();
    const bestSameDayPriceByHub = new Map<string, number>();
    const best: TransportOption[] = [];
    for (const c of combos) {
      const hub = c.opt.segments?.[0]?.to || c.opt.id;
      const modeKey = `${hub}|${c.sameDay ? 'day' : 'night'}`;
      if (seenHubMode.has(modeKey)) continue;
      // Só mantém uma opção com escala noturna no mesmo hub se for realmente mais barata do que a ligação no mesmo dia
      if (!c.sameDay) {
        const samePrice = bestSameDayPriceByHub.get(hub);
        if (samePrice != null && c.opt.priceTotal >= samePrice - 5) continue;
      } else {
        bestSameDayPriceByHub.set(hub, c.opt.priceTotal);
      }
      seenHubMode.add(modeKey);
      best.push(c.opt);
      if (best.length >= 8) break;
    }
    return best;
  } catch {
    return [];
  }
}

/**
 * Combinação CROSS-AIRLINE LOW-COST REAL (ex.: Ryanair + Vueling / easyJet / Wizz Air / Transavia / Volotea / Aegean).
 * Corre quando a Ryanair sozinha não encontrou uma ligação barata nessa direção (ida ou volta).
 */
async function fetchCrossLowCostConnectingLeg(args: {
  query: TripQuery;
  legIndex: number;
  direction: 'ida' | 'intercidades' | 'volta';
  originIata: string;
  destIata: string;
  destCityName: string;
  date: string;
  excludeHubs?: Set<string>;
}): Promise<TransportOption[]> {
  if (!serpApiConfigured()) return [];
  const loc = safeLang(args.query.lang);
  try {
    const origCode = args.originIata.toUpperCase();
    const destCode = args.destIata.toUpperCase();
    const allDeps = await fetchRyanairDepartures(origCode, args.date, loc);
    if (allDeps.length === 0) return [];

    // Escolhe os 2 melhores mega-hubs multi-companhia com voo Ryanair barato e chegada a tempo de ligação no mesmo dia
    const candidates = allDeps
      .filter((f1) => {
        const hc = f1.arrivalAirport!.iataCode!.toUpperCase();
        if (hc === origCode || hc === destCode || !CROSS_AIRLINE_HUBS.has(hc)) return false;
        if (args.excludeHubs?.has(hc)) return false;
        const arr1 = parseIsoLocal(f1.arrivalDate!);
        return arr1.date === args.date && hhmmToMin(arr1.time) <= 18 * 60 + 30 && (f1.price?.value || 999) <= 68;
      })
      .sort((a, b) => (a.price?.value || 999) - (b.price?.value || 999));

    const pickedHubs = new Set<string>();
    const topLeg1: NonNullable<RyanairFare['outbound']>[] = [];
    for (const c of candidates) {
      const hc = c.arrivalAirport!.iataCode!.toUpperCase();
      if (pickedHubs.has(hc)) continue;
      pickedHubs.add(hc);
      topLeg1.push(c);
      if (topLeg1.length >= 2) break;
    }
    if (topLeg1.length === 0) return [];

    const paxCount = Math.max(1, args.query.adults + args.query.children);
    const out: TransportOption[] = [];

    await Promise.all(
      topLeg1.map(async (f1) => {
        const hubCode = f1.arrivalAirport!.iataCode!.toUpperCase();
        const hubName = f1.arrivalAirport!.name || hubCode;
        const dep1 = parseIsoLocal(f1.departureDate!);
        const arr1 = parseIsoLocal(f1.arrivalDate!);
        const minLayover = NON_SCHENGEN_HUBS.has(hubCode) ? 150 : 120;

        // Tenta primeiro a Travelpayouts Flight API (gratuita, 200 req/h) para poupar créditos SerpApi!
        let leg2Opts: TransportOption[] = [];
        if (travelpayoutsConfigured()) {
          leg2Opts = await fetchTravelpayoutsOneWayFlights({
            query: args.query,
            legIndex: args.legIndex,
            direction: args.direction,
            originIata: hubCode,
            destIata: destCode,
            fromCity: hubName,
            toCity: args.destCityName,
            departureAt: arr1.date,
            excludeRyanair: true,
          });
        }
        if (leg2Opts.length === 0) {
          leg2Opts = await fetchSerpApiOneWayFlights({
            query: args.query,
            legIndex: args.legIndex,
            direction: args.direction,
            fromCity: hubName,
            toCity: args.destCityName,
            date: arr1.date,
            originIataOverride: hubCode,
            destIataOverride: destCode,
          });
        }

        // Apenas voos DIRETOS reais de outra companhia (Vueling, easyJet, Wizz Air, Transavia, Aegean, TAP, etc.)
        const validLeg2 = leg2Opts
          .filter((o2) => {
            if (o2.stopsLabel !== 'Direto' || o2.priceTotal <= 0) return false;
            if (/ryanair/i.test(o2.provider)) return false;
            const dep2Ms = new Date(`${o2.date}T${o2.departTime}:00`).getTime();
            const arr1Ms = new Date(f1.arrivalDate!).getTime();
            const layMin = Math.round((dep2Ms - arr1Ms) / 60000);
            return layMin >= minLayover && layMin <= 14 * 60;
          })
          .sort((a, b) => a.priceTotal - b.priceTotal);

        const best2 = validLeg2[0];
        if (!best2) return;

        const dep2Ms = new Date(`${best2.date}T${best2.departTime}:00`).getTime();
        const arr1Ms = new Date(f1.arrivalDate!).getTime();
        const layoverMin = Math.round((dep2Ms - arr1Ms) / 60000);
        const flight1Min = Math.max(45, Math.round((arr1Ms - new Date(f1.departureDate!).getTime()) / 60000));
        const arr2Ms = new Date(`${best2.arriveDate}T${best2.arriveTime}:00`).getTime();
        const flight2Min = Math.max(45, Math.round((arr2Ms - dep2Ms) / 60000));

        const p1PerPax = Math.round(f1.price!.value * 100) / 100;
        const p1Total = Math.round(p1PerPax * paxCount * 100) / 100;
        const p2Total = best2.priceTotal;
        const p2PerPax = best2.pricePerPerson ?? Math.round((p2Total / paxCount) * 100) / 100;
        const combinedTotal = Math.round((p1Total + p2Total) * 100) / 100;
        const combinedPerPax = Math.round((p1PerPax + p2PerPax) * 100) / 100;

        const cleanProvider2 = best2.provider.replace(/\s*\([^)]*\)/g, '').trim();
        const flightNum2 = best2.provider.match(/\(([^)]+)\)/)?.[1];

        const url1 = buildRyanairBookingUrl({
          originIata: origCode,
          destIata: hubCode,
          date: dep1.date,
          adults: args.query.adults,
          children: args.query.children,
          lang: loc,
        });

        const seg1: TransportSegment = {
          provider: 'Ryanair',
          flightNumber: f1.flightNumber || undefined,
          from: `${f1.departureAirport?.name || origCode} (${origCode})`,
          to: `${hubName} (${hubCode})`,
          date: dep1.date,
          departTime: dep1.time,
          arriveDate: arr1.date,
          arriveTime: arr1.time,
          priceTotal: p1Total,
          pricePerPerson: p1PerPax,
          bookingUrl: url1,
        };
        const seg2: TransportSegment = {
          provider: cleanProvider2,
          flightNumber: flightNum2,
          from: best2.from,
          to: best2.to,
          date: best2.date,
          departTime: best2.departTime,
          arriveDate: best2.arriveDate,
          arriveTime: best2.arriveTime,
          priceTotal: p2Total,
          pricePerPerson: p2PerPax,
          bookingUrl: best2.bookingUrl,
        };

        out.push({
          id: `lc-mix-${args.legIndex}-${dep1.date}-${hubCode}-${best2.departTime}`,
          legIndex: args.legIndex,
          direction: args.direction,
          mode: 'aviao',
          provider: `Ryanair + ${cleanProvider2} (via ${hubName} · 2 voos)`,
          from: seg1.from,
          to: seg2.to,
          date: dep1.date,
          departTime: dep1.time,
          arriveDate: best2.arriveDate,
          arriveTime: best2.arriveTime,
          durationLabel: formatHmDuration(flight1Min + layoverMin + flight2Min),
          stopsLabel: `1 escala em ${hubName} (${formatHmDuration(layoverMin)})`,
          priceTotal: combinedTotal,
          pricePerPerson: combinedPerPax,
          approximate: false,
          notes: `Combinação self-transfer multi-companhia (Ryanair ${p1PerPax.toFixed(2)}€ + ${cleanProvider2} ${p2PerPax.toFixed(2)}€ = ${combinedPerPax.toFixed(2)}€/pessoa × ${paxCount} = ${combinedTotal.toFixed(2)}€). Reserve os 2 bilhetes separados nos links abaixo.`,
          bookingUrl: url1,
          compareUrl: best2.compareUrl,
          segments: [seg1, seg2],
        });
      })
    );

    return out.sort((a, b) => a.priceTotal - b.priceTotal);
  } catch {
    return [];
  }
}

function dedupeAndSortAscending(items: TransportOption[]): TransportOption[] {
  const sorted = [...items].sort((a, b) => a.priceTotal - b.priceTotal);
  const seen = new Set<string>();
  const out: TransportOption[] = [];
  for (const item of sorted) {
    const k = `${item.legIndex}|${item.direction}|${item.mode}|${item.provider}|${item.date}|${item.departTime}|${item.arriveDate}|${item.arriveTime}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}

function buildExtraLinksForRoute(args: {
  from: string;
  to: string;
  date: string;
  returnDate?: string;
  fromIata: string | null;
  toIata: string | null;
  sameCountryPT: boolean;
  isIntercontinental: boolean;
  adults: number;
  children: number;
  lang?: AppLanguage;
}): SourceLink[] {
  const loc = safeLang(args.lang);
  const hl = googleHl(loc);
  const links: SourceLink[] = [];
  if (args.sameCountryPT) {
    links.push(
      { title: 'Rede Expressos', url: 'https://rede-expressos.pt/pt' },
      { title: 'CP — Comboios de Portugal', url: 'https://www.cp.pt/passageiros/pt/comprar-bilhetes' },
      { title: 'Omio (autocarro + comboio)', url: loc === 'pt' ? 'https://www.omio.pt/' : 'https://www.omio.com/' }
    );
    return links;
  }

  const fromCode = args.fromIata || args.from;
  const toCode = args.toIata || args.to;

  if (args.isIntercontinental) {
    const dateClause = args.returnDate
      ? `on ${args.date} through ${args.returnDate}`
      : `on ${args.date} one way`;
    links.push(
      {
        title: `Google Voos (${fromCode} → ${toCode})`,
        url: `https://www.google.com/travel/flights?q=${encodeURIComponent(
          `Flights from ${fromCode} to ${toCode} ${dateClause}`
        )}&curr=EUR&hl=${hl}`,
      },
      {
        title: `Skyscanner (${fromCode} → ${toCode})`,
        url: `https://www.skyscanner.pt/transporte/voos/${encodeURIComponent(fromCode.toLowerCase())}/${encodeURIComponent(toCode.toLowerCase())}/${args.date.replace(/-/g, '').slice(2)}/${args.returnDate ? `${args.returnDate.replace(/-/g, '').slice(2)}/` : ''}?adults=${Math.max(1, args.adults)}&children=${Math.max(0, args.children)}`,
      },
      {
        title: `Kayak (${fromCode} → ${toCode})`,
        url: `https://www.kayak.pt/flights/${encodeURIComponent(fromCode)}-${encodeURIComponent(toCode)}/${args.date}${args.returnDate ? `/${args.returnDate}` : ''}/${Math.max(1, args.adults)}adults?sort=price_a`,
      },
      { title: 'TAP Air Portugal', url: 'https://www.flytap.com/pt-pt/' }
    );
    return links;
  }

  links.push({ title: 'Omio (comboio, autocarro e avião)', url: loc === 'pt' ? 'https://www.omio.pt/' : 'https://www.omio.com/' });
  if (args.fromIata && args.toIata) {
    links.push({
      title: `Google Voos (${args.fromIata} → ${args.toIata})`,
      url: `https://www.google.com/travel/flights?q=${encodeURIComponent(
        `Flights from ${args.fromIata} to ${args.toIata} on ${args.date}`
      )}&curr=EUR&hl=${hl}`,
    });
  }
  return links;
}

function localizeTransportOption(o: TransportOption, lang: AppLanguage): TransportOption {
  if (lang === 'pt') return o;
  return {
    ...o,
    provider: localizeDynamicText(o.provider, lang),
    stopsLabel: localizeDynamicText(o.stopsLabel, lang),
    notes: o.notes ? localizeDynamicText(o.notes, lang) : o.notes,
    segments: o.segments?.map((s) => ({
      ...s,
      provider: localizeDynamicText(s.provider, lang),
    })),
  };
}

function localizeSourceLinks(links: SourceLink[], lang: AppLanguage): SourceLink[] {
  if (lang === 'pt') return links;
  return links.map((l) => ({ ...l, title: localizeDynamicText(l.title, lang) }));
}

function localizeTransportBundle(bundle: LiveTransportBundle, lang: AppLanguage): LiveTransportBundle {
  if (lang === 'pt') return bundle;
  return {
    ...bundle,
    legs: bundle.legs.map((leg) => ({
      ...leg,
      options: leg.options.map((o) => localizeTransportOption(o, lang)),
      extraOperators: localizeSourceLinks(leg.extraOperators, lang),
    })),
    options: bundle.options.map((o) => localizeTransportOption(o, lang)),
    sources: localizeSourceLinks(bundle.sources, lang),
    extraOperators: localizeSourceLinks(bundle.extraOperators, lang),
  };
}

export interface LiveTransportBundle {
  legs: TransportLegGroup[];
  options: TransportOption[];
  sources: SourceLink[];
  distanceKm: number | null;
  sameCountryPT: boolean;
  extraOperators: SourceLink[];
}

/** Pesquisa uma única etapa (usado em viagens multidestino para consultar TODAS as operadoras e ordenar por preço crescente) */
async function searchOneMultiCityLeg(args: {
  query: TripQuery;
  legIndex: number;
  direction: 'ida' | 'intercidades' | 'volta';
  label: string;
  from: string;
  to: string;
  date: string;
}): Promise<{ group: TransportLegGroup; sources: SourceLink[] }> {
  const { query, legIndex, direction, label, from, to, date } = args;
  const lang = safeLang(query.lang);
  const [fromGeo, toGeo] = await Promise.all([geocodeCity(from, lang), geocodeCity(to, lang)]);
  const distanceKm =
    fromGeo && toGeo ? Math.round(haversineKm(fromGeo.lat, fromGeo.lon, toGeo.lat, toGeo.lon)) : null;
  const sameCountryPT = fromGeo?.countryCode === 'PT' && toGeo?.countryCode === 'PT';
  const isLongDistance = distanceKm != null && distanceKm >= 350;
  const isIntercontinental = distanceKm != null && distanceKm >= 3800;
  const skipGroundEurope = distanceKm != null && distanceKm >= 2600;
  const nearbyRadius = isLongDistance && !isIntercontinental ? 220 : 0;

  const [flixFrom, flixTo, ryrFroms, ryrTos, rjFrom, rjTo] = await Promise.all([
    skipGroundEurope ? Promise.resolve(null) : resolveFlixCity(from, fromGeo, lang),
    skipGroundEurope ? Promise.resolve(null) : resolveFlixCity(to, toGeo, lang),
    isIntercontinental ? Promise.resolve([]) : resolveRyanairAirports(from, fromGeo, nearbyRadius, lang),
    isIntercontinental ? Promise.resolve([]) : resolveRyanairAirports(to, toGeo, nearbyRadius, lang),
    skipGroundEurope ? Promise.resolve(null) : resolveRegioJetCity(from, fromGeo),
    skipGroundEurope ? Promise.resolve(null) : resolveRegioJetCity(to, toGeo),
  ]);

  const tasks: Promise<TransportOption[]>[] = [];
  const sources: SourceLink[] = [];
  const discoveredExtras: SourceLink[] = [];

  const hasFlixDirect = Boolean(flixFrom && flixTo && flixFrom.id !== flixTo.id);
  if (hasFlixDirect && flixFrom && flixTo) {
    sources.push({
      title: `FlixBus (${flixFrom.name} → ${flixTo.name})`,
      url: buildFlixBookingUrl({
        fromCity: flixFrom,
        toCity: flixTo,
        date,
        adults: query.adults,
        children: query.children,
        lang,
      }),
    });
    tasks.push(
      fetchFlixLeg({
        legIndex,
        direction,
        fromCity: flixFrom,
        toCity: flixTo,
        date,
        adults: query.adults,
        children: query.children,
        lang,
      })
    );
  }

  // RegioJet LIVE (comboios e autocarros na Europa Central/Ocidental — gratuito)
  if (rjFrom && rjTo && rjFrom.id !== rjTo.id) {
    tasks.push(
      fetchRegioJetLeg({
        legIndex,
        direction,
        fromCity: rjFrom,
        toCity: rjTo,
        date,
        adults: query.adults,
        children: query.children,
      }).then((res) => {
        if (res.source) sources.push(res.source);
        return res.options;
      })
    );
  }

  // Google Maps Transit LIVE via SerpApi (CP, Rede Expressos, Gipsyy, ALSA, Renfe, Iryo, SNCF, Eurostar, Trenitalia, Italo, DB, etc.)
  // Só corre quando origem E destino são cidades reais reconhecidas (poupa créditos em erros de escrita) e até 950 km, com cache de 7 dias em D1!
  const canTryTransit =
    serpApiConfigured() &&
    Boolean(fromGeo && toGeo) &&
    !isIntercontinental &&
    (sameCountryPT || (distanceKm != null && distanceKm <= 950)) &&
    !/funchal|ponta delgada|madeira|acores|açores|terceira|tenerife|maiorka|maiorca|ibiza|reiquiavique|reykjavik|malta|chipre/i.test(
      `${from} ${to}`
    );

  if (canTryTransit) {
    const fromAddr = fromGeo ? `${fromGeo.name}, ${fromGeo.country}` : from;
    const toAddr = toGeo ? `${toGeo.name}, ${toGeo.country}` : to;
    tasks.push(
      fetchSerpApiTransit({
        legIndex,
        direction,
        origin: fromAddr,
        destination: toAddr,
        date,
        adults: query.adults,
        children: query.children,
        distanceKm,
        skipFlixBus: hasFlixDirect,
      }).then((res: SerpTransitResult) => {
        if (res.source) sources.push(res.source);
        discoveredExtras.push(...res.discoveredOperators);
        return res.options;
      })
    );
  }

  const pairs: Array<{ o: MatchedAirport; d: MatchedAirport }> = [];
  for (const o of ryrFroms) {
    for (const d of ryrTos) {
      if (o.airport.code !== d.airport.code) pairs.push({ o, d });
    }
  }
  for (const { o, d } of pairs.slice(0, 6)) {
    const hubNote = d.isNearbyHub
      ? `Aeroporto próximo a ${d.distanceKm} km de ${toGeo?.name || to}.`
      : o.isNearbyHub
        ? `Aeroporto de partida a ${o.distanceKm} km de ${fromGeo?.name || from}.`
        : undefined;
    tasks.push(
      fetchRyanairLeg({
        legIndex,
        direction,
        originIata: o.airport.code,
        destIata: d.airport.code,
        dateFrom: date,
        dateTo: date,
        adults: query.adults,
        children: query.children,
        nearbyHubNote: hubNote,
        lang,
      })
    );
  }

  // Se não existir voo direto Ryanair entre o par principal (ex.: LIS -> ZAG), procura combinações de 2 voos Ryanair (1 escala) em paralelo!
  let launchedConnecting = false;
  if (pairs.length > 0 && !isIntercontinental && (distanceKm == null || distanceKm >= 300)) {
    const primaryPair = pairs[0];
    const origRoutes = await getRyanairRoutes(primaryPair.o.airport.code);
    if (!origRoutes.has(primaryPair.d.airport.code.toUpperCase())) {
      launchedConnecting = true;
      const hubNote = primaryPair.d.isNearbyHub
        ? `Aeroporto próximo a ${primaryPair.d.distanceKm} km de ${toGeo?.name || to}.`
        : primaryPair.o.isNearbyHub
          ? `Aeroporto de partida a ${primaryPair.o.distanceKm} km de ${fromGeo?.name || from}.`
          : undefined;
      sources.push({
        title: `Ryanair 1 escala (${primaryPair.o.airport.code} → hub → ${primaryPair.d.airport.code})`,
        url: buildRyanairBookingUrl({
          originIata: primaryPair.o.airport.code,
          destIata: primaryPair.d.airport.code,
          date,
          adults: query.adults,
          children: query.children,
          lang,
        }),
      });
      tasks.push(
        fetchRyanairConnectingLeg({
          legIndex,
          direction,
          originIata: primaryPair.o.airport.code,
          destIata: primaryPair.d.airport.code,
          date,
          adults: query.adults,
          children: query.children,
          nearbyHubNote: hubNote,
          lang,
        })
      );
    }
  }

  const maxIataDist = isLongDistance ? 220 : 45;
  const [fromIata, toIata] = await Promise.all([
    pairs[0]?.o.airport.code
      ? Promise.resolve(pairs[0].o.airport.code)
      : resolveGlobalIata(from, fromGeo, maxIataDist),
    pairs[0]?.d.airport.code
      ? Promise.resolve(pairs[0].d.airport.code)
      : resolveGlobalIata(to, toGeo, maxIataDist),
  ]);

  // Travelpayouts Flight API (gratuita, 200 pedidos/hora — todas as companhias aéreas)
  if (travelpayoutsConfigured() && fromIata && toIata && fromIata !== toIata) {
    tasks.push(
      fetchTravelpayoutsOneWayFlights({
        query,
        legIndex,
        direction,
        originIata: fromIata,
        destIata: toIata,
        fromCity: from,
        toCity: to,
        departureAt: query.dateMode === 'flexible' ? date.slice(0, 7) : date,
        isIntercontinental,
      })
    );
  }

  let flatOptions = (await Promise.all(tasks)).flat();

  // SerpApi Google Voos: usado em fallback quando Travelpayouts + Ryanair ainda não trouxeram cobertura suficiente
  // (em intercontinental se < 2 voos; na Europa se < 2 voos ou sem outra companhia quando o voo mais barato > 75€/pax),
  // sempre protegido pela cache persistente de 6h na Cloudflare D1!
  if (serpApiConfigured() && fromIata && toIata && fromIata !== toIata) {
    const paxCountLocal = Math.max(1, query.adults + query.children);
    const flightsFound = flatOptions.filter((o) => o.mode === 'aviao');
    const nonRyrFlights = flightsFound.filter((o) => !o.id.startsWith('ryr-'));
    const cheapestSoFar =
      flightsFound.length > 0
        ? Math.min(...flightsFound.map((o) => o.pricePerPerson ?? o.priceTotal / paxCountLocal))
        : Infinity;

    const needsSerpFlights = isIntercontinental
      ? flightsFound.length < 2
      : flightsFound.length < 2 || (nonRyrFlights.length === 0 && cheapestSoFar > 75);

    if (needsSerpFlights) {
      sources.push({
        title: `Google Voos (${fromIata} → ${toIata})`,
        url: `https://www.google.com/travel/flights?q=${encodeURIComponent(
          `Flights from ${fromIata} to ${toIata} on ${date} one way`
        )}&curr=EUR&hl=${googleHl(lang)}`,
      });
      const serpOpts = await fetchSerpApiOneWayFlights({
        query,
        legIndex,
        direction,
        fromCity: from,
        toCity: to,
        date,
        originIataOverride: fromIata,
        destIataOverride: toIata,
      });
      flatOptions = [...flatOptions, ...serpOpts];
    }
  }

  // Fallback inteligente em paralelo: tenta 2 voos Ryanair (1 escala) quando não há voo direto barato (<=75€/pax) no dia exato,
  // evitando cascatas sequenciais lentas quando já existem voos diretos baratos (ex.: OPO -> MAD)!
  if (!isIntercontinental && (distanceKm == null || distanceKm >= 300)) {
    const paxCount = Math.max(1, query.adults + query.children);
    const perPax = (o: TransportOption) => o.pricePerPerson ?? o.priceTotal / paxCount;
    const exactDayDirectFlights = flatOptions.filter(
      (o) =>
        o.mode === 'aviao' &&
        !o.id.startsWith('ryr-conn-') &&
        !o.id.startsWith('cross-conn-') &&
        o.stopsLabel === 'Direto' &&
        o.date === date
    );
    const cheapestExactDirectPerPax =
      exactDayDirectFlights.length > 0 ? Math.min(...exactDayDirectFlights.map(perPax)) : Infinity;

    const ryrConnTasks: Promise<TransportOption[]>[] = [];
    if (!launchedConnecting && pairs.length > 0 && (exactDayDirectFlights.length === 0 || cheapestExactDirectPerPax > 75)) {
      ryrConnTasks.push(
        fetchRyanairConnectingLeg({
          legIndex,
          direction,
          originIata: pairs[0].o.airport.code,
          destIata: pairs[0].d.airport.code,
          date,
          adults: query.adults,
          children: query.children,
          lang,
        })
      );
      if (pairs.length > 1 && exactDayDirectFlights.length === 0) {
        const alt = pairs[1];
        ryrConnTasks.push(
          fetchRyanairConnectingLeg({
            legIndex,
            direction,
            originIata: alt.o.airport.code,
            destIata: alt.d.airport.code,
            date,
            adults: query.adults,
            children: query.children,
            lang,
          })
        );
      }
    }
    if (ryrConnTasks.length > 0) {
      flatOptions = [...flatOptions, ...(await Promise.all(ryrConnTasks)).flat()];
    }

    // Combinação multi-companhia low-cost (Ryanair + Vueling/easyJet/Wizz Air/Transavia) apenas quando ainda não há voo barato (<85€/pax)
    const flightsSoFar = flatOptions.filter((o) => o.mode === 'aviao');
    const cheapestFlightPerPax =
      flightsSoFar.length > 0 ? Math.min(...flightsSoFar.map(perPax)) : Infinity;
    if (fromIata && toIata && (cheapestFlightPerPax > 85 || flightsSoFar.length < 2)) {
      const usedHubs = new Set(
        flatOptions
          .filter((o) => o.id.startsWith('ryr-conn-') && perPax(o) <= 80)
          .map((o) => o.segments?.[0]?.to.match(/\(([A-Z]{3})\)/)?.[1])
          .filter((x): x is string => Boolean(x))
      );
      const cross = await fetchCrossLowCostConnectingLeg({
        query,
        legIndex,
        direction,
        originIata: fromIata,
        destIata: toIata,
        destCityName: to,
        date,
        excludeHubs: usedHubs,
      });
      if (cross.length > 0) flatOptions = [...flatOptions, ...cross];
    }
  }

  const options = dedupeAndSortAscending(flatOptions);
  const baseExtras = buildExtraLinksForRoute({
    from,
    to,
    date,
    fromIata,
    toIata,
    sameCountryPT,
    isIntercontinental,
    adults: query.adults,
    children: query.children,
  });
  const extraMap = new Map<string, SourceLink>();
  for (const e of [...discoveredExtras, ...baseExtras]) extraMap.set(e.title.toLowerCase(), e);
  const extraOperators = Array.from(extraMap.values()).slice(0, 6);

  return {
    group: {
      legIndex,
      direction,
      label,
      from,
      to,
      targetDate: date,
      options,
      extraOperators,
    },
    sources,
  };
}

export async function searchLiveTransports(query: TripQuery): Promise<LiveTransportBundle> {
  const lang = safeLang(query.lang);
  const st = serverT(lang);

  // MODO APENAS IDA (1 única etapa: Origem -> Destino com todas as operadoras ordenadas por preço crescente)
  if (query.tripType === 'oneway') {
    const depDate =
      query.dateMode === 'specific' && query.departureDate
        ? query.departureDate
        : candidateDatesForMonth(query.flexibleMonth)[0] || addDays(todayStr(), 30);

    const origin = query.origin.trim();
    const destination = query.destination.trim();
    const [originGeo, destGeo] = await Promise.all([geocodeCity(origin, lang), geocodeCity(destination, lang)]);
    const distanceKm =
      originGeo && destGeo
        ? Math.round(haversineKm(originGeo.lat, originGeo.lon, destGeo.lat, destGeo.lon))
        : null;
    const sameCountryPT = originGeo?.countryCode === 'PT' && destGeo?.countryCode === 'PT';

    const legRes = await searchOneMultiCityLeg({
      query,
      legIndex: 0,
      direction: 'ida',
      label: st.legOut(origin, destination),
      from: origin,
      to: destination,
      date: depDate,
    });

    return localizeTransportBundle(
      {
        legs: [legRes.group],
        options: legRes.group.options,
        sources: legRes.sources,
        distanceKm,
        sameCountryPT,
        extraOperators: legRes.group.extraOperators,
      },
      lang
    );
  }

  // MODO MULTIDESTINO (2 ou mais cidades em sequência: Origem -> C1 -> C2 -> ... -> Origem)
  if (query.tripType === 'multicity' && query.stops.length >= 2) {
    const cleanStops = query.stops.filter((s) => s.city.trim().length > 0);
    const startDate =
      query.dateMode === 'specific' && query.departureDate
        ? query.departureDate
        : candidateDatesForMonth(query.flexibleMonth)[0] || addDays(todayStr(), 30);

    const legSpecs: Array<{
      legIndex: number;
      direction: 'ida' | 'intercidades' | 'volta';
      label: string;
      from: string;
      to: string;
      date: string;
    }> = [];

    let cursorDate = startDate;
    const origin = query.origin.trim();
    for (let i = 0; i < cleanStops.length; i++) {
      const from = i === 0 ? origin : cleanStops[i - 1].city.trim();
      const to = cleanStops[i].city.trim();
      legSpecs.push({
        legIndex: i,
        direction: i === 0 ? 'ida' : 'intercidades',
        label: i === 0 ? st.legStageOut(from, to) : st.legStage(i + 1, from, to),
        from,
        to,
        date: cursorDate,
      });
      cursorDate = addDays(cursorDate, Math.max(1, cleanStops[i].nights || 2));
    }

    const lastCity = cleanStops[cleanStops.length - 1].city.trim();
    legSpecs.push({
      legIndex: cleanStops.length,
      direction: 'volta',
      label: st.legStageReturn(cleanStops.length + 1, lastCity, origin),
      from: lastCity,
      to: origin,
      date: cursorDate,
    });

    const legResults = await Promise.all(
      legSpecs.map((spec) => searchOneMultiCityLeg({ query, ...spec }))
    );

    const legs = legResults.map((r) => r.group);
    const allOptions = legs.flatMap((l) => l.options);
    const sourceMap = new Map<string, SourceLink>();
    for (const r of legResults) {
      for (const s of r.sources) sourceMap.set(s.url, s);
    }
    const extraMap = new Map<string, SourceLink>();
    for (const l of legs) {
      for (const e of l.extraOperators) extraMap.set(e.title, e);
    }

    return localizeTransportBundle(
      {
        legs,
        options: allOptions,
        sources: Array.from(sourceMap.values()),
        distanceKm: null,
        sameCountryPT: false,
        extraOperators: Array.from(extraMap.values()).slice(0, 6),
      },
      lang
    );
  }

  // MODO IDA E VOLTA (consulta TODAS as operadoras disponíveis: FlixBus, FlixTrain, Ryanair, Google Voos/SerpApi e ordena por preço crescente)
  const [originGeo, destGeo] = await Promise.all([
    geocodeCity(query.origin, lang),
    geocodeCity(query.destination, lang),
  ]);

  const distanceKm =
    originGeo && destGeo
      ? Math.round(haversineKm(originGeo.lat, originGeo.lon, destGeo.lat, destGeo.lon))
      : null;
  const sameCountryPT = originGeo?.countryCode === 'PT' && destGeo?.countryCode === 'PT';
  const nights =
    query.dateMode === 'specific' && query.departureDate && query.returnDate
      ? Math.max(1, diffDays(query.departureDate, query.returnDate))
      : Math.max(1, query.flexibleNights || 4);

  const depDates =
    query.dateMode === 'specific'
      ? [query.departureDate]
      : candidateDatesForMonth(query.flexibleMonth).slice(0, 4);
  if (depDates.length === 0) depDates.push(addDays(todayStr(), 30));

  const isLongDistance = distanceKm != null && distanceKm >= 350;
  const isIntercontinental = distanceKm != null && distanceKm >= 3800;
  const skipGroundEurope = distanceKm != null && distanceKm >= 2600;
  const nearbyRadius = isLongDistance && !isIntercontinental ? 220 : 0;

  const [flixOrigin, flixDest, ryrOrigins, ryrDests, rjOrigin, rjDest] = await Promise.all([
    skipGroundEurope ? Promise.resolve(null) : resolveFlixCity(query.origin, originGeo, lang),
    skipGroundEurope ? Promise.resolve(null) : resolveFlixCity(query.destination, destGeo, lang),
    isIntercontinental ? Promise.resolve([]) : resolveRyanairAirports(query.origin, originGeo, nearbyRadius, lang),
    isIntercontinental ? Promise.resolve([]) : resolveRyanairAirports(query.destination, destGeo, nearbyRadius, lang),
    skipGroundEurope ? Promise.resolve(null) : resolveRegioJetCity(query.origin, originGeo),
    skipGroundEurope ? Promise.resolve(null) : resolveRegioJetCity(query.destination, destGeo),
  ]);

  const tasks: Promise<TransportOption[]>[] = [];
  const sources: SourceLink[] = [];
  const discoveredExtras: SourceLink[] = [];

  // 1. FlixBus & FlixTrain LIVE
  const hasFlixDirect = Boolean(flixOrigin && flixDest && flixOrigin.id !== flixDest.id);
  if (hasFlixDirect && flixOrigin && flixDest) {
    sources.push({
      title: `FlixBus (${flixOrigin.name} ↔ ${flixDest.name})`,
      url: buildFlixBookingUrl({
        fromCity: flixOrigin,
        toCity: flixDest,
        date: depDates[0],
        adults: query.adults,
        children: query.children,
        lang,
      }),
    });
    for (const dep of depDates) {
      const ret =
        query.dateMode === 'specific' && query.returnDate ? query.returnDate : addDays(dep, nights);
      tasks.push(
        fetchFlixLeg({
          legIndex: 0,
          direction: 'ida',
          fromCity: flixOrigin,
          toCity: flixDest,
          date: dep,
          adults: query.adults,
          children: query.children,
          lang,
        }),
        fetchFlixLeg({
          legIndex: 1,
          direction: 'volta',
          fromCity: flixDest,
          toCity: flixOrigin,
          date: ret,
          adults: query.adults,
          children: query.children,
          lang,
        })
      );
    }
  }

  // 1b. RegioJet LIVE (comboios e autocarros na Europa — gratuito)
  if (rjOrigin && rjDest && rjOrigin.id !== rjDest.id) {
    for (const dep of depDates.slice(0, 2)) {
      const ret =
        query.dateMode === 'specific' && query.returnDate ? query.returnDate : addDays(dep, nights);
      tasks.push(
        fetchRegioJetLeg({
          legIndex: 0,
          direction: 'ida',
          fromCity: rjOrigin,
          toCity: rjDest,
          date: dep,
          adults: query.adults,
          children: query.children,
        }).then((res) => {
          if (res.source) sources.push(res.source);
          return res.options;
        }),
        fetchRegioJetLeg({
          legIndex: 1,
          direction: 'volta',
          fromCity: rjDest,
          toCity: rjOrigin,
          date: ret,
          adults: query.adults,
          children: query.children,
        }).then((res) => res.options)
      );
    }
  }

  // 1c. Google Maps Transit LIVE via SerpApi (CP, Rede Expressos, Gipsyy, ALSA, Renfe, Iryo, SNCF, Eurostar, Trenitalia, Italo, DB, etc.)
  // Só corre quando origem E destino existem no geocoder (evita gastar créditos em destinos inválidos) e até 950 km, com cache persistente de 7 dias na D1!
  const canTryTransit =
    serpApiConfigured() &&
    Boolean(originGeo && destGeo) &&
    !isIntercontinental &&
    (sameCountryPT || (distanceKm != null && distanceKm <= 950)) &&
    !/funchal|ponta delgada|madeira|acores|açores|terceira|tenerife|maiorka|maiorca|ibiza|reiquiavique|reykjavik|malta|chipre/i.test(
      `${query.origin} ${query.destination}`
    );

  if (canTryTransit) {
    const origAddr = originGeo ? `${originGeo.name}, ${originGeo.country}` : query.origin.trim();
    const destAddr = destGeo ? `${destGeo.name}, ${destGeo.country}` : query.destination.trim();
    const transitDep = depDates[0];
    const transitRet =
      query.dateMode === 'specific' && query.returnDate ? query.returnDate : addDays(transitDep, nights);

    tasks.push(
      fetchSerpApiTransit({
        legIndex: 0,
        direction: 'ida',
        origin: origAddr,
        destination: destAddr,
        date: transitDep,
        adults: query.adults,
        children: query.children,
        distanceKm,
        skipFlixBus: hasFlixDirect,
      }).then((res: SerpTransitResult) => {
        if (res.source) sources.push(res.source);
        discoveredExtras.push(...res.discoveredOperators);
        return res.options;
      }),
      fetchSerpApiTransit({
        legIndex: 1,
        direction: 'volta',
        origin: destAddr,
        destination: origAddr,
        date: transitRet,
        adults: query.adults,
        children: query.children,
        distanceKm,
        skipFlixBus: hasFlixDirect,
      }).then((res: SerpTransitResult) => {
        discoveredExtras.push(...res.discoveredOperators);
        return res.options;
      })
    );
  }

  // 2. Ryanair LIVE
  const airportPairs: Array<{ o: MatchedAirport; d: MatchedAirport }> = [];
  for (const o of ryrOrigins) {
    for (const d of ryrDests) {
      if (o.airport.code !== d.airport.code) airportPairs.push({ o, d });
    }
  }

  if (airportPairs.length > 0) {
    const firstDep = depDates[0];
    const lastDep = depDates[depDates.length - 1];
    const firstRet =
      query.dateMode === 'specific' && query.returnDate ? query.returnDate : addDays(firstDep, nights);
    const lastRet =
      query.dateMode === 'specific' && query.returnDate ? query.returnDate : addDays(lastDep, nights);

    sources.push({
      title: `Ryanair (${ryrOrigins.map((a) => a.airport.code).join('/')} ↔ ${ryrDests.map((a) => a.airport.code).join('/')})`,
      url: buildRyanairBookingUrl({
        originIata: airportPairs[0].o.airport.code,
        destIata: airportPairs[0].d.airport.code,
        date: firstDep,
        adults: query.adults,
        children: query.children,
      }),
    });

    for (const { o, d } of airportPairs.slice(0, 8)) {
      const outNote = d.isNearbyHub
        ? `Aeroporto próximo a ${d.distanceKm} km de ${destGeo?.name || query.destination.trim()} (necessário transfer/autocarro local).`
        : o.isNearbyHub
          ? `Aeroporto de partida a ${o.distanceKm} km de ${originGeo?.name || query.origin.trim()}.`
          : undefined;
      const inNote = d.isNearbyHub
        ? `Partida do aeroporto próximo a ${d.distanceKm} km de ${destGeo?.name || query.destination.trim()} (necessário transfer/autocarro local).`
        : o.isNearbyHub
          ? `Aeroporto de chegada a ${o.distanceKm} km de ${originGeo?.name || query.origin.trim()}.`
          : undefined;

      tasks.push(
        fetchRyanairLeg({
          legIndex: 0,
          direction: 'ida',
          originIata: o.airport.code,
          destIata: d.airport.code,
          dateFrom: firstDep,
          dateTo: lastDep,
          adults: query.adults,
          children: query.children,
          maxResults: query.dateMode === 'flexible' ? 16 : 6,
          nearbyHubNote: outNote,
          lang,
        }),
        fetchRyanairLeg({
          legIndex: 1,
          direction: 'volta',
          originIata: d.airport.code,
          destIata: o.airport.code,
          dateFrom: firstRet,
          dateTo: lastRet,
          adults: query.adults,
          children: query.children,
          maxResults: query.dateMode === 'flexible' ? 16 : 6,
          nearbyHubNote: inNote,
          lang,
        })
      );
    }

    // Combinações Ryanair 1 escala (ida + volta, e até 2 pares de datas em modo flexível) quando não existe rota direta Ryanair
    if (!isIntercontinental && (distanceKm == null || distanceKm >= 300)) {
      const p0 = airportPairs[0];
      const [origRoutes, destRoutes] = await Promise.all([
        getRyanairRoutes(p0.o.airport.code),
        getRyanairRoutes(p0.d.airport.code),
      ]);
      const noDirectOut = !origRoutes.has(p0.d.airport.code.toUpperCase());
      const noDirectIn = !destRoutes.has(p0.o.airport.code.toUpperCase());
      const connDates = query.dateMode === 'flexible' ? depDates.slice(0, 2) : [firstDep];

      if (noDirectOut || noDirectIn) {
        sources.push({
          title: `Ryanair 1 escala (${p0.o.airport.code} ↔ hub ↔ ${p0.d.airport.code})`,
          url: buildRyanairBookingUrl({
            originIata: p0.o.airport.code,
            destIata: p0.d.airport.code,
            date: firstDep,
            adults: query.adults,
            children: query.children,
            lang,
          }),
        });
      }

      for (const dOut of connDates) {
        const dIn =
          query.dateMode === 'specific' && query.returnDate ? query.returnDate : addDays(dOut, nights);
        if (noDirectOut) {
          tasks.push(
            fetchRyanairConnectingLeg({
              legIndex: 0,
              direction: 'ida',
              originIata: p0.o.airport.code,
              destIata: p0.d.airport.code,
              date: dOut,
              adults: query.adults,
              children: query.children,
              lang,
            })
          );
        }
        if (noDirectIn) {
          tasks.push(
            fetchRyanairConnectingLeg({
              legIndex: 1,
              direction: 'volta',
              originIata: p0.d.airport.code,
              destIata: p0.o.airport.code,
              date: dIn,
              adults: query.adults,
              children: query.children,
              lang,
            })
          );
        }
      }
    }
  }

  // 3. Travelpayouts Flight API (gratuita, 200 pedidos/hora — todas as companhias aéreas) + Google Voos via SerpApi (cache D1 6h)
  const maxIataDist = isLongDistance ? 220 : 45;
  const [globalOriginIata, globalDestIata] = await Promise.all([
    airportPairs[0]?.o.airport.code
      ? Promise.resolve(airportPairs[0].o.airport.code)
      : resolveGlobalIata(query.origin, originGeo, maxIataDist),
    airportPairs[0]?.d.airport.code
      ? Promise.resolve(airportPairs[0].d.airport.code)
      : resolveGlobalIata(query.destination, destGeo, maxIataDist),
  ]);

  const firstRet =
    query.dateMode === 'specific' && query.returnDate ? query.returnDate : addDays(depDates[0], nights);

  if (travelpayoutsConfigured() && globalOriginIata && globalDestIata && globalOriginIata !== globalDestIata) {
    const tpDepParam = query.dateMode === 'flexible' ? depDates[0].slice(0, 7) : depDates[0];
    const tpRetParam = query.dateMode === 'flexible' ? firstRet.slice(0, 7) : firstRet;
    tasks.push(
      fetchTravelpayoutsRoundTripFlights({
        query,
        originIata: globalOriginIata,
        destIata: globalDestIata,
        departureAt: tpDepParam,
        returnAt: tpRetParam,
        isIntercontinental,
      })
    );
  }

  let flatResults = (await Promise.all(tasks)).flat();

  // Google Voos via SerpApi (com cache persistente 6h na Cloudflare D1):
  // Corre automaticamente sempre que Travelpayouts + Ryanair ainda não cobriram bem ida e volta
  // (em intercontinental se < 2 pares; na Europa se faltar voo na ida/volta ou sem companhia além da Ryanair acima de 75€/pax).
  if (serpApiConfigured() && globalOriginIata && globalDestIata && globalOriginIata !== globalDestIata) {
    const paxCountCheck = Math.max(1, query.adults + query.children);
    const outFlightsInit = flatResults.filter((o) => o.direction === 'ida' && o.mode === 'aviao');
    const inFlightsInit = flatResults.filter((o) => o.direction === 'volta' && o.mode === 'aviao');
    const nonRyrOut = outFlightsInit.filter((o) => !o.id.startsWith('ryr-'));
    const nonRyrIn = inFlightsInit.filter((o) => !o.id.startsWith('ryr-'));
    const minOutInit =
      outFlightsInit.length > 0
        ? Math.min(...outFlightsInit.map((o) => o.pricePerPerson ?? o.priceTotal / paxCountCheck))
        : Infinity;
    const minInInit =
      inFlightsInit.length > 0
        ? Math.min(...inFlightsInit.map((o) => o.pricePerPerson ?? o.priceTotal / paxCountCheck))
        : Infinity;

    const needsSerpRt = isIntercontinental
      ? outFlightsInit.length < 2 || inFlightsInit.length < 2
      : outFlightsInit.length < 2 ||
        inFlightsInit.length < 2 ||
        (nonRyrOut.length === 0 && minOutInit > 75) ||
        (nonRyrIn.length === 0 && minInInit > 75);

    if (needsSerpRt) {
      sources.push({
        title: `Google Voos (${globalOriginIata} ↔ ${globalDestIata} · todas as companhias)`,
        url: `https://www.google.com/travel/flights?q=${encodeURIComponent(
          `Flights from ${globalOriginIata} to ${globalDestIata} on ${depDates[0]} through ${firstRet}`
        )}&curr=EUR&hl=${googleHl(lang)}`,
      });
      const serpRt = await fetchSerpApiRoundTripFlights(
        query,
        depDates[0],
        firstRet,
        globalOriginIata,
        globalDestIata
      );
      flatResults = [...flatResults, ...serpRt];
    }
  }

  // Fase 2 (Ida e Volta independentes): garante junção Ryanair 1-escala quando não há voo direto no dia exato OU o direto está caro (>70€/pax),
  // testa 2.º aeroporto alternativo quando existe, e combina também Ryanair + outras low-cost (Vueling, easyJet, Wizz Air, Transavia)!
  if (!isIntercontinental && (distanceKm == null || distanceKm >= 300)) {
    const paxCount = Math.max(1, query.adults + query.children);
    const perPax = (o: TransportOption) => o.pricePerPerson ?? o.priceTotal / paxCount;
    const extraTasks: Promise<TransportOption[]>[] = [];

    if (airportPairs.length > 0) {
      const p0 = airportPairs[0];
      const outRyrConn = flatResults.filter((o) => o.direction === 'ida' && o.id.startsWith('ryr-conn-'));
      const inRyrConn = flatResults.filter((o) => o.direction === 'volta' && o.id.startsWith('ryr-conn-'));

      const outRyrDirectExact = flatResults.filter(
        (o) => o.direction === 'ida' && o.id.startsWith('ryr-') && !o.id.startsWith('ryr-conn-') && o.date === depDates[0]
      );
      const inRyrDirectExact = flatResults.filter(
        (o) => o.direction === 'volta' && o.id.startsWith('ryr-') && !o.id.startsWith('ryr-conn-') && o.date === firstRet
      );
      const cheapestOutDirect =
        outRyrDirectExact.length > 0 ? Math.min(...outRyrDirectExact.map(perPax)) : Infinity;
      const cheapestInDirect =
        inRyrDirectExact.length > 0 ? Math.min(...inRyrDirectExact.map(perPax)) : Infinity;

      const connDates = query.dateMode === 'flexible' ? depDates.slice(0, 2) : [depDates[0]];

      if (outRyrConn.length === 0 && (outRyrDirectExact.length === 0 || cheapestOutDirect > 70)) {
        for (const dOut of connDates) {
          extraTasks.push(
            fetchRyanairConnectingLeg({
              legIndex: 0,
              direction: 'ida',
              originIata: p0.o.airport.code,
              destIata: p0.d.airport.code,
              date: dOut,
              adults: query.adults,
              children: query.children,
              lang,
            })
          );
        }
      }
      if (inRyrConn.length === 0 && (inRyrDirectExact.length === 0 || cheapestInDirect > 70)) {
        for (const dOut of connDates) {
          const dIn =
            query.dateMode === 'specific' && query.returnDate ? query.returnDate : addDays(dOut, nights);
          extraTasks.push(
            fetchRyanairConnectingLeg({
              legIndex: 1,
              direction: 'volta',
              originIata: p0.d.airport.code,
              destIata: p0.o.airport.code,
              date: dIn,
              adults: query.adults,
              children: query.children,
              lang,
            })
          );
        }
      }

      // Se existir 2.º par de aeroportos (ex. FCO/CIA, MXP/BGY, STN/LTN, LIS/OPO) e o 1.º par não deu ligações, tenta também!
      if (airportPairs.length > 1) {
        const p1 = airportPairs[1];
        if (outRyrConn.length === 0 && outRyrDirectExact.length === 0) {
          extraTasks.push(
            fetchRyanairConnectingLeg({
              legIndex: 0,
              direction: 'ida',
              originIata: p1.o.airport.code,
              destIata: p1.d.airport.code,
              date: depDates[0],
              adults: query.adults,
              children: query.children,
              lang,
            })
          );
        }
        if (inRyrConn.length === 0 && inRyrDirectExact.length === 0) {
          extraTasks.push(
            fetchRyanairConnectingLeg({
              legIndex: 1,
              direction: 'volta',
              originIata: p1.d.airport.code,
              destIata: p1.o.airport.code,
              date: firstRet,
              adults: query.adults,
              children: query.children,
              lang,
            })
          );
        }
      }
    }

    if (extraTasks.length > 0) {
      flatResults = [...flatResults, ...(await Promise.all(extraTasks)).flat()];
    }

    // Fase 3: Junção multi-companhia low-cost (Ryanair + Vueling/easyJet/Wizz Air/Transavia/Aegean) na ida e/ou volta
    // sempre que não houver voo barato (<95€/pax) nessa direção!
    if (globalOriginIata && globalDestIata) {
      const crossTasks: Promise<TransportOption[]>[] = [];
      const outFlights = flatResults.filter((o) => o.direction === 'ida' && o.mode === 'aviao');
      const inFlights = flatResults.filter((o) => o.direction === 'volta' && o.mode === 'aviao');
      const minOutPerPax = outFlights.length > 0 ? Math.min(...outFlights.map(perPax)) : Infinity;
      const minInPerPax = inFlights.length > 0 ? Math.min(...inFlights.map(perPax)) : Infinity;

      if (minOutPerPax > 95 || outFlights.length < 2) {
        const usedOutHubs = new Set(
          flatResults
            .filter((o) => o.direction === 'ida' && o.id.startsWith('ryr-conn-') && perPax(o) <= 80)
            .map((o) => o.segments?.[0]?.to.match(/\(([A-Z]{3})\)/)?.[1])
            .filter((x): x is string => Boolean(x))
        );
        crossTasks.push(
          fetchCrossLowCostConnectingLeg({
            query,
            legIndex: 0,
            direction: 'ida',
            originIata: globalOriginIata,
            destIata: globalDestIata,
            destCityName: query.destination.trim(),
            date: depDates[0],
            excludeHubs: usedOutHubs,
          })
        );
      }

      if (minInPerPax > 95 || inFlights.length < 2) {
        const usedInHubs = new Set(
          flatResults
            .filter((o) => o.direction === 'volta' && o.id.startsWith('ryr-conn-') && perPax(o) <= 80)
            .map((o) => o.segments?.[0]?.to.match(/\(([A-Z]{3})\)/)?.[1])
            .filter((x): x is string => Boolean(x))
        );
        crossTasks.push(
          fetchCrossLowCostConnectingLeg({
            query,
            legIndex: 1,
            direction: 'volta',
            originIata: globalDestIata,
            destIata: globalOriginIata,
            destCityName: query.origin.trim(),
            date: firstRet,
            excludeHubs: usedInHubs,
          })
        );
      }

      if (crossTasks.length > 0) {
        flatResults = [...flatResults, ...(await Promise.all(crossTasks)).flat()];
      }
    }
  }

  const results = dedupeAndSortAscending(flatResults);
  const baseExtras = buildExtraLinksForRoute({
    from: query.origin.trim(),
    to: query.destination.trim(),
    date: depDates[0],
    returnDate: firstRet,
    fromIata: globalOriginIata,
    toIata: globalDestIata,
    sameCountryPT,
    isIntercontinental,
    adults: query.adults,
    children: query.children,
    lang,
  });
  const extraMap = new Map<string, SourceLink>();
  for (const e of [...discoveredExtras, ...baseExtras]) extraMap.set(e.title.toLowerCase(), e);
  const extraOperators = Array.from(extraMap.values()).slice(0, 6);

  const idaOpts = results.filter((o) => o.direction === 'ida');
  const voltaOpts = results.filter((o) => o.direction === 'volta');

  const legs: TransportLegGroup[] = [
    {
      legIndex: 0,
      direction: 'ida',
      label: st.legOut(query.origin.trim(), query.destination.trim()),
      from: query.origin.trim(),
      to: query.destination.trim(),
      targetDate: depDates[0],
      options: idaOpts,
      extraOperators,
    },
    {
      legIndex: 1,
      direction: 'volta',
      label: st.legIn(query.destination.trim(), query.origin.trim()),
      from: query.destination.trim(),
      to: query.origin.trim(),
      targetDate: firstRet,
      options: voltaOpts,
      extraOperators,
    },
  ];

  return localizeTransportBundle(
    {
      legs,
      options: results,
      sources,
      distanceKm,
      sameCountryPT,
      extraOperators,
    },
    lang
  );
}
