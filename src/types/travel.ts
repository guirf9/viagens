export type DateMode = 'specific' | 'flexible';

export type FlexiblePreference = 'any' | 'weekend' | 'midweek';

export interface Traveler {
  id: string;
  age: number;
}

export interface AdditionalCity {
  id: string;
  city: string;
  nights: number;
}

export interface TripSearchRequest {
  dateMode: DateMode;
  departureDate: string;
  returnDate: string;
  flexibleMonth: string;
  flexibleNights: number;
  flexiblePreference: FlexiblePreference;
  origin: string;
  mainDestination: string;
  staySamePlace: boolean;
  additionalCities: AdditionalCity[];
  travelers: Traveler[];
  refinementPrompt?: string;
}

export type PriceTierId = 'economica' | 'regular' | 'classe';

export interface TransportLeg {
  legType: 'ida' | 'intercidades' | 'regresso';
  from: string;
  to: string;
  mode: string;
  provider: string;
  classLabel: string;
  duration: string;
  scheduleHint: string;
  price: number;
  notes: string;
}

export interface AccommodationStay {
  city: string;
  nights: number;
  hotelName: string;
  categoryLabel: string;
  zone: string;
  boardType: string;
  roomSetup: string;
  pricePerNight: number;
  totalPrice: number;
  highlights: string[];
}

export interface CategoryPlan {
  id: PriceTierId;
  name: 'Económica' | 'Regular' | 'Classe';
  tagline: string;
  badge: string;
  totalPrice: number;
  pricePerPerson: number;
  transportTotal: number;
  accommodationTotal: number;
  transports: TransportLeg[];
  accommodations: AccommodationStay[];
  aiTip: string;
  includedPerks: string[];
}

export interface TransportComparisonOption {
  provider: string;
  mode: string;
  duration: string;
  stopsLabel: string;
  estimatedRoundTripPrice: number;
  recommendedFor: PriceTierId;
  isLivePrice: boolean;
}

export interface TripPlanResponse {
  generatedBy: 'gemini-ai' | 'amadeus-live' | 'rota-ai-engine';
  livePricingActive: boolean;
  transportComparisons: TransportComparisonOption[];
  summary: {
    routeLabel: string;
    totalNights: number;
    datesLabel: string;
    travelersCount: number;
    ageBreakdown: string;
    stayModeLabel: string;
    aiReasoning: string;
  };
  categories: CategoryPlan[];
}
