export type CabinClass = 'economy' | 'premium' | 'business' | 'first';
export type LodgingTier = 'budget' | 'midrange' | 'luxury';

export interface FlightSearchParams {
  origin: string;
  destination: string;
  departureDate: string; // YYYY-MM-DD
  returnDate?: string; // YYYY-MM-DD (optional => one-way)
  adults: number;
  children: number;
  infantsInSeat: number;
  infantsOnLap: number;
  cabin: CabinClass;
  currency: string;
  lang: string;
  maxResults: number;
}

export interface FlightOffer {
  airline: string;
  originAirport: string;
  destinationAirport: string;
  departureDate: string;
  departureTime: string; // HH:MM
  arrivalDate: string;
  arrivalTime: string; // HH:MM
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

export interface FlightSearchResponse {
  ok: true;
  cached: boolean;
  source: 'google_flights_live';
  query: FlightSearchParams;
  googleFlightsUrl: string;
  fetchedAt: string;
  flights: FlightOffer[];
}

export interface HotelSearchParams {
  city: string;
  country?: string;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD
  adults: number;
  childrenAges: number[];
  tier: LodgingTier;
  currency: string;
  lang: string;
  maxResults: number;
}

export interface HotelOffer {
  name: string;
  kind: 'hotel' | 'hostel' | 'apartment' | 'bnb' | 'resort';
  stars: number | null;
  rating: number | null; // 0-10 scale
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

export interface HotelSearchResponse {
  ok: true;
  cached: boolean;
  source: 'google_hotels_live';
  query: HotelSearchParams;
  nights: number;
  googleHotelsUrl: string;
  fetchedAt: string;
  hotels: HotelOffer[];
}
