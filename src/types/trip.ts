export type DateMode = 'specific' | 'flexible';

export interface TripQuery {
  origin: string;
  destination: string;
  dateMode: DateMode;
  departureDate: string;
  returnDate: string;
  flexibleMonth: string;
  flexibleNights: number;
  adults: number;
  children: number;
}

export type TransportMode = 'aviao' | 'autocarro' | 'comboio' | 'ferry' | 'outro';

export interface TransportOption {
  id: string;
  direction: 'ida' | 'volta';
  mode: TransportMode;
  provider: string;
  from: string;
  to: string;
  /** Data de partida (YYYY-MM-DD) */
  date: string;
  departTime: string;
  /** Data de chegada (YYYY-MM-DD) – pode ser o dia seguinte (autocarro noturno) */
  arriveDate: string;
  arriveTime: string;
  durationLabel: string;
  stopsLabel: string;
  /** Preço total para todo o grupo, em EUR */
  priceTotal: number;
  /** Preço por pessoa, em EUR */
  pricePerPerson?: number;
  /** true quando horário/preço são aproximados e devem ser confirmados no site */
  approximate: boolean;
  notes?: string;
  bookingUrl: string;
  compareUrl?: string;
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

export interface TransportSearchResult extends SearchMeta {
  /** Noites da viagem em datas flexíveis (ou calculadas nas datas exatas) */
  nights: number;
  options: TransportOption[];
  extraOperators?: SourceLink[];
}

export interface LodgingOption {
  id: string;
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
  directHotelUrl?: string;
  bookingUrl: string;
}

export interface LodgingSearchRequest {
  query: TripQuery;
  outbound: TransportOption;
  inbound: TransportOption;
}

export interface LodgingSearchResult extends SearchMeta {
  checkIn: string;
  checkOut: string;
  nights: number;
  roomsCount: number;
  options: LodgingOption[];
  extraPlatforms?: SourceLink[];
}

export interface GuideRequest extends LodgingSearchRequest {
  lodging: LodgingOption;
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
  items: GuideItem[];
}

export interface GuideAttraction {
  name: string;
  description: string;
  category?: string;
  distanceKm?: number;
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
  tips: string[];
  warnings: string[];
  bookingLinks: SourceLink[];
  source: DataSource;
  sourceNote: string;
  costs: { transport: number; lodging: number | null };
}
