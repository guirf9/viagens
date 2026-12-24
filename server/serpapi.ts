import type {
  LodgingOption,
  SourceLink,
  TransportMode,
  TransportOption,
  TransportSegment,
  TripQuery,
} from '../src/types/trip.js';
import { addDays, diffDays, formatDatePt, todayStr } from '../src/utils/dates.js';
import { getCachedJson, setCachedJson } from './cache.js';
import { getEnv } from './env.js';
import { buildGoogleHotelsUrl } from './googleHotels.js';
import { safeLang, serverT } from './i18n.js';
import { iataFor, lodgingLink, transportLinks } from './links.js';

const SERP_FLIGHT_TTL = 6 * 60 * 60; // 6 horas na Cloudflare D1
const SERP_HOTEL_TTL = 12 * 60 * 60; // 12 horas na Cloudflare D1 (poupa créditos Google Hotels)
const SERP_TRANSIT_TTL = 7 * 24 * 60 * 60; // 7 dias na Cloudflare D1 (horários/tarifas de referência)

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
  layovers?: Array<{ duration?: number; name?: string; id?: string; overnight?: boolean }>;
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
  const airlines = Array.from(new Set(legs.map((l) => l.airline).filter((x): x is string => Boolean(x))));
  const airline = airlines.length > 1 ? airlines.slice(0, 2).join(' + ') : airlines[0] || 'Companhia Aérea';
  const flightNum = legs.length === 1 && first.flight_number ? ` (${first.flight_number})` : '';
  const paxCount = Math.max(1, query.adults + query.children);

  const rawPrice = offer.price ?? args.rtPriceTotal ?? 0;
  const legTotal = isRoundTripHalf
    ? direction === 'ida'
      ? Math.round((rawPrice / 2) * 100) / 100
      : Math.round((rawPrice - Math.round((rawPrice / 2) * 100) / 100) * 100) / 100
    : Math.round(rawPrice * 100) / 100;
  const perPerson = Math.round((legTotal / paxCount) * 100) / 100;

  const links = transportLinks(
    { mode: 'aviao', provider: airlines[0] || airline, from: fromCity, to: toCity, date: depDate },
    query
  );

  const googleUrl = `https://www.google.com/travel/flights?q=${encodeURIComponent(
    `Flights from ${first.departure_airport?.id || depIata} to ${last.arrival_airport?.id || arrIata} on ${depDate}`
  )}&curr=EUR&hl=pt-PT`;

  const layoverInfo = offer.layovers?.[0];
  let stopsLabel = 'Direto';
  if (legs.length === 2) {
    const hubCode = layoverInfo?.id || first.arrival_airport?.id || '';
    const hubName = layoverInfo?.name || first.arrival_airport?.name || hubCode;
    const layMin = layoverInfo?.duration;
    const layDur =
      typeof layMin === 'number' && layMin > 0
        ? ` (${Math.floor(layMin / 60)}h${layMin % 60 ? ` ${String(layMin % 60).padStart(2, '0')}m` : ''}${layoverInfo?.overnight ? ' · escala noturna' : ''})`
        : '';
    stopsLabel = hubName ? `1 escala em ${hubName}${layDur}` : '1 escala';
  } else if (legs.length > 2) {
    stopsLabel = `${legs.length - 1} escalas`;
  }

  let segments: TransportSegment[] | undefined;
  if (legs.length >= 2) {
    segments = legs.map((seg) => {
      const sDep = (seg.departure_airport?.time || `${depDate} 08:00`).split(' ');
      const sArr = (seg.arrival_airport?.time || `${depDate} 10:00`).split(' ');
      const segAirline = seg.airline || airlines[0] || 'Companhia Aérea';
      const segFrom = seg.departure_airport?.id || fromCity;
      const segTo = seg.arrival_airport?.id || toCity;
      const segLink = transportLinks(
        { mode: 'aviao', provider: segAirline, from: segFrom, to: segTo, date: sDep[0] || depDate },
        query
      );
      return {
        provider: segAirline,
        flightNumber: seg.flight_number || undefined,
        from: `${seg.departure_airport?.name || segFrom} (${seg.departure_airport?.id || segFrom})`,
        to: `${seg.arrival_airport?.name || segTo} (${seg.arrival_airport?.id || segTo})`,
        date: sDep[0] || depDate,
        departTime: (sDep[1] || '08:00').slice(0, 5),
        arriveDate: sArr[0] || sDep[0] || depDate,
        arriveTime: (sArr[1] || '10:00').slice(0, 5),
        priceTotal: 0,
        pricePerPerson: 0,
        bookingUrl: segLink.bookingUrl || googleUrl,
      };
    });
  }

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
    stopsLabel,
    priceTotal: legTotal,
    pricePerPerson: perPerson,
    approximate: false,
    notes,
    bookingUrl: legs.length >= 2 && airlines.length > 1 ? googleUrl : links.bookingUrl,
    compareUrl: links.compareUrl || googleUrl,
    segments,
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

  const cacheKey = `serp:ow|${depIata}|${arrIata}|${args.date}|${args.query.adults}|${args.query.children}`;
  const cached = serpFlightCache.get(cacheKey) || (await getCachedJson<TransportOption[]>(cacheKey));
  if (cached) {
    serpFlightCache.set(cacheKey, cached);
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
      signal: AbortSignal.timeout(15000),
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
    if (mapped.length > 0) {
      serpFlightCache.set(cacheKey, mapped);
      setCachedJson(cacheKey, mapped, SERP_FLIGHT_TTL);
    }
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

  const cacheKey = `serp:rt|${depIata}|${arrIata}|${outboundDate}|${returnDate}|${query.adults}|${query.children}`;
  const cachedRt = serpFlightCache.get(cacheKey) || (await getCachedJson<TransportOption[]>(cacheKey));
  if (cachedRt) {
    serpFlightCache.set(cacheKey, cachedRt);
    return cachedRt;
  }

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
      { signal: AbortSignal.timeout(15000) }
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

    // Fallback: se type=1 (ida+volta) não devolver tarifas (comum em rotas low-cost europeias como LIS↔ZAG),
    // consulta one-way independente na ida E na volta para capturar todas as low-cost e ligações de 1 escala!
    if (outOffers.length === 0) {
      const [owOut, owIn] = await Promise.all([
        fetchSerpApiOneWayFlights({
          query,
          legIndex: 0,
          direction: 'ida',
          fromCity: query.origin.trim(),
          toCity: query.destination.trim(),
          date: outboundDate,
          originIataOverride,
          destIataOverride,
        }),
        fetchSerpApiOneWayFlights({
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
      const combinedOw = [...owOut, ...owIn];
      if (combinedOw.length > 0) {
        serpFlightCache.set(cacheKey, combinedOw);
        setCachedJson(cacheKey, combinedOw, SERP_FLIGHT_TTL);
      }
      return combinedOw;
    }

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
    const fetchReturnsForToken = async (tokOffer: SerpFlightOffer, startIdx: number): Promise<TransportOption[]> => {
      if (!tokOffer.departure_token) return [];
      const retParams = new URLSearchParams({
        ...baseParams,
        departure_token: tokOffer.departure_token,
      });
      const retRes = await fetch(`https://serpapi.com/search.json?${retParams.toString()}`, {
        signal: AbortSignal.timeout(15000),
      });
      if (!retRes.ok) return [];
      const retData = (await retRes.json()) as {
        best_flights?: SerpFlightOffer[];
        other_flights?: SerpFlightOffer[];
      };
      const retOffers = [...(retData.best_flights || []), ...(retData.other_flights || [])]
        .filter((f) => f.flights && f.flights.length > 0)
        .sort((a, b) => (a.price || tokOffer.price || 0) - (b.price || tokOffer.price || 0))
        .slice(0, 6);

      return retOffers.map((offer, idx) =>
        mapSerpOffer({
          offer,
          idx: startIdx + idx,
          legIndex: 1,
          direction: 'volta',
          fallbackDate: returnDate,
          fromCity: query.destination.trim(),
          toCity: query.origin.trim(),
          depIata: arrIata,
          arrIata: depIata,
          query,
          isRoundTripHalf: true,
          rtPriceTotal: offer.price ?? tokOffer.price,
        })
      );
    };

    const tokenOffer = outOffers.find((o) => o.departure_token);
    if (tokenOffer) {
      inOptions = await fetchReturnsForToken(tokenOffer, 0);

      // Se a 1.ª companhia só tiver 1–2 opções de regresso (comum em voos intercontinentais como LIS↔NYC),
      // consulta um 2.º departure_token de outra companhia para enriquecer a lista de regresso!
      if (inOptions.length < 3) {
        const firstAirline = tokenOffer.flights?.[0]?.airline || '';
        const altTokenOffer = outOffers.find(
          (o) =>
            o !== tokenOffer &&
            o.departure_token &&
            (o.flights?.[0]?.airline || '') !== firstAirline
        );
        if (altTokenOffer) {
          const extraIn = await fetchReturnsForToken(altTokenOffer, inOptions.length);
          const seenRet = new Set(inOptions.map((o) => `${o.provider}|${o.departTime}|${o.arriveTime}`));
          for (const opt of extraIn) {
            const k = `${opt.provider}|${opt.departTime}|${opt.arriveTime}`;
            if (!seenRet.has(k)) {
              seenRet.add(k);
              inOptions.push(opt);
            }
          }
          inOptions = inOptions.sort((a, b) => a.priceTotal - b.priceTotal).slice(0, 6);
        }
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
      setCachedJson(cacheKey, combined, SERP_FLIGHT_TTL);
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
  rate_per_night?: { extracted_lowest?: number; extracted_before_taxes_fees?: number };
  total_rate?: { extracted_lowest?: number; extracted_before_taxes_fees?: number };
  prices?: Array<{ source?: string; rate_per_night?: { extracted_lowest?: number }; link?: string }>;
}

export async function fetchSerpApiHotels(args: {
  query: TripQuery;
  city: string;
  country?: string;
  checkIn: string;
  checkOut: string;
  nights: number;
}): Promise<{ options: LodgingOption[]; sources: SourceLink[] }> {
  const apiKey = getEnv('SERPAPI_KEY');
  if (!apiKey) return { options: [], sources: [] };

  const lang = safeLang(args.query.lang);
  const st = serverT(lang);
  const city = args.city.trim();
  const childrenCount = Math.max(0, args.query.children);
  const cacheKey = `serp:hotel:v2|${city.toLowerCase()}|${args.checkIn}|${args.checkOut}|${args.query.adults}|${childrenCount}|${lang}`;
  const cachedHotels =
    serpHotelCache.get(cacheKey) ||
    (await getCachedJson<{ options: LodgingOption[]; sources: SourceLink[] }>(cacheKey));
  if (cachedHotels) {
    serpHotelCache.set(cacheKey, cachedHotels);
    return cachedHotels;
  }

  const runGoogleHotelsQuery = async (vacationRentals: boolean): Promise<{ props: SerpHotelProp[]; quotaError: boolean }> => {
    const qText = args.country ? `Hotels in ${city}, ${args.country}` : `Hotels in ${city}`;
    const params = new URLSearchParams({
      engine: 'google_hotels',
      q: qText,
      check_in_date: args.checkIn,
      check_out_date: args.checkOut,
      adults: String(Math.max(1, args.query.adults)),
      sort_by: '3',
      currency: 'EUR',
      hl: lang,
      gl: lang === 'en' ? 'gb' : lang,
      api_key: apiKey,
    });
    if (childrenCount > 0) {
      params.set('children', String(childrenCount));
      params.set('children_ages', Array(childrenCount).fill('8').join(','));
    }
    if (vacationRentals) params.set('vacation_rentals', 'true');

    const res = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
      signal: AbortSignal.timeout(15000),
    });
    if (res.status === 429) return { props: [], quotaError: true };
    if (!res.ok) return { props: [], quotaError: false };
    const data = (await res.json()) as {
      error?: string;
      properties?: SerpHotelProp[];
      ads?: SerpHotelProp[];
    };
    if (data.error && /run out of searches|quota|limit/i.test(data.error)) {
      return { props: [], quotaError: true };
    }
    return {
      props: [...(data.properties || []), ...(data.ads || [])],
      quotaError: false,
    };
  };

  try {
    const first = await runGoogleHotelsQuery(false);
    if (first.quotaError) return { options: [], sources: [] };

    const extractPrice = (p: SerpHotelProp): { total: number; perNight: number } | null => {
      const rawTotal =
        p.total_rate?.extracted_lowest || p.total_rate?.extracted_before_taxes_fees || 0;
      const rawNight =
        p.rate_per_night?.extracted_lowest || p.rate_per_night?.extracted_before_taxes_fees || 0;
      if (rawTotal > 0) {
        return {
          total: Math.round(rawTotal),
          perNight: Math.round(rawNight > 0 ? rawNight : rawTotal / Math.max(1, args.nights)),
        };
      }
      if (rawNight > 0) {
        return {
          total: Math.round(rawNight * Math.max(1, args.nights)),
          perNight: Math.round(rawNight),
        };
      }
      return null;
    };

    let rawProps = first.props;
    const pricedCount = rawProps.filter((p) => p.name && extractPrice(p)).length;
    if (pricedCount < 3) {
      const vr = await runGoogleHotelsQuery(true);
      if (!vr.quotaError && vr.props.length > 0) {
        rawProps = [...rawProps, ...vr.props];
      }
    }

    const valid = rawProps
      .map((p) => ({ p, price: p.name ? extractPrice(p) : null }))
      .filter((x): x is { p: SerpHotelProp; price: { total: number; perNight: number } } => x.price !== null)
      .sort((a, b) => a.price.total - b.price.total)
      .slice(0, 10);

    const rooms = Math.max(1, Math.ceil((args.query.adults + childrenCount) / 2));

    const options: LodgingOption[] = valid.map(({ p, price }, idx) => {
      const otaPrices = (p.prices || [])
        .filter((x) => x.source && x.rate_per_night?.extracted_lowest)
        .sort((a, b) => (a.rate_per_night?.extracted_lowest || 99999) - (b.rate_per_night?.extracted_lowest || 99999));
      const bestSource = otaPrices[0]?.source || 'Google Hotels';
      const compared = otaPrices
        .slice(0, 4)
        .map((x) => `${x.source}: ${Math.round(x.rate_per_night!.extracted_lowest!)}€${st.perNightShort}`)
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
      const googleHotelsUrl = buildGoogleHotelsUrl({
        name: p.name!,
        city,
        checkIn: args.checkIn,
        checkOut: args.checkOut,
        adults: args.query.adults,
        children: childrenCount,
        lang,
      });

      const isHostel = /hostel|albergue|ostello/i.test(`${p.type || ''} ${p.name}`);
      const kind = isHostel
        ? st.accommTypes.hostel
        : p.type === 'vacation rental'
          ? st.accommTypes.vacationRental
          : st.accommTypes.hotel;

      return {
        id: `serp-hotel-${city}-${idx}`,
        city,
        name: p.name!,
        kind,
        stars: p.extracted_hotel_class || null,
        area: `${city}${p.reviews ? ` (${st.reviewsWord(p.reviews)})` : ''}`,
        pricePerNight: price.perNight,
        priceTotal: price.total,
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
        googleHotelsUrl,
        notes: compared
          ? `${st.confirmedAvailable} (Google Hotels). ${st.comparedPrefix}: ${compared}.`
          : st.confirmedVia(`${bestSource} / Google Hotels`),
        bookingUrl: otaPrices[0]?.link || bookingSearchUrl,
      };
    });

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
    const result = { options, sources };
    if (options.length > 0) {
      serpHotelCache.set(cacheKey, result);
      setCachedJson(cacheKey, result, SERP_HOTEL_TTL);
    }
    return result;
  } catch {
    return { options: [], sources: [] };
  }
}

/* ------------------------------------------------------------------ */
/* GOOGLE MAPS DIRECTIONS TRANSIT (COMBOIOS + OUTROS AUTOCARROS)      */
/* CP, Rede Expressos, Gipsyy, ALSA, Renfe, Iryo, SNCF, Eurostar,     */
/* Trenitalia, Italo, DB, ÖBB, SBB, National Express, BlaBlaCar Bus   */
/* ------------------------------------------------------------------ */

const CURRENCY_TO_EUR: Record<string, number> = {
  EUR: 1,
  GBP: 1.19,
  USD: 0.92,
  CHF: 1.07,
  PLN: 0.23,
  CZK: 0.04,
  SEK: 0.088,
  DKK: 0.134,
  NOK: 0.085,
  HUF: 0.0025,
  BRL: 0.16,
  JPY: 0.006,
  CAD: 0.66,
};

interface GmapsTransitStop {
  name?: string;
  time?: string;
}

interface GmapsTransitTrip {
  travel_mode?: string;
  title?: string;
  duration?: number;
  formatted_duration?: string;
  icon?: string;
  start_stop?: GmapsTransitStop;
  end_stop?: GmapsTransitStop;
  service_run_by?: { name?: string; link?: string };
}

interface GmapsDirection {
  travel_mode?: string;
  start_time?: string;
  end_time?: string;
  distance?: number;
  duration?: number;
  formatted_duration?: string;
  cost?: number;
  currency?: string;
  trips?: GmapsTransitTrip[];
}

export interface SerpTransitResult {
  options: TransportOption[];
  discoveredOperators: SourceLink[];
  source?: SourceLink;
}

const serpTransitCache = new Map<string, SerpTransitResult>();

const OPERATOR_DIRECT_URLS: Array<{ test: RegExp; url: string; label?: string }> = [
  { test: /comboios de portugal|\bcp\b/i, url: 'https://www.cp.pt/passageiros/pt/comprar-bilhetes', label: 'CP — Comboios de Portugal' },
  { test: /rede expressos/i, url: 'https://rede-expressos.pt/pt/bilhetes', label: 'Rede Expressos' },
  { test: /gipsyy/i, url: 'https://gipsyy.com/pt/', label: 'Gipsyy' },
  { test: /\balsa\b/i, url: 'https://www.alsa.es/', label: 'ALSA' },
  { test: /renfe/i, url: 'https://www.renfe.com/es/pt', label: 'Renfe' },
  { test: /iryo/i, url: 'https://iryo.eu/', label: 'Iryo' },
  { test: /ouigo/i, url: 'https://www.ouigo.com/', label: 'Ouigo' },
  { test: /sncf|tgv/i, url: 'https://www.sncf-connect.com/', label: 'SNCF Connect' },
  { test: /eurostar/i, url: 'https://www.eurostar.com/', label: 'Eurostar' },
  { test: /trenitalia|frecciarossa/i, url: 'https://www.trenitalia.com/', label: 'Trenitalia' },
  { test: /italo/i, url: 'https://www.italotreno.com/', label: 'Italo Treno' },
  { test: /itabus/i, url: 'https://www.itabus.it/', label: 'Itabus' },
  { test: /deutsche bahn|\bdb\b/i, url: 'https://int.bahn.de/en', label: 'Deutsche Bahn' },
  { test: /öbb|oebb|railjet/i, url: 'https://shop.oebbtickets.at/en/ticket', label: 'ÖBB' },
  { test: /\bsbb\b|cff|ffs/i, url: 'https://www.sbb.ch/en', label: 'SBB' },
  { test: /blablacar|blablabus/i, url: 'https://www.blablacar.pt/bus', label: 'BlaBlaCar Bus' },
  { test: /national express/i, url: 'https://www.nationalexpress.com/', label: 'National Express' },
  { test: /citi express/i, url: 'https://www.citiexpress.eu/', label: 'Citi Express' },
  { test: /avanza/i, url: 'https://www.avanzabus.com/', label: 'Avanza Bus' },
  { test: /marinobus/i, url: 'https://www.marinobus.it/', label: 'MarinoBus' },
];

function resolveOperatorBookingUrl(
  operatorName: string,
  rawLink: string | undefined,
  origin: string,
  destination: string
): string {
  for (const entry of OPERATOR_DIRECT_URLS) {
    if (entry.test.test(operatorName)) return entry.url;
  }
  if (rawLink && /^https?:\/\//i.test(rawLink) && !/awin1\.com|doubleclick|googleadservices/i.test(rawLink)) {
    return rawLink;
  }
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&travelmode=transit`;
}

function classifyTransitMode(mainTrip: GmapsTransitTrip): TransportMode {
  const icon = (mainTrip.icon || '').toLowerCase();
  const text = `${mainTrip.service_run_by?.name || ''} ${mainTrip.title || ''}`;

  if (/ferry|boat|ship/i.test(icon) || /\b(ferry|barco|navio|transtejo|atlânticoline)\b/i.test(text)) {
    return 'ferry';
  }

  const isTrainByName =
    /\b(CP|Comboios de Portugal|Renfe|AVE|AVLO|Alvia|Avant|Euromed|IRYO|OUIGO|SNCF|TGV|INOUI|TER|Intercités|Eurostar|Thalys|Trenitalia|Frecciarossa|Frecciargento|Frecciabianca|Italo|ITALO TRENO|Deutsche Bahn|DB|ICE|EC|ÖBB|Railjet|SBB|CFF|FFS|NS|SNCB|NMBS|Comboio|Train|Rail|PKP|ČD|LNER|Avanti|GWR|CrossCountry|ScotRail|Shinkansen|Amtrak)\b/i.test(
      text
    ) || /^(AP|IC|IR|R|U)\s+\d+/i.test((mainTrip.title || '').trim());

  const isBusByName =
    /\b(Rede Expressos|FlixBus|Gipsyy|ALSA|BlaBlaCar|BlaBlaBus|National Express|Megabus|Itabus|MarinoBus|Citi Express|Rodonorte|Eva|Vamus|Avanza|Socibus|Damas|Eurolines|Sindbad|Bus|Coach|Autocarro|Expressos)\b/i.test(
      text
    );

  if (isTrainByName && !isBusByName) return 'comboio';
  if (isBusByName && !isTrainByName) return 'autocarro';
  if (/rail|train|subway|tram/i.test(icon)) return 'comboio';
  if (/bus/i.test(icon)) return 'autocarro';
  return 'outro';
}

function isUrbanOnlyOperator(operatorName: string): boolean {
  return /^(carris|metro de lisboa|stcp|metro do porto|emt madrid|tmb|ratp|tfl|atac|atm milano|bvg)$/i.test(
    operatorName.trim()
  );
}

function parseHmTime(raw: string | undefined): string {
  if (!raw) return '09:00';
  const m24 = raw.match(/\b(\d{1,2}):(\d{2})\b/);
  if (!m24) return '09:00';
  let h = Number(m24[1]);
  const min = Number(m24[2]);
  if (/pm/i.test(raw) && h < 12) h += 12;
  if (/am/i.test(raw) && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function formatSecondsDuration(seconds: number | undefined, fallback?: string): string {
  if (typeof seconds === 'number' && seconds > 0) {
    const mins = Math.round(seconds / 60);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h${m ? ` ${String(m).padStart(2, '0')}m` : ''}`;
  }
  return (fallback || '—').replace(/\bhr\b/gi, 'h').replace(/\bmin\b/gi, 'm');
}

/**
 * Escolhe o timestamp de partida (08:30 UTC) para o Google Maps Directions:
 * - Se a data está nos próximos 12 dias -> consulta na data EXATA (tarifa ao vivo exata).
 * - Se a data está mais longe (> 12 dias) -> o Google Maps GTFS-Fares só publica tarifas ~14 dias à frente,
 *   por isso consulta o mesmo dia da semana nos próximos 4–10 dias como referência real de tarifa e horário!
 */
function pickTransitQueryUnix(targetDate: string): { unix: number; isReferenceFare: boolean; queryDate: string } {
  const today = todayStr();
  const ahead = diffDays(today, targetDate);
  if (ahead >= 0 && ahead <= 12) {
    const dt = new Date(`${targetDate}T08:30:00Z`);
    return { unix: Math.floor(dt.getTime() / 1000), isReferenceFare: false, queryDate: targetDate };
  }
  const targetDow = new Date(`${targetDate}T12:00:00Z`).getUTCDay();
  let refDate = addDays(today, 4);
  for (let offset = 4; offset <= 10; offset++) {
    const cand = addDays(today, offset);
    if (new Date(`${cand}T12:00:00Z`).getUTCDay() === targetDow) {
      refDate = cand;
      break;
    }
  }
  const dt = new Date(`${refDate}T08:30:00Z`);
  return { unix: Math.floor(dt.getTime() / 1000), isReferenceFare: true, queryDate: refDate };
}

async function queryGmapsDirectionsRaw(args: {
  apiKey: string;
  origin: string;
  destination: string;
  unixDep: number;
  prefer?: 'train' | 'bus';
}): Promise<GmapsDirection[]> {
  const params = new URLSearchParams({
    engine: 'google_maps_directions',
    start_addr: args.origin,
    end_addr: args.destination,
    travel_mode: '3',
    time: `depart_at:${args.unixDep}`,
    hl: 'pt',
    gl: 'pt',
    api_key: args.apiKey,
  });
  if (args.prefer) params.set('prefer', args.prefer);

  try {
    const res = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { directions?: GmapsDirection[] };
    return Array.isArray(data.directions) ? data.directions : [];
  } catch {
    return [];
  }
}

export async function fetchSerpApiTransit(args: {
  legIndex: number;
  direction: 'ida' | 'intercidades' | 'volta';
  origin: string;
  destination: string;
  date: string;
  adults: number;
  children: number;
  distanceKm: number | null;
  skipFlixBus?: boolean;
}): Promise<SerpTransitResult> {
  const apiKey = getEnv('SERPAPI_KEY');
  if (!apiKey) return { options: [], discoveredOperators: [] };

  // Não faz sentido procurar comboio/autocarro para distâncias > 1600 km
  if (args.distanceKm != null && args.distanceKm > 1600) {
    return { options: [], discoveredOperators: [] };
  }

  const paxCount = Math.max(1, args.adults + args.children);
  const { unix, isReferenceFare } = pickTransitQueryUnix(args.date);

  // Para tarifas de referência (>12 dias), partilha cache de 7 dias na D1 por dia-da-semana e recalcula total para paxCount!
  const weekday = new Date(`${args.date}T12:00:00Z`).getUTCDay();
  const cacheKey = isReferenceFare
    ? `serp:transit|${args.origin.toLowerCase()}|${args.destination.toLowerCase()}|wd${weekday}|${args.skipFlixBus ? 'nofb' : 'all'}`
    : `serp:transit|${args.origin.toLowerCase()}|${args.destination.toLowerCase()}|${args.date}|${args.skipFlixBus ? 'nofb' : 'all'}`;
  const cached = serpTransitCache.get(cacheKey) || (await getCachedJson<SerpTransitResult>(cacheKey));
  if (cached) {
    serpTransitCache.set(cacheKey, cached);
    return {
      ...cached,
      options: cached.options.map((o, idx) => {
        const perPerson = o.pricePerPerson ?? o.priceTotal;
        const total = Math.round(perPerson * paxCount * 100) / 100;
        const dayDelta = Math.max(0, diffDays(o.date, o.arriveDate));
        const arriveDate = dayDelta > 0 ? addDays(args.date, dayDelta) : args.date;
        return {
          ...o,
          id: `gmaps-${args.legIndex}-${args.date}-${idx}`,
          legIndex: args.legIndex,
          direction: args.direction,
          date: args.date,
          arriveDate,
          priceTotal: total,
          pricePerPerson: perPerson,
        };
      }),
    };
  }

  // 1ª chamada: mista (devolve comboios + autocarros de todas as operadoras numa só pesquisa!)
  const mixedDirs = await queryGmapsDirectionsRaw({
    apiKey,
    origin: args.origin,
    destination: args.destination,
    unixDep: unix,
  });

  const allDirs: GmapsDirection[] = [...mixedDirs];

  // Se não apareceu nenhum comboio com preço na 1ª chamada e a distância é plausível para comboio (<= 1100 km),
  // faz 1 chamada focada em comboios (prefer=train) para garantir que CP / Renfe / SNCF / Trenitalia / Eurostar / DB aparecem!
  const hasPricedTrain = mixedDirs.some((d) => {
    if (typeof d.cost !== 'number' || d.cost <= 0) return false;
    const transitTrips = (d.trips || []).filter((t) => t.travel_mode === 'Transit');
    return transitTrips.some((t) => classifyTransitMode(t) === 'comboio');
  });

  if (!hasPricedTrain && (args.distanceKm == null || args.distanceKm <= 1100)) {
    const trainDirs = await queryGmapsDirectionsRaw({
      apiKey,
      origin: args.origin,
      destination: args.destination,
      unixDep: unix,
      prefer: 'train',
    });
    allDirs.push(...trainDirs);
  }

  // Se não apareceu nenhum autocarro NÃO-FlixBus com preço na 1ª chamada e a rota é <= 750 km,
  // faz 1 chamada focada em autocarros (prefer=bus) para captar Rede Expressos / Gipsyy / ALSA / BlaBlaCar Bus!
  const hasPricedNonFlixBus = allDirs.some((d) => {
    if (typeof d.cost !== 'number' || d.cost <= 0) return false;
    const transitTrips = (d.trips || []).filter((t) => t.travel_mode === 'Transit');
    return transitTrips.some(
      (t) =>
        classifyTransitMode(t) === 'autocarro' &&
        !/flixbus/i.test(t.service_run_by?.name || t.title || '')
    );
  });

  if (!hasPricedNonFlixBus && (args.distanceKm == null || args.distanceKm <= 750)) {
    const busDirs = await queryGmapsDirectionsRaw({
      apiKey,
      origin: args.origin,
      destination: args.destination,
      unixDep: unix,
      prefer: 'bus',
    });
    allDirs.push(...busDirs);
  }

  const options: TransportOption[] = [];
  const discoveredMap = new Map<string, SourceLink>();
  const seenKeys = new Set<string>();

  for (let idx = 0; idx < allDirs.length; idx++) {
    const dir = allDirs[idx];
    const transitTrips = (dir.trips || []).filter((t) => t.travel_mode === 'Transit');
    if (transitTrips.length === 0) continue;

    // Escolhe a etapa principal (maior duração) para identificar operadora e meio de transporte
    const mainTrip = [...transitTrips].sort((a, b) => (b.duration || 0) - (a.duration || 0))[0];
    const rawOpName = (mainTrip.service_run_by?.name || '').trim();
    const tripTitle = (mainTrip.title || '').trim();
    const operatorName = rawOpName || tripTitle.split(' ').slice(0, 2).join(' ') || 'Operadora local';

    if (args.distanceKm != null && args.distanceKm >= 60 && isUrbanOnlyOperator(operatorName)) {
      continue;
    }

    const isFlix = /flixbus|flixtrain/i.test(`${operatorName} ${tripTitle}`);
    if (isFlix && args.skipFlixBus) continue;

    const bookingUrl = resolveOperatorBookingUrl(
      operatorName,
      mainTrip.service_run_by?.link,
      args.origin,
      args.destination
    );

    // Mesmo que o preço seja null, guarda operadoras reais detetadas nesta rota para links diretos
    if (!isFlix && rawOpName) {
      discoveredMap.set(rawOpName.toLowerCase(), { title: rawOpName, url: bookingUrl });
    }

    if (typeof dir.cost !== 'number' || dir.cost <= 0) continue;

    const curr = (dir.currency || 'EUR').toUpperCase();
    const fx = CURRENCY_TO_EUR[curr];
    if (!fx) continue;

    const mode = classifyTransitMode(mainTrip);
    if (mode === 'outro') continue;

    const perPerson = Math.round(dir.cost * fx * 100) / 100;
    const total = Math.round(perPerson * paxCount * 100) / 100;

    const firstTransit = transitTrips[0];
    const lastTransit = transitTrips[transitTrips.length - 1];
    const departTime = parseHmTime(firstTransit.start_stop?.time || dir.start_time);
    const arriveTime = parseHmTime(lastTransit.end_stop?.time || dir.end_time);

    const durSec = dir.duration || mainTrip.duration || 0;
    const depMins = Number(departTime.slice(0, 2)) * 60 + Number(departTime.slice(3, 5));
    const dayOffset = durSec > 0 ? Math.floor((depMins * 60 + durSec) / 86400) : arriveTime < departTime ? 1 : 0;
    const arriveDate = dayOffset > 0 ? addDays(args.date, dayOffset) : args.date;

    const fromStation = firstTransit.start_stop?.name || args.origin;
    const toStation = lastTransit.end_stop?.name || args.destination;

    // Extrai identificador do comboio/serviço (ex: "AP 129", "AVE 03171", "FR 9652", "Eurostar 9055", "208")
    const serviceCode = tripTitle.match(/\b(AP|IC|IR|AVE|AVLO|FR|FA|FB|ICE|EC|TGV|Eurostar|IRYO|OUIGO|Italo)\s*\d+/i)?.[0];
    const providerLabel = serviceCode && !operatorName.includes(serviceCode)
      ? `${operatorName} (${serviceCode})`
      : operatorName;

    const dedupeKey = `${mode}|${operatorName.toLowerCase()}|${departTime}|${arriveTime}|${total}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const transfers = Math.max(0, transitTrips.length - 1);
    const fareNote = isReferenceFare
      ? `Tarifa real de referência (${perPerson.toFixed(2)}€/pessoa × ${paxCount} = ${total.toFixed(2)}€). Confirme o preço final para ${formatDatePt(args.date)} no site da ${operatorName}.`
      : `Tarifa real ${operatorName} (${perPerson.toFixed(2)}€/pessoa × ${paxCount} ${paxCount === 1 ? 'pessoa' : 'pessoas'} = ${total.toFixed(2)}€).`;

    options.push({
      id: `gmaps-${args.legIndex}-${args.date}-${idx}`,
      legIndex: args.legIndex,
      direction: args.direction,
      mode,
      provider: providerLabel,
      from: fromStation,
      to: toStation,
      date: args.date,
      departTime,
      arriveDate,
      arriveTime,
      durationLabel: formatSecondsDuration(durSec, dir.formatted_duration),
      stopsLabel: transfers === 0 ? 'Direto' : `${transfers} transbordo${transfers > 1 ? 's' : ''}`,
      priceTotal: total,
      pricePerPerson: perPerson,
      approximate: isReferenceFare,
      notes: fareNote,
      bookingUrl,
    });
  }

  options.sort((a, b) => a.priceTotal - b.priceTotal);

  const gmapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(args.origin)}&destination=${encodeURIComponent(args.destination)}&travelmode=transit`;
  const result: SerpTransitResult = {
    options: options.slice(0, 10),
    discoveredOperators: Array.from(discoveredMap.values()),
    source:
      options.length > 0
        ? {
            title: `Google Transit (${args.origin} → ${args.destination} · comboios e autocarros)`,
            url: gmapsUrl,
          }
        : undefined,
  };

  serpTransitCache.set(cacheKey, result);
  setCachedJson(cacheKey, result, isReferenceFare ? SERP_TRANSIT_TTL : SERP_FLIGHT_TTL);
  return result;
}
