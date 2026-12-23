import type { LodgingOption, SourceLink, TransportOption, TripQuery } from '../src/types/trip.js';
import { getEnv } from './env.js';
import { iataFor, lodgingLink, transportLinks } from './links.js';

export function serpApiConfigured(): boolean {
  return Boolean(getEnv('SERPAPI_KEY'));
}

const SERP_AIRPORT_GROUPS: Record<string, string> = {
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

function serpAirportCodeFromIata(code: string | null): string | null {
  if (!code) return null;
  return SERP_AIRPORT_GROUPS[code] || code;
}

interface SerpFlightLeg {
  departure_airport?: { name?: string; id?: string; time?: string };
  arrival_airport?: { name?: string; id?: string; time?: string };
  duration?: number;
  airline?: string;
  flight_number?: string;
}

interface SerpFlightOffer {
  flights?: SerpFlightLeg[];
  total_duration?: number;
  price?: number;
  departure_token?: string;
}

const serpFlightCache = new Map<string, TransportOption[]>();
const serpHotelCache = new Map<string, { options: LodgingOption[]; sources: SourceLink[] }>();

function mapSerpOffer(args: {
  offer: SerpFlightOffer;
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
}): TransportOption {
  const {
    offer,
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
  const legs = offer.flights!;
  const first = legs[0];
  const last = legs[legs.length - 1];
  const depParts = (first.departure_airport?.time || `${fallbackDate} 08:00`).split(' ');
  const arrParts = (last.arrival_airport?.time || `${fallbackDate} 10:00`).split(' ');
  const depDate = depParts[0] || fallbackDate;
  const depTime = (depParts[1] || '08:00').slice(0, 5);
  const arrDate = arrParts[0] || depDate;
  const arrTime = (arrParts[1] || '10:00').slice(0, 5);
  const durMin = offer.total_duration || 120;
  const h = Math.floor(durMin / 60);
  const m = durMin % 60;
  const airline = first.airline || 'Companhia Aérea';
  const flightNum = first.flight_number ? ` (${first.flight_number})` : '';
  const paxCount = Math.max(1, query.adults + query.children);

  const rawPrice = offer.price ?? args.rtPriceTotal ?? 0;
  const legTotal = isRoundTripHalf
    ? direction === 'ida'
      ? Math.round((rawPrice / 2) * 100) / 100
      : Math.round((rawPrice - Math.round((rawPrice / 2) * 100) / 100) * 100) / 100
    : Math.round(rawPrice * 100) / 100;
  const perPerson = Math.round((legTotal / paxCount) * 100) / 100;

  const links = transportLinks(
    { mode: 'aviao', provider: airline, from: fromCity, to: toCity, date: depDate },
    query
  );

  const googleUrl = `https://www.google.com/travel/flights?q=${encodeURIComponent(
    `Flights from ${first.departure_airport?.id || depIata} to ${last.arrival_airport?.id || arrIata} on ${depDate}`
  )}&curr=EUR&hl=pt-PT`;

  const notes = isRoundTripHalf
    ? `Tarifa real ida+volta (${rawPrice.toFixed(2)}€ total / ${(rawPrice / paxCount).toFixed(2)}€/pessoa para ${paxCount} ${paxCount === 1 ? 'pessoa' : 'pessoas'} — metade contabilizada neste sentido).`
    : `Tarifa real Google Voos: ${perPerson.toFixed(2)}€/pessoa × ${paxCount} ${paxCount === 1 ? 'pessoa' : 'pessoas'} = ${legTotal.toFixed(2)}€ total.`;

  return {
    id: `serp-${legIndex}-${depDate}-${idx}`,
    legIndex,
    direction,
    mode: 'aviao',
    provider: `${airline}${flightNum}`,
    from: `${first.departure_airport?.name || fromCity} (${first.departure_airport?.id || depIata})`,
    to: `${last.arrival_airport?.name || toCity} (${last.arrival_airport?.id || arrIata})`,
    date: depDate,
    departTime: depTime,
    arriveDate: arrDate,
    arriveTime: arrTime,
    durationLabel: `${h}h${m ? ` ${String(m).padStart(2, '0')}m` : ''}`,
    stopsLabel: legs.length === 1 ? 'Direto' : `${legs.length - 1} ${legs.length === 2 ? 'escala' : 'escalas'}`,
    priceTotal: legTotal,
    pricePerPerson: perPerson,
    approximate: false,
    notes,
    bookingUrl: links.bookingUrl,
    compareUrl: links.compareUrl || googleUrl,
  };
}

/** Pesquisa de voo de 1 sentido (usado nas etapas de viagens multidestino) */
export async function fetchSerpApiOneWayFlights(args: {
  query: TripQuery;
  legIndex: number;
  direction: 'ida' | 'intercidades' | 'volta';
  fromCity: string;
  toCity: string;
  date: string;
  originIataOverride?: string | null;
  destIataOverride?: string | null;
}): Promise<TransportOption[]> {
  const apiKey = getEnv('SERPAPI_KEY');
  if (!apiKey) return [];

  const depIata = serpAirportCodeFromIata(args.originIataOverride || iataFor(args.fromCity));
  const arrIata = serpAirportCodeFromIata(args.destIataOverride || iataFor(args.toCity));
  if (!depIata || !arrIata || depIata === arrIata) return [];

  const cacheKey = `ow|${depIata}|${arrIata}|${args.date}|${args.query.adults}|${args.query.children}`;
  const cached = serpFlightCache.get(cacheKey);
  if (cached) {
    return cached.map((o, i) => ({
      ...o,
      id: `serp-${args.legIndex}-${o.date}-${i}`,
      legIndex: args.legIndex,
      direction: args.direction,
    }));
  }

  const params = new URLSearchParams({
    engine: 'google_flights',
    departure_id: depIata,
    arrival_id: arrIata,
    outbound_date: args.date,
    type: '2',
    adults: String(Math.max(1, args.query.adults)),
    children: String(Math.max(0, args.query.children)),
    currency: 'EUR',
    hl: 'pt',
    gl: 'pt',
    api_key: apiKey,
  });

  try {
    const res = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
      signal: AbortSignal.timeout(28000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      best_flights?: SerpFlightOffer[];
      other_flights?: SerpFlightOffer[];
    };
    const offers = [...(data.best_flights || []), ...(data.other_flights || [])]
      .filter((f) => typeof f.price === 'number' && f.price > 0 && f.flights && f.flights.length > 0)
      .sort((a, b) => (a.price || 0) - (b.price || 0))
      .slice(0, 6);

    const mapped = offers.map((offer, idx) =>
      mapSerpOffer({
        offer,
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
    );
    if (mapped.length > 0) serpFlightCache.set(cacheKey, mapped);
    return mapped;
  } catch {
    return [];
  }
}

/** Pesquisa de voos reais ida+volta (type=1 + departure_token) para melhor preço em ida e volta */
export async function fetchSerpApiRoundTripFlights(
  query: TripQuery,
  outboundDate: string,
  returnDate: string,
  originIataOverride?: string | null,
  destIataOverride?: string | null
): Promise<TransportOption[]> {
  const apiKey = getEnv('SERPAPI_KEY');
  if (!apiKey) return [];

  const depIata = serpAirportCodeFromIata(originIataOverride || iataFor(query.origin.trim()));
  const arrIata = serpAirportCodeFromIata(destIataOverride || iataFor(query.destination.trim()));
  if (!depIata || !arrIata || depIata === arrIata) return [];

  const cacheKey = `rt|${depIata}|${arrIata}|${outboundDate}|${returnDate}|${query.adults}|${query.children}`;
  if (serpFlightCache.has(cacheKey)) return serpFlightCache.get(cacheKey)!;

  const baseParams = {
    engine: 'google_flights',
    departure_id: depIata,
    arrival_id: arrIata,
    outbound_date: outboundDate,
    return_date: returnDate,
    type: '1',
    adults: String(Math.max(1, query.adults)),
    children: String(Math.max(0, query.children)),
    currency: 'EUR',
    hl: 'pt',
    gl: 'pt',
    api_key: apiKey,
  };

  try {
    const outRes = await fetch(
      `https://serpapi.com/search.json?${new URLSearchParams(baseParams).toString()}`,
      { signal: AbortSignal.timeout(28000) }
    );
    if (!outRes.ok) return [];
    const outData = (await outRes.json()) as {
      best_flights?: SerpFlightOffer[];
      other_flights?: SerpFlightOffer[];
    };

    const outOffers = [...(outData.best_flights || []), ...(outData.other_flights || [])]
      .filter((f) => typeof f.price === 'number' && f.price > 0 && f.flights && f.flights.length > 0)
      .sort((a, b) => (a.price || 0) - (b.price || 0))
      .slice(0, 6);

    if (outOffers.length === 0) return [];

    const outOptions = outOffers.map((offer, idx) =>
      mapSerpOffer({
        offer,
        idx,
        legIndex: 0,
        direction: 'ida',
        fallbackDate: outboundDate,
        fromCity: query.origin.trim(),
        toCity: query.destination.trim(),
        depIata,
        arrIata,
        query,
        isRoundTripHalf: true,
      })
    );

    let inOptions: TransportOption[] = [];
    const tokenOffer = outOffers.find((o) => o.departure_token);
    if (tokenOffer?.departure_token) {
      const retParams = new URLSearchParams({
        ...baseParams,
        departure_token: tokenOffer.departure_token,
      });
      const retRes = await fetch(`https://serpapi.com/search.json?${retParams.toString()}`, {
        signal: AbortSignal.timeout(28000),
      });
      if (retRes.ok) {
        const retData = (await retRes.json()) as {
          best_flights?: SerpFlightOffer[];
          other_flights?: SerpFlightOffer[];
        };
        const retOffers = [...(retData.best_flights || []), ...(retData.other_flights || [])]
          .filter((f) => f.flights && f.flights.length > 0)
          .sort((a, b) => (a.price || tokenOffer.price || 0) - (b.price || tokenOffer.price || 0))
          .slice(0, 6);

        inOptions = retOffers.map((offer, idx) =>
          mapSerpOffer({
            offer,
            idx,
            legIndex: 1,
            direction: 'volta',
            fallbackDate: returnDate,
            fromCity: query.destination.trim(),
            toCity: query.origin.trim(),
            depIata: arrIata,
            arrIata: depIata,
            query,
            isRoundTripHalf: true,
            rtPriceTotal: offer.price ?? tokenOffer.price,
          })
        );
      }
    }

    if (inOptions.length === 0) {
      inOptions = await fetchSerpApiOneWayFlights({
        query,
        legIndex: 1,
        direction: 'volta',
        fromCity: query.destination.trim(),
        toCity: query.origin.trim(),
        date: returnDate,
        originIataOverride: destIataOverride,
        destIataOverride: originIataOverride,
      });
    }

    const combined = [...outOptions, ...inOptions];
    if (outOptions.length > 0 && inOptions.length > 0) {
      serpFlightCache.set(cacheKey, combined);
    }
    return combined;
  } catch {
    return [];
  }
}

interface SerpHotelProp {
  name?: string;
  type?: string;
  extracted_hotel_class?: number;
  overall_rating?: number;
  reviews?: number;
  check_in_time?: string;
  check_out_time?: string;
  link?: string;
  gps_coordinates?: { latitude?: number; longitude?: number };
  images?: Array<{ thumbnail?: string; original_image?: string }>;
  rate_per_night?: { extracted_lowest?: number };
  total_rate?: { extracted_lowest?: number };
  prices?: Array<{ source?: string; rate_per_night?: { extracted_lowest?: number } }>;
}

export async function fetchSerpApiHotels(args: {
  query: TripQuery;
  city: string;
  checkIn: string;
  checkOut: string;
  nights: number;
}): Promise<{ options: LodgingOption[]; sources: SourceLink[] }> {
  const apiKey = getEnv('SERPAPI_KEY');
  if (!apiKey) return { options: [], sources: [] };

  const city = args.city.trim();
  const childrenCount = Math.max(0, args.query.children);
  const cacheKey = `${city}|${args.checkIn}|${args.checkOut}|${args.query.adults}|${childrenCount}`;
  if (serpHotelCache.has(cacheKey)) return serpHotelCache.get(cacheKey)!;

  const params = new URLSearchParams({
    engine: 'google_hotels',
    q: `alojamento ${city}`,
    check_in_date: args.checkIn,
    check_out_date: args.checkOut,
    adults: String(Math.max(1, args.query.adults)),
    sort_by: '3',
    currency: 'EUR',
    hl: 'pt',
    gl: 'pt',
    api_key: apiKey,
  });
  if (childrenCount > 0) {
    params.set('children', String(childrenCount));
    params.set('children_ages', Array(childrenCount).fill('8').join(','));
  }

  try {
    const res = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) return { options: [], sources: [] };
    const data = (await res.json()) as { properties?: SerpHotelProp[] };
    const valid = (data.properties || [])
      .filter((p) => p.name && (p.total_rate?.extracted_lowest || p.rate_per_night?.extracted_lowest))
      .sort(
        (a, b) =>
          (a.total_rate?.extracted_lowest || (a.rate_per_night?.extracted_lowest || 99999) * args.nights) -
          (b.total_rate?.extracted_lowest || (b.rate_per_night?.extracted_lowest || 99999) * args.nights)
      )
      .slice(0, 8);

    const rooms = Math.max(1, Math.ceil((args.query.adults + childrenCount) / 2));

    const options: LodgingOption[] = valid.map((p, idx) => {
      const total = Math.round(
        p.total_rate?.extracted_lowest || (p.rate_per_night?.extracted_lowest || 0) * args.nights
      );
      const perNight = Math.round(p.rate_per_night?.extracted_lowest || total / args.nights);
      const bestSource = p.prices?.[0]?.source || 'Google Hotels';
      const compared = (p.prices || [])
        .slice(0, 4)
        .filter((x) => x.source && x.rate_per_night?.extracted_lowest)
        .map((x) => `${x.source}: ${Math.round(x.rate_per_night!.extracted_lowest!)}€/noite`)
        .join(' · ');

      const checkInTime = p.check_in_time?.match(/\d{2}:\d{2}/)?.[0] || '15:00';
      const checkOutTime = p.check_out_time?.match(/\d{2}:\d{2}/)?.[0] || '11:00';
      const imageUrl = p.images?.[0]?.thumbnail || p.images?.[0]?.original_image;
      const lat = p.gps_coordinates?.latitude;
      const lon = p.gps_coordinates?.longitude;

      const bookingSearchUrl = lodgingLink({
        name: p.name!,
        city,
        checkIn: args.checkIn,
        checkOut: args.checkOut,
        query: args.query,
      });

      return {
        id: `serp-hotel-${city}-${idx}`,
        city,
        name: p.name!,
        kind: p.type === 'vacation rental' ? 'Apartamento / Alojamento Local' : 'Hotel',
        stars: p.extracted_hotel_class || null,
        area: `${city}${p.reviews ? ` (${p.reviews} avaliações)` : ''}`,
        pricePerNight: perNight,
        priceTotal: total,
        checkInTime,
        checkOutTime,
        rating: p.overall_rating ? Math.round(p.overall_rating * 2 * 10) / 10 : null,
        approximate: false,
        availableConfirmed: true,
        roomsCount: rooms,
        providerName: bestSource,
        imageUrl,
        lat,
        lon,
        directHotelUrl: p.link || undefined,
        notes: compared ? `Disponibilidade confirmada. Comparado: ${compared}.` : `Disponibilidade confirmada via ${bestSource}.`,
        bookingUrl: p.link || bookingSearchUrl,
      };
    });

    const sources: SourceLink[] = [
      {
        title: `Google Hotels — ${city} (Booking, Airbnb, Expedia, Agoda)`,
        url: `https://www.google.com/travel/hotels/${encodeURIComponent(city)}?hl=pt-PT&curr=EUR`,
      },
    ];
    const result = { options, sources };
    if (options.length > 0) serpHotelCache.set(cacheKey, result);
    return result;
  } catch {
    return { options: [], sources: [] };
  }
}
