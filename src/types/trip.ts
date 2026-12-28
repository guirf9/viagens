export type DateMode = 'specific' | 'flexible';
export type TripType = 'roundtrip' | 'oneway' | 'multicity';
export type LodgingTier = 'budget' | 'midrange' | 'luxury';
export type AppLanguage = 'pt' | 'en' | 'es' | 'fr' | 'de';
export type AppCurrency = 'EUR' | 'USD' | 'GBP' | 'CHF' | 'BRL';

export interface TripStop {
  id: string;
  city: string;
  nights: number;
}

export interface TripQuery {
  tripType: TripType;
  origin: string;
  destination: string;
  /** Quando verdadeiro, explora todos os destinos ordenados por preço crescente a partir da origem */
  exploreAll?: boolean;
  /** Usado quando tripType === 'multicity' (2 ou mais cidades em sequência) */
  stops: TripStop[];
  dateMode: DateMode;
  departureDate: string;
  returnDate: string;
  flexibleMonth: string;
  /** Mês de volta opcional em viagens de ida e volta com datas flexíveis (por omissão igual a flexibleMonth) */
  flexibleReturnMonth?: string;
  flexibleNights: number;
  /** Noites de alojamento pretendidas no destino em viagens apenas de ida */
  stayNights?: number;
  adults: number;
  children: number;
  /** Idades exatas de cada criança (0 a 17 anos) — altera preços em companhias aéreas, autocarros e alojamentos */
  childAges?: number[];
  lang?: AppLanguage;
}

export type TransportMode = 'aviao' | 'autocarro' | 'comboio' | 'ferry' | 'outro';

export interface TransportSegment {
  provider: string;
  flightNumber?: string;
  from: string;
  to: string;
  date: string;
  departTime: string;
  arriveDate: string;
  arriveTime: string;
  priceTotal: number;
  pricePerPerson: number;
  bookingUrl: string;
}

export interface TransportOption {
  id: string;
  legIndex: number;
  direction: 'ida' | 'intercidades' | 'volta';
  mode: TransportMode;
  provider: string;
  from: string;
  to: string;
  date: string;
  departTime: string;
  arriveDate: string;
  arriveTime: string;
  durationLabel: string;
  stopsLabel: string;
  priceTotal: number;
  pricePerPerson?: number;
  approximate: boolean;
  notes?: string;
  bookingUrl: string;
  compareUrl?: string;
  /** Quando a opção combina 2 voos separados (ex.: Ryanair LIS → MLA + MLA → ZAG) */
  segments?: TransportSegment[];
}

export type DataSource = 'online';

export interface SourceLink {
  title: string;
  url: string;
}

export interface SearchMeta {
  source: DataSource;
  note: string;
  sources: SourceLink[];
}

export interface TransportLegGroup {
  legIndex: number;
  direction: 'ida' | 'intercidades' | 'volta';
  label: string;
  from: string;
  to: string;
  targetDate: string;
  options: TransportOption[];
  extraOperators: SourceLink[];
}

export interface FlexibleDateWindow {
  departureDate: string;
  returnDate?: string;
  nights: number;
  minTotalPrice: number;
  minPricePerPerson: number;
  cheapestMode: TransportMode;
  cheapestProvider: string;
  modesAvailable: TransportMode[];
  bestOptionIds: Record<number, string>;
}

export interface TransportSearchResult extends SearchMeta {
  nights: number;
  legs: TransportLegGroup[];
  options: TransportOption[];
  extraOperators?: SourceLink[];
  /** Em datas flexíveis: combinações de datas mais baratas calculadas no mês escolhido para o nº de noites */
  flexibleWindows?: FlexibleDateWindow[];
}

export interface LodgingOption {
  id: string;
  city: string;
  name: string;
  kind: string;
  stars: number | null;
  area: string;
  pricePerNight: number | null;
  priceTotal: number | null;
  checkInTime: string;
  checkOutTime: string;
  rating: number | null;
  notes?: string;
  approximate: boolean;
  availableConfirmed?: boolean;
  roomsCount?: number;
  providerName?: string;
  imageUrl?: string;
  lat?: number;
  lon?: number;
  directHotelUrl?: string;
  googleHotelsUrl?: string;
  bookingUrl: string;
}

export interface LodgingCityGroup {
  city: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  centerLat?: number;
  centerLon?: number;
  options: LodgingOption[];
  extraPlatforms: SourceLink[];
}

export interface LodgingSearchRequest {
  query: TripQuery;
  selectedTransports: TransportOption[];
  tier?: LodgingTier;
  /** Datas resolvidas caso o utilizador avance sem escolher transporte (ex.: janela flexível) */
  dateOverride?: { departureDate: string; returnDate?: string };
}

export interface LodgingSearchResult extends SearchMeta {
  roomsCount: number;
  tier?: LodgingTier;
  cities: LodgingCityGroup[];
}

export interface GuideRequest {
  query: TripQuery;
  selectedTransports: TransportOption[];
  selectedLodgings: LodgingOption[];
  dateOverride?: { departureDate: string; returnDate?: string };
}

export type GuideItemKind = 'transporte' | 'alojamento' | 'atividade' | 'refeicao' | 'aviso';

export interface GuideItem {
  time: string;
  kind: GuideItemKind;
  title: string;
  details?: string;
}

export interface GuideDay {
  date: string;
  heading: string;
  city?: string;
  items: GuideItem[];
}

export interface GuideAttraction {
  city?: string;
  name: string;
  description: string;
  category?: string;
  distanceKm?: number;
}

export type GuideExtraKind = 'atividades' | 'seguro' | 'esim' | 'transfer';

export interface GuideExtra {
  kind: GuideExtraKind;
  badge?: string;
  promoCode?: string;
  title: string;
  description: string;
  ctaLabel: string;
  partner: string;
  city?: string;
  url: string;
  /** Segundo botão/link opcional no mesmo cartão (ex.: Airalo ao lado da Yesim no cartão eSIM) */
  secondaryCta?: {
    ctaLabel: string;
    partner: string;
    url: string;
  };
}

export interface TripGuide {
  title: string;
  subtitle: string;
  cityOverview: string;
  gettingAround?: string;
  foodAndDrink?: string;
  summaryLines: string[];
  days: GuideDay[];
  attractions: GuideAttraction[];
  extras?: GuideExtra[];
  tips: string[];
  warnings: string[];
  bookingLinks: SourceLink[];
  source: DataSource;
  sourceNote: string;
  costs: { transport: number | null; lodging: number | null };
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
}

export interface SavedFavoriteTrip {
  id: string;
  createdAt: string;
  title: string;
  routeLabel: string;
  datesLabel: string;
  totalPrice: number;
  query: TripQuery;
  selectedTransports: TransportOption[];
  selectedLodgings: LodgingOption[];
  guide: TripGuide;
}

export interface SupportMessagePayload {
  name: string;
  email: string;
  category: string;
  subject: string;
  message: string;
  lang?: AppLanguage;
}

export interface StoredSupportMessage extends SupportMessagePayload {
  id: string;
  emailed: boolean;
  createdAt: string;
}

export interface StoredAffiliateClick {
  id: string;
  partner: string;
  category: string;
  city: string;
  targetHost: string;
  lang: string;
  createdAt: string;
}

export interface AffiliateStatsSummary {
  totalClicks: number;
  byPartner: Array<{ partner: string; clicks: number }>;
  byCategory: Array<{ category: string; clicks: number }>;
}

export interface ExploreCityDeal {
  city: string;
  iata: string;
  countryCode: string;
  countryName: string;
  priceTotal: number;
  pricePerPerson?: number;
  direct: boolean;
  transfers: number;
  airline: string;
  departureDate: string;
  returnDate?: string;
  imageUrl?: string;
  mode: TransportMode;
}

export interface ExploreCountryDeal {
  countryCode: string;
  countryName: string;
  minPriceTotal: number;
  minPricePerPerson?: number;
  direct: boolean;
  hasDirect: boolean;
  cheapestCity: string;
  cheapestIata: string;
  cheapestAirline: string;
  departureDate: string;
  returnDate?: string;
  imageUrl?: string;
  citiesCount: number;
  cities: ExploreCityDeal[];
}

export interface ExploreSearchResult extends SearchMeta {
  origin: string;
  originIata: string;
  originAirportLabel: string;
  isOneWay: boolean;
  nights: number;
  countries: ExploreCountryDeal[];
  cities: ExploreCityDeal[];
}

export interface PdfNotifyPayload {
  filename: string;
  pdfBase64: string;
  title: string;
  subtitle: string;
  routeLabel?: string;
  totalPrice?: number;
  userEmail?: string;
  userName?: string;
  lang?: AppLanguage;
}
