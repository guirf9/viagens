import type { LodgingOption, SourceLink, TransportOption, TripQuery } from '../src/types/trip.js';
import { addDays, diffDays, todayStr } from '../src/utils/dates.js';
import { iataFor, lodgingLink, transportLinks } from './links.js';

export function serpApiConfigured(): boolean {
  return Boolean(process.env.SERPAPI_KEY);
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
}

export async function fetchSerpApiFlights(
  query: TripQuery,
  direction: 'ida' | 'volta',
  date: string
): Promise<TransportOption[]> {
  const apiKey = process.env.SERPAPI_KEY;
  if (!apiKey) return [];

  const fromCity = direction === 'ida' ? query.origin.trim() : query.destination.trim();
  const toCity = direction === 'ida' ? query.destination.trim() : query.origin.trim();
  const depIata = iataFor(fromCity);
  const arrIata = iataFor(toCity);
  if (!depIata || !arrIata || depIata === arrIata) return [];

  const params = new URLSearchParams({
    engine: 'google_flights',
    departure_id: depIata,
    arrival_id: arrIata,
    outbound_date: date,
    type: '2', // one way
    adults: String(Math.max(1, query.adults)),
    children: String(Math.max(0, query.children)),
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
    const all = [...(data.best_flights || []), ...(data.other_flights || [])]
      .filter((f) => typeof f.price === 'number' && f.price > 0 && f.flights && f.flights.length > 0)
      .sort((a, b) => (a.price || 0) - (b.price || 0))
      .slice(0, 6);

    const paxCount = Math.max(1, query.adults + query.children);

    return all.map((offer, idx) => {
      const legs = offer.flights!;
      const first = legs[0];
      const last = legs[legs.length - 1];
      const depTimeStr = (first.departure_airport?.time || `${date} 08:00`).split(' ');
      const arrTimeStr = (last.arrival_airport?.time || `${date} 10:00`).split(' ');
      const depDate = depTimeStr[0] || date;
      const depTime = (depTimeStr[1] || '08:00').slice(0, 5);
      const arrDate = arrTimeStr[0] || depDate;
      const arrTime = (arrTimeStr[1] || '10:00').slice(0, 5);
      const durMin = offer.total_duration || 120;
      const h = Math.floor(durMin / 60);
      const m = durMin % 60;
      const airline = first.airline || 'Companhia Aérea';
      const flightNum = first.flight_number ? ` (${first.flight_number})` : '';
      const links = transportLinks(
        { mode: 'aviao', provider: airline, from: fromCity, to: toCity, date: depDate },
        query
      );

      // Google Flights prices returned by SerpApi with adults+children are total for all passengers
      const total = Math.round(offer.price! * 100) / 100;
      const perPerson = Math.round((total / paxCount) * 100) / 100;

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
        priceTotal: total,
        pricePerPerson: perPerson,
        approximate: false,
        notes: `Tarifa real Google Voos: ${perPerson.toFixed(2)} EUR/pessoa · ${total.toFixed(2)} EUR total (${paxCount} ${paxCount === 1 ? 'passageiro' : 'passageiros'}).`,
        bookingUrl: links.bookingUrl,
        compareUrl: links.compareUrl,
      };
    });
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
  const params = new URLSearchParams({
    engine: 'google_hotels',
    q: `alojamento ${city}`,
    check_in_date: args.checkIn,
    check_out_date: args.checkOut,
    adults: String(Math.max(1, args.query.adults)),
    children: String(Math.max(0, args.query.children)),
    sort_by: '3', // Lowest price
    currency: 'EUR',
    hl: 'pt',
    gl: 'pt',
    api_key: apiKey,
  });

  try {
    const res = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
      signal: AbortSignal.timeout(15000),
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
    return { options, sources };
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
