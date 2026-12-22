import type { SourceLink, TransportOption, TripQuery } from '../src/types/trip.js';
import { addDays, candidateDatesForMonth, diffDays, todayStr } from '../src/utils/dates.js';
import { geocodeCity, haversineKm, normalizeText, type GeoPlace } from './geo.js';
import { fetchSerpApiFlights, serpApiConfigured } from './serpapi.js';

const UA = { 'User-Agent': 'RotaIA-TravelPlanner/1.0 (https://localhost)' };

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

interface MatchedAirport {
  airport: RyanairAirport;
  distanceKm: number;
  isNearbyHub: boolean;
}

async function resolveRyanairAirports(
  cityName: string,
  geo: GeoPlace | null,
  allowNearbyHubRadiusKm = 0
): Promise<MatchedAirport[]> {
  const airports = await getRyanairAirports();
  if (airports.length === 0) return [];

  const norm = normalizeText(cityName);

  // 1. Correspondência direta por código IATA ou nome de cidade (ex: Londres -> LGW/LTN/STN, Roma -> CIA/FCO, Paris -> BVA)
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

  // 2. Proximidade direta até 45 km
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

    // 3. Apenas para viagens de longa distância (>= 350 km) cujo destino não tem aeroporto próprio (ex: Andorra -> Toulouse/Barcelona/Girona)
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

    const norm = normalizeText(cityName);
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
  direction: 'ida' | 'volta';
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

    // Verifica disponibilidade REAL de lugares suficientes para todo o grupo e mantém opções de autocarro E comboio (FlixTrain) separadamente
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
      const notes = `Bilhete: ${perPersonTicket.toFixed(2)}€/pessoa × ${paxCount} ${paxCount === 1 ? 'pessoa' : 'pessoas'} = ${ticketOnlyTotal.toFixed(2)}€${feeText} (total final ${totalWithFee.toFixed(2)}€)${seatsNote}.`;

      return {
        id: `flix-${args.direction}-${args.date}-${idx}`,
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
        notes,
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
  direction: 'ida' | 'volta';
  originIata: string;
  destIata: string;
  dateFrom: string;
  dateTo: string;
  adults: number;
  children: number;
  nearbyHubNote?: string;
}): Promise<TransportOption[]> {
  const url =
    `https://www.ryanair.com/api/farfnd/v4/oneWayFares` +
    `?departureAirportIataCode=${args.originIata}` +
    `&arrivalAirportIataCode=${args.destIata}` +
    `&outboundDepartureDateFrom=${args.dateFrom}` +
    `&outboundDepartureDateTo=${args.dateTo}` +
    `&currency=EUR&market=pt-pt`;

  try {
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(9000) });
    if (!res.ok) return [];
    const data = (await res.json()) as { fares?: RyanairFare[] };
    const fares = (data.fares || [])
      .map((f) => f.outbound)
      .filter(
        (o): o is NonNullable<RyanairFare['outbound']> =>
          Boolean(o?.departureDate && o?.arrivalDate && o?.price?.value && o.price.value > 0)
      )
      .sort((a, b) => (a.price?.value || 0) - (b.price?.value || 0))
      .slice(0, 6);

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

      const bookingUrl = buildRyanairBookingUrl({
        originIata: args.originIata,
        destIata: args.destIata,
        date: dep.date,
        adults: args.adults,
        children: args.children,
      });

      const compareUrl = `https://www.google.com/travel/flights?q=${encodeURIComponent(
        `Flights from ${args.originIata} to ${args.destIata} on ${dep.date} one way`
      )}&curr=EUR&hl=pt-PT`;

      return {
        id: `ryr-${args.direction}-${dep.date}-${idx}`,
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
        notes: `${args.nearbyHubNote ? `${args.nearbyHubNote} ` : ''}Tarifa real ${f.flightNumber || ''}: ${perPerson.toFixed(2)}€/pessoa × ${paxCount} ${paxCount === 1 ? 'pessoa' : 'pessoas'} = ${total.toFixed(2)}€ total (mala de cabine pequena incluída).`,
        bookingUrl,
        compareUrl,
      };
    });
  } catch {
    return [];
  }
}

export interface LiveTransportBundle {
  options: TransportOption[];
  sources: SourceLink[];
  originGeo: GeoPlace | null;
  destGeo: GeoPlace | null;
  distanceKm: number | null;
  sameCountryPT: boolean;
  extraOperators: SourceLink[];
}

export async function searchLiveTransports(query: TripQuery): Promise<LiveTransportBundle> {
  const [originGeo, destGeo] = await Promise.all([
    geocodeCity(query.origin),
    geocodeCity(query.destination),
  ]);

  const distanceKm =
    originGeo && destGeo
      ? Math.round(haversineKm(originGeo.lat, originGeo.lon, destGeo.lat, destGeo.lon))
      : null;

  const sameCountryPT =
    originGeo?.countryCode === 'PT' && destGeo?.countryCode === 'PT';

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
  const nearbyRadius = isLongDistance ? 220 : 0;

  const [flixOrigin, flixDest, ryrOrigins, ryrDests] = await Promise.all([
    resolveFlixCity(query.origin, originGeo),
    resolveFlixCity(query.destination, destGeo),
    resolveRyanairAirports(query.origin, originGeo, nearbyRadius),
    resolveRyanairAirports(query.destination, destGeo, nearbyRadius),
  ]);

  const tasks: Promise<TransportOption[]>[] = [];
  const sources: SourceLink[] = [];

  // 1. FlixBus & FlixTrain LIVE
  if (flixOrigin && flixDest && flixOrigin.id !== flixDest.id) {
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
        query.dateMode === 'specific' && query.returnDate
          ? query.returnDate
          : addDays(dep, nights);
      tasks.push(
        fetchFlixLeg({
          direction: 'ida',
          fromCity: flixOrigin,
          toCity: flixDest,
          date: dep,
          adults: query.adults,
          children: query.children,
        }),
        fetchFlixLeg({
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

  // 2. Ryanair LIVE — consulta aeroportos diretos OU aeroportos mais próximos (<220 km) em viagens de longa distância (ex: Andorra -> Toulouse/Barcelona)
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
      query.dateMode === 'specific' && query.returnDate
        ? query.returnDate
        : addDays(firstDep, nights);
    const lastRet =
      query.dateMode === 'specific' && query.returnDate
        ? query.returnDate
        : addDays(lastDep, nights);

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
          direction: 'ida',
          originIata: o.airport.code,
          destIata: d.airport.code,
          dateFrom: firstDep,
          dateTo: lastDep,
          adults: query.adults,
          children: query.children,
          nearbyHubNote: outNote,
        }),
        fetchRyanairLeg({
          direction: 'volta',
          originIata: d.airport.code,
          destIata: o.airport.code,
          dateFrom: firstRet,
          dateTo: lastRet,
          adults: query.adults,
          children: query.children,
          nearbyHubNote: inNote,
        })
      );
    }
  }

  // 3. Google Flights LIVE via SerpApi (todas as companhias aéreas: TAP, EasyJet, Transavia, Iberia, etc.) se SERPAPI_KEY configurada
  if (serpApiConfigured() && airportPairs.length > 0) {
    const firstDep = depDates[0];
    const firstRet =
      query.dateMode === 'specific' && query.returnDate
        ? query.returnDate
        : addDays(firstDep, nights);
    tasks.push(
      fetchSerpApiFlights(query, 'ida', firstDep),
      fetchSerpApiFlights(query, 'volta', firstRet)
    );
  }

  const rawResults = (await Promise.all(tasks)).flat();
  rawResults.sort((a, b) => a.priceTotal - b.priceTotal);

  const seen = new Set<string>();
  const results: TransportOption[] = [];
  for (const item of rawResults) {
    const k = `${item.direction}|${item.mode}|${item.provider}|${item.date}|${item.departTime}`;
    if (seen.has(k)) continue;
    seen.add(k);
    results.push(item);
  }

  const extraOperators: SourceLink[] = [];
  if (sameCountryPT) {
    extraOperators.push(
      { title: 'Rede Expressos', url: 'https://rede-expressos.pt/pt' },
      { title: 'CP — Comboios de Portugal', url: 'https://www.cp.pt/passageiros/pt/comprar-bilhetes' },
      { title: 'Omio (comparar autocarro + comboio)', url: 'https://www.omio.pt/' }
    );
  } else {
    extraOperators.push({
      title: 'Omio (comboio, autocarro e avião)',
      url: 'https://www.omio.pt/',
    });
    for (const pair of airportPairs.slice(0, 2)) {
      extraOperators.push({
        title: `Google Voos (${pair.o.airport.code} → ${pair.d.airport.code}${pair.d.isNearbyHub ? `, ${pair.d.distanceKm} km` : ''})`,
        url: `https://www.google.com/travel/flights?q=${encodeURIComponent(
          `Flights from ${pair.o.airport.code} to ${pair.d.airport.code} on ${depDates[0]}`
        )}&curr=EUR&hl=pt-PT`,
      });
    }
  }

  return {
    options: results,
    sources,
    originGeo,
    destGeo,
    distanceKm,
    sameCountryPT,
    extraOperators,
  };
}
