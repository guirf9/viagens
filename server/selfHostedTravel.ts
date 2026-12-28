import type {
  AppLanguage,
  LodgingOption,
  LodgingTier,
  SourceLink,
  TransportOption,
  TripQuery,
} from '../src/types/trip.js';
import { classifyQueryTravelers } from '../src/utils/travelers.js';
import { getCachedJson, setCachedJson } from './cache.js';
import { getEnv } from './env.js';
import { buildGoogleHotelsUrl } from './googleHotels.js';
import { safeLang, serverT } from './i18n.js';
import { iataFor, lodgingLink, transportLinks } from './links.js';

const SELF_FLIGHT_TTL = 6 * 60 * 60; // 6 horas na D1
const SELF_HOTEL_TTL = 12 * 60 * 60; // 12 horas na D1

type SelfHostedScope = 'flights' | 'hotels';

const selfFlightMemCache = new Map<string, TransportOption[]>();
const selfHotelMemCache = new Map<string, { options: LodgingOption[]; sources: SourceLink[] }>();
const selfCooldownUntilMem: Record<SelfHostedScope, number> = { flights: 0, hotels: 0 };

function getBaseUrl(): string | null {
  const raw = getEnv('SELF_HOSTED_TRAVEL_API_URL')?.trim();
  if (!raw || !/^https?:\/\//i.test(raw)) return null;
  return raw.replace(/\/+$/, '');
}

export function selfHostedTravelConfigured(): boolean {
  return Boolean(getBaseUrl());
}

export async function isSelfHostedInCooldown(scope: SelfHostedScope = 'flights'): Promise<boolean> {
  const now = Date.now();
  if (selfCooldownUntilMem[scope] > now) return true;
  const d1Until = await getCachedJson<number>(`gf:cool:v2:selfhosted:${scope}`);
  if (typeof d1Until === 'number' && d1Until > now) {
    selfCooldownUntilMem[scope] = d1Until;
    return true;
  }
  return false;
}

export function markSelfHostedCooldown(scope: SelfHostedScope, ttlSeconds: number): void {
  const until = Date.now() + ttlSeconds * 1000;
  selfCooldownUntilMem[scope] = until;
  setCachedJson(`gf:cool:v2:selfhosted:${scope}`, until, ttlSeconds);
}

const AIRPORT_GROUPS: Record<string, string> = {
  NYC: 'JFK',
  TYO: 'NRT',
  LON: 'LHR',
  PAR: 'CDG',
  ROM: 'FCO',
  MIL: 'MXP',
  GIG: 'GIG',
  GRU: 'GRU',
  BKK: 'BKK',
  BRU: 'BRU',
  EZE: 'EZE',
  REK: 'KEF',
};

function resolveIata(code: string | null): string | null {
  if (!code) return null;
  const clean = code.trim().toUpperCase().split(',')[0];
  return AIRPORT_GROUPS[clean] || clean;
}

async function callSelfHostedApi<T>(
  scope: SelfHostedScope,
  path: string,
  payload: Record<string, unknown>,
  timeoutMs = 26000
): Promise<T | null> {
  const base = getBaseUrl();
  if (!base) return null;
  if (await isSelfHostedInCooldown(scope)) return null;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const apiKey = getEnv('SELF_HOSTED_TRAVEL_API_KEY')?.trim();
  if (apiKey) headers['X-API-Key'] = apiKey;

  try {
    const res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.status === 429) {
      // Cooldown independente por scope (voos vs hotéis): um 429 em voos nunca bloqueia hotéis
      markSelfHostedCooldown(scope, scope === 'flights' ? 30 * 60 : 15 * 60);
      return null;
    }
    if (res.status === 401 || res.status === 403) {
      markSelfHostedCooldown('flights', 30 * 60);
      markSelfHostedCooldown('hotels', 30 * 60);
      return null;
    }
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    // VPS desligado ou inacessível -> cooldown curto de 3 min para não atrasar pesquisas
    markSelfHostedCooldown(scope, 3 * 60);
    return null;
  }
}

interface SelfFlightOffer {
  airline: string;
  originAirport: string;
  destinationAirport: string;
  departureDate: string;
  departureTime: string;
  arrivalDate: string;
  arrivalTime: string;
  durationMinutes: number | null;
  durationLabel: string;
  stops: number;
  stopsLabel: string;
  layoverSummary?: string;
  priceTotal: number;
  currency: string;
  isRoundTrip: boolean;
  googleFlightsUrl: string;
}

interface SelfFlightApiResponse {
  ok: boolean;
  googleFlightsUrl?: string;
  flights?: SelfFlightOffer[];
}

interface SelfHotelOffer {
  name: string;
  kind: 'hotel' | 'hostel' | 'apartment' | 'bnb' | 'resort';
  stars: number | null;
  rating: number | null;
  reviewsCount: number | null;
  pricePerNight: number;
  priceTotal: number;
  currency: string;
  checkInTime: string;
  checkOutTime: string;
  imageUrl?: string;
  lat?: number;
  lon?: number;
  providerName?: string;
  hotelUrl?: string;
  googleHotelsUrl: string;
}

interface SelfHotelApiResponse {
  ok: boolean;
  googleHotelsUrl?: string;
  hotels?: SelfHotelOffer[];
}

function mapSelfFlight(args: {
  offer: SelfFlightOffer;
  idx: number;
  legIndex: number;
  direction: 'ida' | 'intercidades' | 'volta';
  fromCity: string;
  toCity: string;
  query: TripQuery;
}): TransportOption {
  const { offer, idx, legIndex, direction, fromCity, toCity, query } = args;
  const lang = safeLang(query.lang);
  const st = serverT(lang);
  const tb = classifyQueryTravelers(query);
  const pax = tb.seatedPax;
  const total = Math.round(offer.priceTotal * 100) / 100;
  const perPerson = Math.round((total / Math.max(1, pax)) * 100) / 100;

  const stopsLabel =
    offer.stops === 0 ? st.direct : offer.stops === 1 ? st.stopSingle : `${offer.stops} ${st.stopPlural}`;

  const links = transportLinks(
    {
      mode: 'aviao',
      provider: offer.airline,
      from: fromCity,
      to: toCity,
      date: offer.departureDate,
    },
    query
  );

  const note = `${st.liveFarePrefix(
    'Google Flights',
    perPerson.toFixed(2),
    pax,
    total.toFixed(2)
  )}.${offer.layoverSummary ? ` ${offer.layoverSummary}` : ''}`;

  return {
    id: `self-gf-${legIndex}-${offer.departureDate}-${idx}`,
    legIndex,
    direction,
    mode: 'aviao',
    provider: offer.airline,
    from: `${fromCity} (${offer.originAirport})`,
    to: `${toCity} (${offer.destinationAirport})`,
    date: offer.departureDate,
    departTime: offer.departureTime,
    arriveDate: offer.arrivalDate,
    arriveTime: offer.arrivalTime,
    durationLabel: offer.durationLabel,
    stopsLabel,
    priceTotal: total,
    pricePerPerson: tb.infants > 0 ? undefined : perPerson,
    approximate: false,
    notes: note,
    bookingUrl: links.bookingUrl,
    compareUrl: offer.googleFlightsUrl || links.compareUrl,
  };
}

export async function fetchSelfHostedOneWayFlights(args: {
  query: TripQuery;
  legIndex: number;
  direction: 'ida' | 'intercidades' | 'volta';
  fromCity: string;
  toCity: string;
  date: string;
  originIataOverride?: string | null;
  destIataOverride?: string | null;
}): Promise<TransportOption[]> {
  if (!selfHostedTravelConfigured()) return [];
  const depIata = resolveIata(args.originIataOverride || iataFor(args.fromCity));
  const arrIata = resolveIata(args.destIataOverride || iataFor(args.toCity));
  if (!depIata || !arrIata || depIata === arrIata) return [];

  const tb = classifyQueryTravelers(args.query);
  const cacheKey = `self:gf:ow:v1|${depIata}|${arrIata}|${args.date}|${tb.rawAdults}|${tb.agesKey}`;
  const cached = selfFlightMemCache.get(cacheKey) || (await getCachedJson<TransportOption[]>(cacheKey));
  if (cached) {
    selfFlightMemCache.set(cacheKey, cached);
    return cached.map((o, i) => ({
      ...o,
      id: `self-gf-${args.legIndex}-${o.date}-${i}`,
      legIndex: args.legIndex,
      direction: args.direction,
    }));
  }

  const data = await callSelfHostedApi<SelfFlightApiResponse>('flights', '/v1/flights', {
    origin: depIata,
    destination: arrIata,
    departureDate: args.date,
    adults: tb.gfAdults,
    children: tb.gfChildren,
    infantsInSeat: tb.gfInfantsInSeat,
    infantsOnLap: tb.gfInfantsOnLap,
    cabin: 'economy',
    currency: 'EUR',
    lang: safeLang(args.query.lang),
    maxResults: 8,
  });

  const mapped = (data?.flights || [])
    .filter((f) => typeof f.priceTotal === 'number' && f.priceTotal > 0)
    .sort((a, b) => a.priceTotal - b.priceTotal)
    .slice(0, 8)
    .map((offer, idx) =>
      mapSelfFlight({
        offer,
        idx,
        legIndex: args.legIndex,
        direction: args.direction,
        fromCity: args.fromCity,
        toCity: args.toCity,
        query: args.query,
      })
    );

  if (mapped.length > 0) {
    selfFlightMemCache.set(cacheKey, mapped);
    setCachedJson(cacheKey, mapped, SELF_FLIGHT_TTL);
  }
  return mapped;
}

export async function fetchSelfHostedRoundTripFlights(
  query: TripQuery,
  outboundDate: string,
  returnDate: string,
  originIataOverride?: string | null,
  destIataOverride?: string | null
): Promise<TransportOption[]> {
  if (!selfHostedTravelConfigured()) return [];
  const [outOpts, inOpts] = await Promise.all([
    fetchSelfHostedOneWayFlights({
      query,
      legIndex: 0,
      direction: 'ida',
      fromCity: query.origin.trim(),
      toCity: query.destination.trim(),
      date: outboundDate,
      originIataOverride,
      destIataOverride,
    }),
    fetchSelfHostedOneWayFlights({
      query,
      legIndex: 1,
      direction: 'volta',
      fromCity: query.destination.trim(),
      toCity: query.origin.trim(),
      date: returnDate,
      originIataOverride: destIataOverride,
      destIataOverride: originIataOverride,
    }),
  ]);
  return [...outOpts, ...inOpts];
}

export async function fetchSelfHostedGoogleHotels(args: {
  query: TripQuery;
  city: string;
  country?: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  tier?: LodgingTier;
}): Promise<{ options: LodgingOption[]; sources: SourceLink[] }> {
  if (!selfHostedTravelConfigured()) return { options: [], sources: [] };

  const tier: LodgingTier = args.tier || 'budget';
  const lang: AppLanguage = safeLang(args.query.lang);
  const st = serverT(lang);
  const city = args.city.trim();
  const tb = classifyQueryTravelers(args.query);
  const hotelAges = tb.hotelChildrenAges;
  const childrenCount = tb.childAges.length;
  const cacheKey = `self:gh:v2|${tier}|${city.toLowerCase()}|${args.checkIn}|${args.checkOut}|${tb.rawAdults}|${hotelAges.join(',') || 'none'}|inf${tb.infants}|${lang}`;

  const cached =
    selfHotelMemCache.get(cacheKey) ||
    (await getCachedJson<{ options: LodgingOption[]; sources: SourceLink[] }>(cacheKey));
  if (cached) {
    selfHotelMemCache.set(cacheKey, cached);
    return cached;
  }

  const data = await callSelfHostedApi<SelfHotelApiResponse>('hotels', '/v1/hotels', {
    city,
    country: args.country,
    checkIn: args.checkIn,
    checkOut: args.checkOut,
    adults: tb.rawAdults,
    childrenAges: hotelAges,
    tier,
    currency: 'EUR',
    lang,
    maxResults: 12,
  });

  const rooms = tb.rooms;
  const INFANT_CRIB_NOTE: Record<AppLanguage, (n: number) => string> = {
    pt: (n) => ` + ${n} ${n === 1 ? 'bebé' : 'bebés'} (<2 anos, berço habitualmente grátis).`,
    en: (n) => ` + ${n} ${n === 1 ? 'infant' : 'infants'} (<2 yrs, crib usually free).`,
    es: (n) => ` + ${n} ${n === 1 ? 'bebé' : 'bebés'} (<2 años, cuna habitualmente gratis).`,
    fr: (n) => ` + ${n} ${n === 1 ? 'bébé' : 'bébés'} (<2 ans, lit bébé généralement gratuit).`,
    de: (n) => ` + ${n} ${n === 1 ? 'Kleinkind' : 'Kleinkinder'} (<2 J., Babybett meist kostenlos).`,
  };
  const infantCribNote = tb.infants > 0 ? INFANT_CRIB_NOTE[lang](tb.infants) : '';

  const kindLabel = (k: SelfHotelOffer['kind']): string => {
    if (k === 'hostel') return st.accommTypes.hostel;
    if (k === 'apartment') return st.accommTypes.apartment;
    if (k === 'bnb') return st.accommTypes.bnb;
    if (k === 'resort') return st.accommTypes.resort;
    return st.accommTypes.hotel;
  };

  const options: LodgingOption[] = (data?.hotels || [])
    .filter((h) => h.name && h.priceTotal > 0)
    .map((h, idx) => {
      const bookingSearchUrl = lodgingLink({
        name: h.name,
        city,
        checkIn: args.checkIn,
        checkOut: args.checkOut,
        query: args.query,
      });
      const googleHotelsUrl =
        h.googleHotelsUrl ||
        buildGoogleHotelsUrl({
          name: h.name,
          city,
          checkIn: args.checkIn,
          checkOut: args.checkOut,
          adults: args.query.adults,
          children: childrenCount,
          lang,
        });

      return {
        id: `self-gh-${city}-${idx}`,
        city,
        name: h.name,
        kind: kindLabel(h.kind),
        stars: h.stars,
        area: `${city}${h.reviewsCount ? ` (${st.reviewsWord(h.reviewsCount)})` : ''}`,
        pricePerNight: Math.round(h.pricePerNight),
        priceTotal: Math.round(h.priceTotal),
        checkInTime: h.checkInTime || '15:00',
        checkOutTime: h.checkOutTime || '11:00',
        rating: h.rating,
        approximate: false,
        availableConfirmed: true,
        roomsCount: rooms,
        providerName: h.providerName || 'Google Hotels',
        imageUrl: h.imageUrl,
        lat: h.lat,
        lon: h.lon,
        directHotelUrl: h.hotelUrl,
        googleHotelsUrl,
        notes: `${st.confirmedVia('Google Hotels')}${infantCribNote}`,
        bookingUrl: bookingSearchUrl,
      };
    });

  const sources: SourceLink[] =
    options.length > 0
      ? [
          {
            title: st.googleHotelsSource(city),
            url:
              data?.googleHotelsUrl ||
              buildGoogleHotelsUrl({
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

  const result = { options, sources };
  if (options.length > 0) {
    selfHotelMemCache.set(cacheKey, result);
    setCachedJson(cacheKey, result, SELF_HOTEL_TTL);
  }
  return result;
}
