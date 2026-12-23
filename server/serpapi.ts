import type { LodgingOption, SourceLink, TransportOption, TripQuery } from '../src/types/trip.js';
import { addDays, diffDays, todayStr } from '../src/utils/dates.js';
import { iataFor, lodgingLink, transportLinks } from './links.js';

export function serpApiConfigured(): boolean {
  return Boolean(process.env.SERPAPI_KEY);
}

/** Grupos de aeroportos aceites pela SerpApi Google Flights para grandes metrópoles */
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
  direction: 'ida' | 'volta';
  fallbackDate: string;
  fromCity: string;
  toCity: string;
  depIata: string;
  arrIata: string;
  query: TripQuery;
  isRoundTripHalf: boolean;
  rtPriceTotal?: number;
}): TransportOption {
  const { offer, idx, direction, fallbackDate, fromCity, toCity, depIata, arrIata, query, isRoundTripHalf } = args;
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

  const googleRtUrl = `https://www.google.com/travel/flights?q=${encodeURIComponent(
    `Flights from ${first.departure_airport?.id || depIata} to ${last.arrival_airport?.id || arrIata} on ${depDate}`
  )}&curr=EUR&hl=pt-PT`;

  const notes = isRoundTripHalf
    ? `Tarifa real ida+volta (${rawPrice.toFixed(2)}€ total / ${(rawPrice / paxCount).toFixed(2)}€/pessoa para ${paxCount} ${paxCount === 1 ? 'pessoa' : 'pessoas'} — metade contabilizada neste sentido).`
    : `Tarifa real Google Voos: ${perPerson.toFixed(2)}€/pessoa × ${paxCount} ${paxCount === 1 ? 'pessoa' : 'pessoas'} = ${legTotal.toFixed(2)}€ total.`;

  return {
    id: `serp-${direction}-${depDate}-${idx}`,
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
    compareUrl: links.compareUrl || googleRtUrl,
  };
}

/**
 * Pesquisa voos reais ida+volta (`type=1`) via SerpApi Google Flights.
 * Bilhetes ida+volta são muito mais baratos em voos intercontinentais (muitas vezes metade do preço de 2 bilhetes só de ida).
 */
export async function fetchSerpApiRoundTripFlights(
  query: TripQuery,
  outboundDate: string,
  returnDate: string,
  originIataOverride?: string | null,
  destIataOverride?: string | null
): Promise<TransportOption[]> {
  const apiKey = process.env.SERPAPI_KEY;
  if (!apiKey) return [];

  const depIata = serpAirportCodeFromIata(originIataOverride || iataFor(query.origin.trim()));
  const arrIata = serpAirportCodeFromIata(destIataOverride || iataFor(query.destination.trim()));
  if (!depIata || !arrIata || depIata === arrIata) return [];

  const cacheKey = `${depIata}|${arrIata}|${outboundDate}|${returnDate}|${query.adults}|${query.children}`;
  if (serpFlightCache.has(cacheKey)) return serpFlightCache.get(cacheKey)!;

  const baseParams = {
    engine: 'google_flights',
    departure_id: depIata,
    arrival_id: arrIata,
    outbound_date: outboundDate,
    return_date: returnDate,
    type: '1', // round trip
    adults: String(Math.max(1, query.adults)),
    children: String(Math.max(0, query.children)),
    currency: 'EUR',
    hl: 'pt',
    gl: 'pt',
    api_key: apiKey,
  };

  try {
    // 1. Pesquisa de ida (devolve tarifas reais ida+volta + departure_token)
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

    // 2. Pesquisa dos voos de volta correspondentes ao voo ida+volta mais barato (via departure_token)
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

    // Fallback se não vier departure_token: pesquisa one-way na volta
    if (inOptions.length === 0) {
      const owParams = new URLSearchParams({
        engine: 'google_flights',
        departure_id: arrIata,
        arrival_id: depIata,
        outbound_date: returnDate,
        type: '2',
        adults: String(Math.max(1, query.adults)),
        children: String(Math.max(0, query.children)),
        currency: 'EUR',
        hl: 'pt',
        gl: 'pt',
        api_key: apiKey,
      });
      const owRes = await fetch(`https://serpapi.com/search.json?${owParams.toString()}`, {
        signal: AbortSignal.timeout(28000),
      });
      if (owRes.ok) {
        const owData = (await owRes.json()) as {
          best_flights?: SerpFlightOffer[];
          other_flights?: SerpFlightOffer[];
        };
        const owOffers = [...(owData.best_flights || []), ...(owData.other_flights || [])]
          .filter((f) => typeof f.price === 'number' && f.price > 0 && f.flights && f.flights.length > 0)
          .sort((a, b) => (a.price || 0) - (b.price || 0))
          .slice(0, 6);
        inOptions = owOffers.map((offer, idx) =>
          mapSerpOffer({
            offer,
            idx,
            direction: 'volta',
            fallbackDate: returnDate,
            fromCity: query.destination.trim(),
            toCity: query.origin.trim(),
            depIata: arrIata,
            arrIata: depIata,
            query,
            isRoundTripHalf: false,
          })
        );
      }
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
  hotel_class?: string;
  extracted_hotel_class?: number;
  overall_rating?: number;
  reviews?: number;
  check_in_time?: string;
  check_out_time?: string;
  link?: string;
  rate_per_night?: { extracted_lowest?: number };
  total_rate?: { extracted_lowest?: number };
  prices?: Array<{ source?: string; rate_per_night?: { extracted_lowest?: number } }>;
}

export async function fetchSerpApiHotels(args: {
  query: TripQuery;
  checkIn: string;
  checkOut: string;
  nights: number;
}): Promise<{ options: LodgingOption[]; sources: SourceLink[] }> {
  const apiKey = process.env.SERPAPI_KEY;
  if (!apiKey) return { options: [], sources: [] };

  const city = args.query.destination.trim();
  const childrenCount = Math.max(0, args.query.children);
  const cacheKey = `${city}|${args.checkIn}|${args.checkOut}|${args.query.adults}|${childrenCount}`;
  if (serpHotelCache.has(cacheKey)) return serpHotelCache.get(cacheKey)!;

  const params = new URLSearchParams({
    engine: 'google_hotels',
    q: `alojamento ${city}`,
    check_in_date: args.checkIn,
    check_out_date: args.checkOut,
    adults: String(Math.max(1, args.query.adults)),
    sort_by: '3', // Lowest price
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
      .slice(0, 6);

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

      return {
        id: `serp-hotel-${idx}`,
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
        directHotelUrl: p.link || undefined,
        notes: compared ? `Disponibilidade confirmada. Comparado: ${compared}.` : `Disponibilidade confirmada via ${bestSource}.`,
        bookingUrl:
          p.link ||
          lodgingLink({
            name: p.name!,
            city,
            checkIn: args.checkIn,
            checkOut: args.checkOut,
            query: args.query,
          }),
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

export function defaultDateForSerp(query: TripQuery): { dep: string; ret: string } {
  const dep =
    query.dateMode === 'specific' && query.departureDate
      ? query.departureDate
      : addDays(todayStr(), 30);
  const nights =
    query.dateMode === 'specific' && query.returnDate
      ? Math.max(1, diffDays(dep, query.returnDate))
      : Math.max(1, query.flexibleNights || 4);
  const ret =
    query.dateMode === 'specific' && query.returnDate ? query.returnDate : addDays(dep, nights);
  return { dep, ret };
}
