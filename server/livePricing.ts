import type { TripSearchRequest } from '../src/types/travel.js';

export interface LiveFlightOffer {
  carrierCode: string;
  carrierName: string;
  priceTotal: number;
  currency: string;
  duration: string;
  stops: number;
  cabin: 'ECONOMY' | 'PREMIUM_ECONOMY' | 'BUSINESS';
}

export interface LiveHotelOffer {
  hotelId: string;
  name: string;
  priceTotal: number;
  pricePerNight: number;
  currency: string;
  rating?: string;
}

const IATA_MAP: Record<string, string> = {
  lisboa: 'LIS',
  porto: 'OPO',
  faro: 'FAO',
  funchal: 'FNC',
  'ponta delgada': 'PDL',
  madrid: 'MAD',
  barcelona: 'BCN',
  paris: 'PAR',
  roma: 'ROM',
  florenca: 'FLR',
  veneza: 'VCE',
  londres: 'LON',
  amesterdao: 'AMS',
  toquio: 'TYO',
  'nova iorque': 'NYC',
  milao: 'MIL',
  sevilha: 'SVQ',
};

const CARRIER_NAMES: Record<string, string> = {
  TP: 'TAP Air Portugal',
  FR: 'Ryanair',
  U2: 'EasyJet',
  HV: 'Transavia',
  VY: 'Vueling',
  W6: 'Wizz Air',
  IB: 'Iberia',
  AF: 'Air France',
  BA: 'British Airways',
  AZ: 'ITA Airways',
  KL: 'KLM',
  LH: 'Lufthansa',
  TK: 'Turkish Airlines',
  NH: 'ANA',
  EK: 'Emirates',
  UA: 'United',
  DL: 'Delta Air Lines',
};

export function resolveIataCode(city: string): string | null {
  const norm = city
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  for (const [k, code] of Object.entries(IATA_MAP)) {
    if (norm.includes(k)) return code;
  }
  return null;
}

async function getAmadeusToken(): Promise<string | null> {
  const clientId = process.env.AMADEUS_CLIENT_ID;
  const clientSecret = process.env.AMADEUS_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  const baseUrl =
    process.env.AMADEUS_ENV === 'production'
      ? 'https://api.amadeus.com'
      : 'https://test.api.amadeus.com';

  try {
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
    });
    const res = await fetch(`${baseUrl}/v1/security/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access_token?: string };
    return data.access_token || null;
  } catch {
    return null;
  }
}

export async function fetchAmadeusFlights(
  req: TripSearchRequest
): Promise<LiveFlightOffer[] | null> {
  const token = await getAmadeusToken();
  if (!token) return null;

  const originCode = resolveIataCode(req.origin);
  const destCode = resolveIataCode(req.mainDestination);
  if (!originCode || !destCode) return null;

  const departureDate =
    req.dateMode === 'specific' && req.departureDate
      ? req.departureDate
      : new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  const adults = Math.max(1, req.travelers.filter((t) => t.age >= 12).length);
  const children = req.travelers.filter((t) => t.age >= 2 && t.age < 12).length;
  const infants = req.travelers.filter((t) => t.age < 2).length;

  const baseUrl =
    process.env.AMADEUS_ENV === 'production'
      ? 'https://api.amadeus.com'
      : 'https://test.api.amadeus.com';

  try {
    const params = new URLSearchParams({
      originLocationCode: originCode,
      destinationLocationCode: destCode,
      departureDate,
      adults: String(adults),
      currencyCode: 'EUR',
      max: '12',
    });
    if (children > 0) params.set('children', String(children));
    if (infants > 0) params.set('infants', String(infants));
    if (req.dateMode === 'specific' && req.returnDate) {
      params.set('returnDate', req.returnDate);
    }

    const res = await fetch(`${baseUrl}/v2/shopping/flight-offers?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      data?: Array<{
        price?: { total?: string; currency?: string };
        itineraries?: Array<{ duration?: string; segments?: Array<{ carrierCode?: string }> }>;
        travelerPricings?: Array<{ fareDetailsBySegment?: Array<{ cabin?: string }> }>;
      }>;
    };

    if (!json.data || json.data.length === 0) return null;

    return json.data.map((offer) => {
      const segs = offer.itineraries?.[0]?.segments || [];
      const code = segs[0]?.carrierCode || 'TP';
      const cabinRaw = offer.travelerPricings?.[0]?.fareDetailsBySegment?.[0]?.cabin;
      const cabin: LiveFlightOffer['cabin'] =
        cabinRaw === 'BUSINESS' || cabinRaw === 'FIRST'
          ? 'BUSINESS'
          : cabinRaw === 'PREMIUM_ECONOMY'
            ? 'PREMIUM_ECONOMY'
            : 'ECONOMY';

      return {
        carrierCode: code,
        carrierName: CARRIER_NAMES[code] || code,
        priceTotal: Math.round(Number(offer.price?.total || 0)),
        currency: offer.price?.currency || 'EUR',
        duration: (offer.itineraries?.[0]?.duration || 'PT2H30M')
          .replace('PT', '')
          .toLowerCase(),
        stops: Math.max(0, segs.length - 1),
        cabin,
      };
    });
  } catch {
    return null;
  }
}

export async function fetchAmadeusHotels(
  city: string,
  nights: number,
  req: TripSearchRequest
): Promise<LiveHotelOffer[] | null> {
  const token = await getAmadeusToken();
  if (!token) return null;

  const cityCode = resolveIataCode(city);
  if (!cityCode) return null;

  const baseUrl =
    process.env.AMADEUS_ENV === 'production'
      ? 'https://api.amadeus.com'
      : 'https://test.api.amadeus.com';

  try {
    const listRes = await fetch(
      `${baseUrl}/v1/reference-data/locations/hotels/by-city?cityCode=${cityCode}&radius=10&radiusUnit=KM`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!listRes.ok) return null;
    const listJson = (await listRes.json()) as {
      data?: Array<{ hotelId?: string; name?: string }>;
    };
    const hotelIds = (listJson.data || [])
      .map((h) => h.hotelId)
      .filter((id): id is string => Boolean(id))
      .slice(0, 15);

    if (hotelIds.length === 0) return null;

    const checkInDate =
      req.dateMode === 'specific' && req.departureDate
        ? req.departureDate
        : new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const checkOutDate =
      req.dateMode === 'specific' && req.returnDate
        ? req.returnDate
        : new Date(new Date(checkInDate).getTime() + nights * 86400000)
            .toISOString()
            .slice(0, 10);

    const adults = Math.max(1, req.travelers.filter((t) => t.age >= 18).length);
    const offersParams = new URLSearchParams({
      hotelIds: hotelIds.join(','),
      adults: String(adults),
      checkInDate,
      checkOutDate,
      currency: 'EUR',
    });

    const offersRes = await fetch(
      `${baseUrl}/v3/shopping/hotel-offers?${offersParams.toString()}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!offersRes.ok) return null;

    const offersJson = (await offersRes.json()) as {
      data?: Array<{
        hotel?: { hotelId?: string; name?: string; rating?: string };
        offers?: Array<{ price?: { total?: string; currency?: string } }>;
      }>;
    };

    const results: LiveHotelOffer[] = [];
    for (const item of offersJson.data || []) {
      const total = Number(item.offers?.[0]?.price?.total || 0);
      if (total > 0 && item.hotel?.name) {
        results.push({
          hotelId: item.hotel.hotelId || '',
          name: item.hotel.name,
          priceTotal: Math.round(total),
          pricePerNight: Math.round(total / Math.max(1, nights)),
          currency: item.offers?.[0]?.price?.currency || 'EUR',
          rating: item.hotel.rating,
        });
      }
    }

    return results.sort((a, b) => a.priceTotal - b.priceTotal);
  } catch {
    return null;
  }
}
