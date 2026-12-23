import type {
  SourceLink,
  TransportLegGroup,
  TransportOption,
  TransportSegment,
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

/* ------------------------------------------------------------------ */
/* RYANAIR 1 ESCALA (SELF-TRANSFER: SOMA DE 2 VOOS REAIS RYANAIR)     */
/* Ex.: Lisboa -> Malta + Malta -> Zagreb, Lisboa -> Bergamo -> Zagreb*/
/* ------------------------------------------------------------------ */

const ryanairRoutesCache = new Map<string, Set<string>>();

const NON_SCHENGEN_HUBS = new Set([
  'STN', 'LTN', 'MAN', 'BHX', 'BRS', 'EDI', 'EMA', 'LBA', 'LPL', 'NCL', 'GLA', 'PIK', 'BOH', 'EXT',
  'DUB', 'ORK', 'SNN', 'BFS', 'NOC', 'KIR', 'SOF', 'OTP', 'TIA', 'TGD', 'SKP', 'BEG', 'SJJ', 'RAK',
  'AGA', 'FEZ', 'TNG', 'CMN', 'PFO', 'LCA',
]);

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
}): Promise<TransportOption[]> {
  try {
    const [origRoutes, destRoutes] = await Promise.all([
      getRyanairRoutes(args.originIata),
      getRyanairRoutes(args.destIata),
    ]);
    const commonHubs = new Set(Array.from(origRoutes).filter((c) => destRoutes.has(c) && c !== args.originIata && c !== args.destIata));
    if (commonHubs.size === 0) return [];

    // 1 única chamada para obter TODOS os voos reais da Ryanair a partir de originIata na data escolhida
    const leg1Url =
      `https://www.ryanair.com/api/farfnd/v4/oneWayFares` +
      `?departureAirportIataCode=${args.originIata}` +
      `&outboundDepartureDateFrom=${args.date}` +
      `&outboundDepartureDateTo=${args.date}` +
      `&currency=EUR&market=pt-pt&limit=200`;

    const leg1Res = await fetch(leg1Url, { headers: UA, signal: AbortSignal.timeout(8000) });
    if (!leg1Res.ok) return [];
    const leg1Data = (await leg1Res.json()) as { fares?: RyanairFare[] };

    const leg1Candidates = (leg1Data.fares || [])
      .map((f) => f.outbound)
      .filter(
        (o): o is NonNullable<RyanairFare['outbound']> =>
          Boolean(
            o?.arrivalAirport?.iataCode &&
              commonHubs.has(o.arrivalAirport.iataCode.toUpperCase()) &&
              o.departureDate &&
              o.arrivalDate &&
              o.price?.value &&
              o.price.value > 0
          )
      )
      .sort((a, b) => (a.price?.value || 9999) - (b.price?.value || 9999))
      .slice(0, 8);

    if (leg1Candidates.length === 0) return [];

    const paxCount = Math.max(1, args.adults + args.children);
    const nextDate = addDays(args.date, 1);

    const fetchHubToDest = async (hubCode: string, targetDate: string) => {
      const u =
        `https://www.ryanair.com/api/farfnd/v4/oneWayFares` +
        `?departureAirportIataCode=${hubCode}` +
        `&arrivalAirportIataCode=${args.destIata}` +
        `&outboundDepartureDateFrom=${targetDate}` +
        `&outboundDepartureDateTo=${targetDate}` +
        `&currency=EUR&market=pt-pt`;
      const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(7000) });
      if (!r.ok) return [];
      const d = (await r.json()) as { fares?: RyanairFare[] };
      return (d.fares || [])
        .map((f) => f.outbound)
        .filter(
          (o): o is NonNullable<RyanairFare['outbound']> =>
            Boolean(o?.departureDate && o?.arrivalDate && o?.price?.value && o.price.value > 0)
        );
    };

    const combos: Array<{ opt: TransportOption; sameDay: boolean }> = [];

    await Promise.all(
      leg1Candidates.map(async (f1) => {
        const hubCode = f1.arrivalAirport!.iataCode!.toUpperCase();
        const hubName = f1.arrivalAirport!.name || hubCode;
        const arr1 = parseIsoLocal(f1.arrivalDate!);
        const arr1Hour = Number(arr1.time.slice(0, 2));
        const minLayover = NON_SCHENGEN_HUBS.has(hubCode) ? 150 : 115;

        // Se chega antes das 18h tenta ligação no mesmo dia; se chega tarde (ou sem ligação no mesmo dia), tenta na manhã seguinte
        const datesToTry: string[] = [];
        if (arr1Hour < 18) datesToTry.push(arr1.date);
        if (arr1Hour >= 13) datesToTry.push(nextDate);

        let f2List: NonNullable<RyanairFare['outbound']>[] = [];
        for (const dTry of datesToTry) {
          const found = await fetchHubToDest(hubCode, dTry);
          f2List.push(...found);
          if (dTry === arr1.date && found.length > 0) {
            // Verifica se já há ligação válida no mesmo dia antes de gastar outra chamada
            const validSameDay = found.some((f2) => {
              const lay = Math.round(
                (new Date(f2.departureDate!).getTime() - new Date(f1.arrivalDate!).getTime()) / 60000
              );
              return lay >= minLayover && lay <= 15 * 60;
            });
            if (validSameDay) break;
          }
        }

        for (const f2 of f2List) {
          const arr1Ms = new Date(f1.arrivalDate!).getTime();
          const dep2Ms = new Date(f2.departureDate!).getTime();
          // Ambas as datas estão no fuso horário local do MESMO hub -> diferença de escala é exata!
          const layoverMin = Math.round((dep2Ms - arr1Ms) / 60000);
          if (layoverMin < minLayover || layoverMin > 15 * 60) continue;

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
            originIata: args.originIata,
            destIata: hubCode,
            date: dep1.date,
            adults: args.adults,
            children: args.children,
          });
          const url2 = buildRyanairBookingUrl({
            originIata: hubCode,
            destIata: args.destIata,
            date: dep2.date,
            adults: args.adults,
            children: args.children,
          });

          const seg1: TransportSegment = {
            provider: 'Ryanair',
            flightNumber: f1.flightNumber || undefined,
            from: `${f1.departureAirport?.name || args.originIata} (${args.originIata})`,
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
            to: `${f2.arrivalAirport?.name || args.destIata} (${args.destIata})`,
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
                `Flights from ${args.originIata} to ${args.destIata} on ${dep1.date} one way`
              )}&curr=EUR&hl=pt-PT`,
              segments: [seg1, seg2],
            },
          });
        }
      })
    );

    // Ordena por preço crescente (com pequeno desempate a favor de ligações no mesmo dia) e mantém até 6 hubs distintos
    combos.sort((a, b) => {
      if (Math.abs(a.opt.priceTotal - b.opt.priceTotal) <= 3 && a.sameDay !== b.sameDay) {
        return a.sameDay ? -1 : 1;
      }
      return a.opt.priceTotal - b.opt.priceTotal;
    });

    const seenHub = new Set<string>();
    const best: TransportOption[] = [];
    for (const c of combos) {
      const hubKey = c.opt.segments?.[0]?.to || c.opt.id;
      if (seenHub.has(hubKey)) continue;
      seenHub.add(hubKey);
      best.push(c.opt);
      if (best.length >= 6) break;
    }
    return best;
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
  const isIntercontinental = distanceKm != null && distanceKm >= 3800;
  const skipGroundEurope = distanceKm != null && distanceKm >= 2600;
  const nearbyRadius = isLongDistance && !isIntercontinental ? 220 : 0;

  const [flixFrom, flixTo, ryrFroms, ryrTos, rjFrom, rjTo] = await Promise.all([
    skipGroundEurope ? Promise.resolve(null) : resolveFlixCity(from, fromGeo),
    skipGroundEurope ? Promise.resolve(null) : resolveFlixCity(to, toGeo),
    isIntercontinental ? Promise.resolve([]) : resolveRyanairAirports(from, fromGeo, nearbyRadius),
    isIntercontinental ? Promise.resolve([]) : resolveRyanairAirports(to, toGeo, nearbyRadius),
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

  // Se não existir voo direto Ryanair entre o par principal (ex.: LIS -> ZAG), procura combinações de 2 voos Ryanair (1 escala) em paralelo!
  let launchedConnecting = false;
  if (pairs.length > 0 && !isIntercontinental && (distanceKm == null || distanceKm >= 450)) {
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

  let flatOptions = (await Promise.all(tasks)).flat();
  // Fallback: se existia rota sazonal Ryanair mas sem voos diretos nesta data, tenta combinação de 2 voos Ryanair!
  if (
    !launchedConnecting &&
    pairs.length > 0 &&
    !isIntercontinental &&
    (distanceKm == null || distanceKm >= 450) &&
    !flatOptions.some((o) => o.id.startsWith('ryr-'))
  ) {
    const conn = await fetchRyanairConnectingLeg({
      legIndex,
      direction,
      originIata: pairs[0].o.airport.code,
      destIata: pairs[0].d.airport.code,
      date,
      adults: query.adults,
      children: query.children,
    });
    flatOptions = [...flatOptions, ...conn];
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
  const isIntercontinental = distanceKm != null && distanceKm >= 3800;
  const skipGroundEurope = distanceKm != null && distanceKm >= 2600;
  const nearbyRadius = isLongDistance && !isIntercontinental ? 220 : 0;

  const [flixOrigin, flixDest, ryrOrigins, ryrDests, rjOrigin, rjDest] = await Promise.all([
    skipGroundEurope ? Promise.resolve(null) : resolveFlixCity(query.origin, originGeo),
    skipGroundEurope ? Promise.resolve(null) : resolveFlixCity(query.destination, destGeo),
    isIntercontinental ? Promise.resolve([]) : resolveRyanairAirports(query.origin, originGeo, nearbyRadius),
    isIntercontinental ? Promise.resolve([]) : resolveRyanairAirports(query.destination, destGeo, nearbyRadius),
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

    // Combinações Ryanair 1 escala (ida + volta) quando não existe rota direta Ryanair (ex.: Lisboa <-> Zagreb via Malta/Bergamo/Stansted)
    if (!isIntercontinental && (distanceKm == null || distanceKm >= 450)) {
      const p0 = airportPairs[0];
      const origRoutes = await getRyanairRoutes(p0.o.airport.code);
      if (!origRoutes.has(p0.d.airport.code.toUpperCase())) {
        sources.push({
          title: `Ryanair 1 escala (${p0.o.airport.code} ↔ hub ↔ ${p0.d.airport.code})`,
          url: buildRyanairBookingUrl({
            originIata: p0.o.airport.code,
            destIata: p0.d.airport.code,
            date: firstDep,
            adults: query.adults,
            children: query.children,
          }),
        });
        tasks.push(
          fetchRyanairConnectingLeg({
            legIndex: 0,
            direction: 'ida',
            originIata: p0.o.airport.code,
            destIata: p0.d.airport.code,
            date: firstDep,
            adults: query.adults,
            children: query.children,
          }),
          fetchRyanairConnectingLeg({
            legIndex: 1,
            direction: 'volta',
            originIata: p0.d.airport.code,
            destIata: p0.o.airport.code,
            date: firstRet,
            adults: query.adults,
            children: query.children,
          })
        );
      }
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

  let flatResults = (await Promise.all(tasks)).flat();

  // Fallback para rotas sazonais Ryanair que existam no mapa mas sem voos diretos nestas datas
  if (
    airportPairs.length > 0 &&
    !isIntercontinental &&
    (distanceKm == null || distanceKm >= 450)
  ) {
    const hasOutRyr = flatResults.some((o) => o.direction === 'ida' && o.id.startsWith('ryr-'));
    const hasInRyr = flatResults.some((o) => o.direction === 'volta' && o.id.startsWith('ryr-'));
    const extraRyrTasks: Promise<TransportOption[]>[] = [];
    if (!hasOutRyr) {
      extraRyrTasks.push(
        fetchRyanairConnectingLeg({
          legIndex: 0,
          direction: 'ida',
          originIata: airportPairs[0].o.airport.code,
          destIata: airportPairs[0].d.airport.code,
          date: depDates[0],
          adults: query.adults,
          children: query.children,
        })
      );
    }
    if (!hasInRyr) {
      extraRyrTasks.push(
        fetchRyanairConnectingLeg({
          legIndex: 1,
          direction: 'volta',
          originIata: airportPairs[0].d.airport.code,
          destIata: airportPairs[0].o.airport.code,
          date: firstRet,
          adults: query.adults,
          children: query.children,
        })
      );
    }
    if (extraRyrTasks.length > 0) {
      flatResults = [...flatResults, ...(await Promise.all(extraRyrTasks)).flat()];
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
