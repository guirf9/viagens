import type {
  SourceLink,
  TransportLegGroup,
  TransportOption,
  TripQuery,
} from '../src/types/trip.js';
import { addDays, candidateDatesForMonth, diffDays, todayStr } from '../src/utils/dates.js';
import { geocodeCity, haversineKm, normalizeText, type GeoPlace } from './geo.js';
import { resolveGlobalIata } from './links.js';
import {
  fetchSerpApiOneWayFlights,
  fetchSerpApiRoundTripFlights,
  fetchSerpApiTransit,
  serpApiConfigured,
  type SerpTransitResult,
} from './serpapi.js';
import { fetchRegioJetLeg, resolveRegioJetCity } from './regiojet.js';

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

let ryanairAirportsCache: RyanairAirport[] | null = null;

async function getRyanairAirports(): Promise<RyanairAirport[]> {
  if (ryanairAirportsCache) return ryanairAirportsCache;
  try {
    const res = await fetch('https://www.ryanair.com/api/views/locate/5/airports/pt/active', {
      headers: UA,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as RyanairAirport[];
    if (Array.isArray(data) && data.length > 0) {
      ryanairAirportsCache = data;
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
  allowNearbyHubRadiusKm = 0
): Promise<MatchedAirport[]> {
  const airports = await getRyanairAirports();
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

async function resolveFlixCity(cityName: string, geo: GeoPlace | null): Promise<FlixCity | null> {
  try {
    const cleanCity = cityName.replace(/[~!@#$%^&*+=<>?]/g, '').trim();
    const cc = geo?.countryCode ? `&country=${geo.countryCode.toLowerCase()}` : '';
    const url = `https://global.api.flixbus.com/search/autocomplete/cities?q=${encodeURIComponent(cleanCity)}&lang=pt${cc}`;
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
}): string {
  const [y, m, d] = args.date.split('-');
  const params = new URLSearchParams({
    departureCity: args.fromCity.id,
    arrivalCity: args.toCity.id,
    route: `${args.fromCity.name}-${args.toCity.name}`,
    rideDate: `${d}.${m}.${y}`,
    adult: String(Math.max(1, args.adults)),
    _locale: 'pt',
  });
  if (args.children > 0) params.set('children', String(args.children));
  return `https://shop.flixbus.pt/search?${params.toString()}`;
}

function buildRyanairBookingUrl(args: {
  originIata: string;
  destIata: string;
  date: string;
  adults: number;
  children: number;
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
  return `https://www.ryanair.com/pt/pt/trip/flights/select?${params.toString()}`;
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
}): Promise<TransportOption[]> {
  const [y, m, d] = args.date.split('-');
  const paxCount = Math.max(1, args.adults + args.children);
  const productsObj: Record<string, number> = { adult: Math.max(1, args.adults) };
  if (args.children > 0) productsObj.children = args.children;

  const url =
    `https://global.api.flixbus.com/search/service/v4/search` +
    `?from_city_id=${encodeURIComponent(args.fromCity.id)}` +
    `&to_city_id=${encodeURIComponent(args.toCity.id)}` +
    `&departure_date=${d}.${m}.${y}` +
    `&products=${encodeURIComponent(JSON.stringify(productsObj))}` +
    `&currency=EUR&locale=pt&search_by=cities&include_after_midnight_rides=1`;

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
        stopsLabel: r.transfer_type || 'Direto',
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
}): Promise<TransportOption[]> {
  const fetchRange = async (fromD: string, toD: string) => {
    const url =
      `https://www.ryanair.com/api/farfnd/v4/oneWayFares` +
      `?departureAirportIataCode=${args.originIata}` +
      `&arrivalAirportIataCode=${args.destIata}` +
      `&outboundDepartureDateFrom=${fromD}` +
      `&outboundDepartureDateTo=${toD}` +
      `&currency=EUR&market=pt-pt`;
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
        }),
        compareUrl: `https://www.google.com/travel/flights?q=${encodeURIComponent(
          `Flights from ${args.originIata} to ${args.destIata} on ${dep.date} one way`
        )}&curr=EUR&hl=pt-PT`,
      };
    });
  } catch {
    return [];
  }
}

function dedupeAndSortAscending(items: TransportOption[]): TransportOption[] {
  const sorted = [...items].sort((a, b) => a.priceTotal - b.priceTotal);
  const seen = new Set<string>();
  const out: TransportOption[] = [];
  for (const item of sorted) {
    const k = `${item.legIndex}|${item.direction}|${item.mode}|${item.provider}|${item.date}|${item.departTime}`;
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
}): SourceLink[] {
  const links: SourceLink[] = [];
  if (args.sameCountryPT) {
    links.push(
      { title: 'Rede Expressos', url: 'https://rede-expressos.pt/pt' },
      { title: 'CP — Comboios de Portugal', url: 'https://www.cp.pt/passageiros/pt/comprar-bilhetes' },
      { title: 'Omio (autocarro + comboio)', url: 'https://www.omio.pt/' }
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
        )}&curr=EUR&hl=pt-PT`,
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

  links.push({ title: 'Omio (comboio, autocarro e avião)', url: 'https://www.omio.pt/' });
  if (args.fromIata && args.toIata) {
    links.push({
      title: `Google Voos (${args.fromIata} → ${args.toIata})`,
      url: `https://www.google.com/travel/flights?q=${encodeURIComponent(
        `Flights from ${args.fromIata} to ${args.toIata} on ${args.date}`
      )}&curr=EUR&hl=pt-PT`,
    });
  }
  return links;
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
  const [fromGeo, toGeo] = await Promise.all([geocodeCity(from), geocodeCity(to)]);
  const distanceKm =
    fromGeo && toGeo ? Math.round(haversineKm(fromGeo.lat, fromGeo.lon, toGeo.lat, toGeo.lon)) : null;
  const sameCountryPT = fromGeo?.countryCode === 'PT' && toGeo?.countryCode === 'PT';
  const isLongDistance = distanceKm != null && distanceKm >= 350;
  const isIntercontinental = distanceKm != null && distanceKm >= 2500;
  const nearbyRadius = isLongDistance && !isIntercontinental ? 220 : 0;

  const [flixFrom, flixTo, ryrFroms, ryrTos, rjFrom, rjTo] = await Promise.all([
    isIntercontinental ? Promise.resolve(null) : resolveFlixCity(from, fromGeo),
    isIntercontinental ? Promise.resolve(null) : resolveFlixCity(to, toGeo),
    isIntercontinental ? Promise.resolve([]) : resolveRyanairAirports(from, fromGeo, nearbyRadius),
    isIntercontinental ? Promise.resolve([]) : resolveRyanairAirports(to, toGeo, nearbyRadius),
    isIntercontinental ? Promise.resolve(null) : resolveRegioJetCity(from, fromGeo),
    isIntercontinental ? Promise.resolve(null) : resolveRegioJetCity(to, toGeo),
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
  const canTryTransit =
    serpApiConfigured() &&
    !isIntercontinental &&
    (distanceKm == null || distanceKm <= 1600) &&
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
      })
    );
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

  if (serpApiConfigured() && fromIata && toIata && fromIata !== toIata) {
    sources.push({
      title: `Google Voos (${fromIata} → ${toIata})`,
      url: `https://www.google.com/travel/flights?q=${encodeURIComponent(
        `Flights from ${fromIata} to ${toIata} on ${date} one way`
      )}&curr=EUR&hl=pt-PT`,
    });
    tasks.push(
      fetchSerpApiOneWayFlights({
        query,
        legIndex,
        direction,
        fromCity: from,
        toCity: to,
        date,
        originIataOverride: fromIata,
        destIataOverride: toIata,
      })
    );
  }

  const options = dedupeAndSortAscending((await Promise.all(tasks)).flat());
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
  // MODO APENAS IDA (1 única etapa: Origem -> Destino com todas as operadoras ordenadas por preço crescente)
  if (query.tripType === 'oneway') {
    const depDate =
      query.dateMode === 'specific' && query.departureDate
        ? query.departureDate
        : candidateDatesForMonth(query.flexibleMonth)[0] || addDays(todayStr(), 30);

    const origin = query.origin.trim();
    const destination = query.destination.trim();
    const [originGeo, destGeo] = await Promise.all([geocodeCity(origin), geocodeCity(destination)]);
    const distanceKm =
      originGeo && destGeo
        ? Math.round(haversineKm(originGeo.lat, originGeo.lon, destGeo.lat, destGeo.lon))
        : null;
    const sameCountryPT = originGeo?.countryCode === 'PT' && destGeo?.countryCode === 'PT';

    const legRes = await searchOneMultiCityLeg({
      query,
      legIndex: 0,
      direction: 'ida',
      label: `Ida: ${origin} → ${destination}`,
      from: origin,
      to: destination,
      date: depDate,
    });

    return {
      legs: [legRes.group],
      options: legRes.group.options,
      sources: legRes.sources,
      distanceKm,
      sameCountryPT,
      extraOperators: legRes.group.extraOperators,
    };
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
        label: i === 0 ? `Etapa 1 (Ida): ${from} → ${to}` : `Etapa ${i + 1}: ${from} → ${to}`,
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
      label: `Etapa ${cleanStops.length + 1} (Regresso): ${lastCity} → ${origin}`,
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

    return {
      legs,
      options: allOptions,
      sources: Array.from(sourceMap.values()),
      distanceKm: null,
      sameCountryPT: false,
      extraOperators: Array.from(extraMap.values()).slice(0, 6),
    };
  }

  // MODO IDA E VOLTA (consulta TODAS as operadoras disponíveis: FlixBus, FlixTrain, Ryanair, Google Voos/SerpApi e ordena por preço crescente)
  const [originGeo, destGeo] = await Promise.all([
    geocodeCity(query.origin),
    geocodeCity(query.destination),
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
  const isIntercontinental = distanceKm != null && distanceKm >= 2500;
  const nearbyRadius = isLongDistance && !isIntercontinental ? 220 : 0;

  const [flixOrigin, flixDest, ryrOrigins, ryrDests, rjOrigin, rjDest] = await Promise.all([
    isIntercontinental ? Promise.resolve(null) : resolveFlixCity(query.origin, originGeo),
    isIntercontinental ? Promise.resolve(null) : resolveFlixCity(query.destination, destGeo),
    isIntercontinental ? Promise.resolve([]) : resolveRyanairAirports(query.origin, originGeo, nearbyRadius),
    isIntercontinental ? Promise.resolve([]) : resolveRyanairAirports(query.destination, destGeo, nearbyRadius),
    isIntercontinental ? Promise.resolve(null) : resolveRegioJetCity(query.origin, originGeo),
    isIntercontinental ? Promise.resolve(null) : resolveRegioJetCity(query.destination, destGeo),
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
        }),
        fetchFlixLeg({
          legIndex: 1,
          direction: 'volta',
          fromCity: flixDest,
          toCity: flixOrigin,
          date: ret,
          adults: query.adults,
          children: query.children,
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
  const canTryTransit =
    serpApiConfigured() &&
    !isIntercontinental &&
    (distanceKm == null || distanceKm <= 1600) &&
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
        })
      );
    }
  }

  // 3. Google Voos LIVE via SerpApi (TODAS as companhias aéreas: TAP, EasyJet, Iberia, Air France, Lufthansa, Emirates, etc.)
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

  if (serpApiConfigured() && globalOriginIata && globalDestIata && globalOriginIata !== globalDestIata) {
    sources.push({
      title: `Google Voos (${globalOriginIata} ↔ ${globalDestIata} · todas as companhias)`,
      url: `https://www.google.com/travel/flights?q=${encodeURIComponent(
        `Flights from ${globalOriginIata} to ${globalDestIata} on ${depDates[0]} through ${firstRet}`
      )}&curr=EUR&hl=pt-PT`,
    });
    tasks.push(
      fetchSerpApiRoundTripFlights(query, depDates[0], firstRet, globalOriginIata, globalDestIata)
    );
  }

  const results = dedupeAndSortAscending((await Promise.all(tasks)).flat());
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
      label: `Ida: ${query.origin.trim()} → ${query.destination.trim()}`,
      from: query.origin.trim(),
      to: query.destination.trim(),
      targetDate: depDates[0],
      options: idaOpts,
      extraOperators,
    },
    {
      legIndex: 1,
      direction: 'volta',
      label: `Volta: ${query.destination.trim()} → ${query.origin.trim()}`,
      from: query.destination.trim(),
      to: query.origin.trim(),
      targetDate: firstRet,
      options: voltaOpts,
      extraOperators,
    },
  ];

  return {
    legs,
    options: results,
    sources,
    distanceKm,
    sameCountryPT,
    extraOperators,
  };
}
