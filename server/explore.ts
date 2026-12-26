import type {
  AppLanguage,
  ExploreCityDeal,
  ExploreCountryDeal,
  ExploreSearchResult,
  SourceLink,
  TripQuery,
} from '../src/types/trip.js';
import { addDays, diffDays, resolveFlexibleMonthBounds, todayStr } from '../src/utils/dates.js';
import { localizeCityName } from '../src/utils/localizeDynamic.js';
import {
  classifyQueryTravelers,
  computeAirlineUnitGroupPrice,
  computeRyanairGroupPrice,
} from '../src/utils/travelers.js';
import { getCachedJson, setCachedJson } from './cache.js';
import { getEnv } from './env.js';
import { geocodeCity } from './geo.js';
import { googleHl, safeLang } from './i18n.js';
import { resolveGlobalIata } from './links.js';

const UA = { 'User-Agent': 'FairTryp/1.0 (https://fairtryp.com)' };
const EXPLORE_TTL_SECONDS = 4 * 60 * 60; // 4 horas em Cloudflare D1
const PHOTO_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 dias em Cloudflare D1

const LOCALE_FOR_REGION: Record<AppLanguage, string> = {
  pt: 'pt-PT',
  en: 'en-GB',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
};

const RYANAIR_GROUP_CODES = new Set(['FR', 'RK', 'MW', 'RR', 'LW']);

const AIRLINE_LABELS: Record<string, string> = {
  FR: 'Ryanair',
  RK: 'Ryanair',
  MW: 'Malta Air',
  RR: 'Buzz',
  LW: 'Lauda',
  U2: 'easyJet',
  EC: 'easyJet',
  DS: 'easyJet',
  TP: 'TAP Air Portugal',
  VY: 'Vueling',
  W6: 'Wizz Air',
  W4: 'Wizz Air',
  W9: 'Wizz Air',
  HV: 'Transavia',
  TO: 'Transavia',
  V7: 'Volotea',
  IB: 'Iberia',
  I2: 'Iberia Express',
  UX: 'Air Europa',
  AF: 'Air France',
  KL: 'KLM',
  LH: 'Lufthansa',
  LX: 'SWISS',
  OS: 'Austrian',
  SN: 'Brussels Airlines',
  EW: 'Eurowings',
  AZ: 'ITA Airways',
  BA: 'British Airways',
  EI: 'Aer Lingus',
  A3: 'Aegean',
  LO: 'LOT',
  SK: 'SAS',
  AY: 'Finnair',
  DY: 'Norwegian',
  D8: 'Norwegian',
  OU: 'Croatia Airlines',
  JU: 'Air Serbia',
  KM: 'KM Malta Airlines',
  BT: 'airBaltic',
  FI: 'Icelandair',
  PC: 'Pegasus',
  TK: 'Turkish Airlines',
  EK: 'Emirates',
  QR: 'Qatar Airways',
  AT: 'Royal Air Maroc',
  S4: 'Azores Airlines',
  DL: 'Delta',
  UA: 'United',
  AA: 'American Airlines',
  AC: 'Air Canada',
  LA: 'LATAM',
  AD: 'Azul',
  NT: 'Binter Canarias',
  LS: 'Jet2',
  RO: 'TAROM',
};

interface KnownPlaceMeta {
  cityPt: string;
  cc: string;
  wikiTitle: string;
}

/** Catálogo rápido de destinos mundiais (código IATA cidade/aeroporto -> nome PT, país ISO-2, título Wikipédia fotogénico) */
const KNOWN_IATA_PLACES: Record<string, KnownPlaceMeta> = {
  // Portugal
  LIS: { cityPt: 'Lisboa', cc: 'PT', wikiTitle: 'Lisbon' },
  OPO: { cityPt: 'Porto', cc: 'PT', wikiTitle: 'Porto' },
  FAO: { cityPt: 'Faro', cc: 'PT', wikiTitle: 'Faro, Portugal' },
  FNC: { cityPt: 'Funchal', cc: 'PT', wikiTitle: 'Funchal' },
  PDL: { cityPt: 'Ponta Delgada', cc: 'PT', wikiTitle: 'Ponta Delgada' },
  TER: { cityPt: 'Ilha Terceira', cc: 'PT', wikiTitle: 'Angra do Heroísmo' },
  PXO: { cityPt: 'Porto Santo', cc: 'PT', wikiTitle: 'Porto Santo Island' },
  // Espanha
  MAD: { cityPt: 'Madrid', cc: 'ES', wikiTitle: 'Madrid' },
  BCN: { cityPt: 'Barcelona', cc: 'ES', wikiTitle: 'Barcelona' },
  SVQ: { cityPt: 'Sevilha', cc: 'ES', wikiTitle: 'Seville' },
  AGP: { cityPt: 'Málaga', cc: 'ES', wikiTitle: 'Málaga' },
  VLC: { cityPt: 'Valência', cc: 'ES', wikiTitle: 'Valencia' },
  ALC: { cityPt: 'Alicante', cc: 'ES', wikiTitle: 'Alicante' },
  BIO: { cityPt: 'Bilbau', cc: 'ES', wikiTitle: 'Bilbao' },
  PMI: { cityPt: 'Palma de Maiorca', cc: 'ES', wikiTitle: 'Palma de Mallorca' },
  IBZ: { cityPt: 'Ibiza', cc: 'ES', wikiTitle: 'Ibiza' },
  MAH: { cityPt: 'Menorca', cc: 'ES', wikiTitle: 'Menorca' },
  TFS: { cityPt: 'Tenerife', cc: 'ES', wikiTitle: 'Tenerife' },
  TFN: { cityPt: 'Tenerife', cc: 'ES', wikiTitle: 'Tenerife' },
  LPA: { cityPt: 'Gran Canária', cc: 'ES', wikiTitle: 'Las Palmas' },
  ACE: { cityPt: 'Lanzarote', cc: 'ES', wikiTitle: 'Lanzarote' },
  FUE: { cityPt: 'Fuerteventura', cc: 'ES', wikiTitle: 'Fuerteventura' },
  SCQ: { cityPt: 'Santiago de Compostela', cc: 'ES', wikiTitle: 'Santiago de Compostela' },
  VGO: { cityPt: 'Vigo', cc: 'ES', wikiTitle: 'Vigo' },
  GRX: { cityPt: 'Granada', cc: 'ES', wikiTitle: 'Alhambra' },
  // Reino Unido & Irlanda
  LON: { cityPt: 'Londres', cc: 'GB', wikiTitle: 'London' },
  STN: { cityPt: 'Londres', cc: 'GB', wikiTitle: 'London' },
  LGW: { cityPt: 'Londres', cc: 'GB', wikiTitle: 'London' },
  LTN: { cityPt: 'Londres', cc: 'GB', wikiTitle: 'London' },
  LHR: { cityPt: 'Londres', cc: 'GB', wikiTitle: 'London' },
  MAN: { cityPt: 'Manchester', cc: 'GB', wikiTitle: 'Manchester' },
  EDI: { cityPt: 'Edimburgo', cc: 'GB', wikiTitle: 'Edinburgh' },
  BRS: { cityPt: 'Bristol', cc: 'GB', wikiTitle: 'Bristol' },
  BHX: { cityPt: 'Birmingham', cc: 'GB', wikiTitle: 'Birmingham' },
  GLA: { cityPt: 'Glasgow', cc: 'GB', wikiTitle: 'Glasgow' },
  LPL: { cityPt: 'Liverpool', cc: 'GB', wikiTitle: 'Liverpool' },
  BFS: { cityPt: 'Belfast', cc: 'GB', wikiTitle: 'Belfast' },
  DUB: { cityPt: 'Dublin', cc: 'IE', wikiTitle: 'Dublin' },
  ORK: { cityPt: 'Cork', cc: 'IE', wikiTitle: 'Cork (city)' },
  SNN: { cityPt: 'Shannon', cc: 'IE', wikiTitle: 'Cliffs of Moher' },
  // França
  PAR: { cityPt: 'Paris', cc: 'FR', wikiTitle: 'Paris' },
  BVA: { cityPt: 'Paris', cc: 'FR', wikiTitle: 'Paris' },
  ORY: { cityPt: 'Paris', cc: 'FR', wikiTitle: 'Paris' },
  CDG: { cityPt: 'Paris', cc: 'FR', wikiTitle: 'Paris' },
  MRS: { cityPt: 'Marselha', cc: 'FR', wikiTitle: 'Marseille' },
  NCE: { cityPt: 'Nice', cc: 'FR', wikiTitle: 'Nice' },
  LYS: { cityPt: 'Lyon', cc: 'FR', wikiTitle: 'Lyon' },
  TLS: { cityPt: 'Toulouse', cc: 'FR', wikiTitle: 'Toulouse' },
  BOD: { cityPt: 'Bordéus', cc: 'FR', wikiTitle: 'Bordeaux' },
  NTE: { cityPt: 'Nantes', cc: 'FR', wikiTitle: 'Nantes' },
  SXB: { cityPt: 'Estrasburgo', cc: 'FR', wikiTitle: 'Strasbourg' },
  // Bélgica, Países Baixos & Luxemburgo
  BRU: { cityPt: 'Bruxelas', cc: 'BE', wikiTitle: 'Brussels' },
  CRL: { cityPt: 'Bruxelas', cc: 'BE', wikiTitle: 'Brussels' },
  AMS: { cityPt: 'Amesterdão', cc: 'NL', wikiTitle: 'Amsterdam' },
  EIN: { cityPt: 'Eindhoven', cc: 'NL', wikiTitle: 'Amsterdam' },
  RTM: { cityPt: 'Roterdão', cc: 'NL', wikiTitle: 'Rotterdam' },
  LUX: { cityPt: 'Luxemburgo', cc: 'LU', wikiTitle: 'Luxembourg City' },
  // Itália
  ROM: { cityPt: 'Roma', cc: 'IT', wikiTitle: 'Rome' },
  FCO: { cityPt: 'Roma', cc: 'IT', wikiTitle: 'Rome' },
  CIA: { cityPt: 'Roma', cc: 'IT', wikiTitle: 'Rome' },
  MIL: { cityPt: 'Milão', cc: 'IT', wikiTitle: 'Milan' },
  BGY: { cityPt: 'Milão', cc: 'IT', wikiTitle: 'Milan' },
  MXP: { cityPt: 'Milão', cc: 'IT', wikiTitle: 'Milan' },
  LIN: { cityPt: 'Milão', cc: 'IT', wikiTitle: 'Milan' },
  VCE: { cityPt: 'Veneza', cc: 'IT', wikiTitle: 'Venice' },
  TSF: { cityPt: 'Veneza', cc: 'IT', wikiTitle: 'Venice' },
  BLQ: { cityPt: 'Bolonha', cc: 'IT', wikiTitle: 'Bologna' },
  NAP: { cityPt: 'Nápoles', cc: 'IT', wikiTitle: 'Naples' },
  PSA: { cityPt: 'Pisa', cc: 'IT', wikiTitle: 'Pisa' },
  FLR: { cityPt: 'Florença', cc: 'IT', wikiTitle: 'Florence' },
  TRN: { cityPt: 'Turim', cc: 'IT', wikiTitle: 'Turin' },
  PMO: { cityPt: 'Palermo', cc: 'IT', wikiTitle: 'Palermo' },
  CTA: { cityPt: 'Catânia', cc: 'IT', wikiTitle: 'Catania' },
  BRI: { cityPt: 'Bari', cc: 'IT', wikiTitle: 'Bari' },
  CAG: { cityPt: 'Cagliari', cc: 'IT', wikiTitle: 'Cagliari' },
  VRN: { cityPt: 'Verona', cc: 'IT', wikiTitle: 'Verona' },
  // Alemanha, Suíça & Áustria
  BER: { cityPt: 'Berlim', cc: 'DE', wikiTitle: 'Berlin' },
  FRA: { cityPt: 'Frankfurt', cc: 'DE', wikiTitle: 'Frankfurt' },
  HHN: { cityPt: 'Frankfurt', cc: 'DE', wikiTitle: 'Frankfurt' },
  MUC: { cityPt: 'Munique', cc: 'DE', wikiTitle: 'Munich' },
  FMM: { cityPt: 'Munique', cc: 'DE', wikiTitle: 'Munich' },
  CGN: { cityPt: 'Colónia', cc: 'DE', wikiTitle: 'Cologne' },
  DUS: { cityPt: 'Düsseldorf', cc: 'DE', wikiTitle: 'Düsseldorf' },
  NRN: { cityPt: 'Düsseldorf', cc: 'DE', wikiTitle: 'Düsseldorf' },
  HAM: { cityPt: 'Hamburgo', cc: 'DE', wikiTitle: 'Hamburg' },
  STR: { cityPt: 'Estugarda', cc: 'DE', wikiTitle: 'Stuttgart' },
  NUE: { cityPt: 'Nuremberga', cc: 'DE', wikiTitle: 'Nuremberg' },
  FKB: { cityPt: 'Baden-Baden', cc: 'DE', wikiTitle: 'Black Forest' },
  ZRH: { cityPt: 'Zurique', cc: 'CH', wikiTitle: 'Zurich' },
  GVA: { cityPt: 'Genebra', cc: 'CH', wikiTitle: 'Geneva' },
  BSL: { cityPt: 'Basileia', cc: 'CH', wikiTitle: 'Basel' },
  EAP: { cityPt: 'Basileia', cc: 'CH', wikiTitle: 'Basel' },
  VIE: { cityPt: 'Viena', cc: 'AT', wikiTitle: 'Vienna' },
  SZG: { cityPt: 'Salzburgo', cc: 'AT', wikiTitle: 'Salzburg' },
  // Europa Central, Leste & Balcãs
  PRG: { cityPt: 'Praga', cc: 'CZ', wikiTitle: 'Prague' },
  BUD: { cityPt: 'Budapeste', cc: 'HU', wikiTitle: 'Budapest' },
  WAW: { cityPt: 'Varsóvia', cc: 'PL', wikiTitle: 'Warsaw' },
  WMI: { cityPt: 'Varsóvia', cc: 'PL', wikiTitle: 'Warsaw' },
  KRK: { cityPt: 'Cracóvia', cc: 'PL', wikiTitle: 'Kraków' },
  GDN: { cityPt: 'Gdansk', cc: 'PL', wikiTitle: 'Gdańsk' },
  WRO: { cityPt: 'Wroclaw', cc: 'PL', wikiTitle: 'Wrocław' },
  POZ: { cityPt: 'Poznan', cc: 'PL', wikiTitle: 'Poznań' },
  KTW: { cityPt: 'Katowice', cc: 'PL', wikiTitle: 'Kraków' },
  ZAG: { cityPt: 'Zagreb', cc: 'HR', wikiTitle: 'Zagreb' },
  SPU: { cityPt: 'Split', cc: 'HR', wikiTitle: 'Split, Croatia' },
  DBV: { cityPt: 'Dubrovnik', cc: 'HR', wikiTitle: 'Dubrovnik' },
  ZAD: { cityPt: 'Zadar', cc: 'HR', wikiTitle: 'Zadar' },
  PUY: { cityPt: 'Pula', cc: 'HR', wikiTitle: 'Pula' },
  SJJ: { cityPt: 'Sarajevo', cc: 'BA', wikiTitle: 'Mostar' },
  BNX: { cityPt: 'Banja Luka', cc: 'BA', wikiTitle: 'Mostar' },
  LJU: { cityPt: 'Liubliana', cc: 'SI', wikiTitle: 'Ljubljana' },
  BTS: { cityPt: 'Bratislava', cc: 'SK', wikiTitle: 'Bratislava' },
  OTP: { cityPt: 'Bucareste', cc: 'RO', wikiTitle: 'Bucharest' },
  BUH: { cityPt: 'Bucareste', cc: 'RO', wikiTitle: 'Bucharest' },
  CLJ: { cityPt: 'Cluj-Napoca', cc: 'RO', wikiTitle: 'Cluj-Napoca' },
  SOF: { cityPt: 'Sófia', cc: 'BG', wikiTitle: 'Sofia' },
  BEG: { cityPt: 'Belgrado', cc: 'RS', wikiTitle: 'Belgrade' },
  TIA: { cityPt: 'Tirana', cc: 'AL', wikiTitle: 'Tirana' },
  TGD: { cityPt: 'Podgorica', cc: 'ME', wikiTitle: 'Kotor' },
  TIV: { cityPt: 'Tivat', cc: 'ME', wikiTitle: 'Kotor' },
  SKP: { cityPt: 'Skopje', cc: 'MK', wikiTitle: 'Skopje' },
  // Mediterrâneo & Grécia
  ATH: { cityPt: 'Atenas', cc: 'GR', wikiTitle: 'Athens' },
  SKG: { cityPt: 'Salónica', cc: 'GR', wikiTitle: 'Thessaloniki' },
  JTR: { cityPt: 'Santorini', cc: 'GR', wikiTitle: 'Santorini' },
  JMK: { cityPt: 'Míconos', cc: 'GR', wikiTitle: 'Mykonos' },
  HER: { cityPt: 'Creta', cc: 'GR', wikiTitle: 'Crete' },
  CHQ: { cityPt: 'Creta', cc: 'GR', wikiTitle: 'Chania' },
  RHO: { cityPt: 'Rodes', cc: 'GR', wikiTitle: 'Rhodes' },
  CFU: { cityPt: 'Corfu', cc: 'GR', wikiTitle: 'Corfu' },
  MLA: { cityPt: 'Malta', cc: 'MT', wikiTitle: 'Valletta' },
  LCA: { cityPt: 'Larnaca', cc: 'CY', wikiTitle: 'Larnaca' },
  PFO: { cityPt: 'Pafos', cc: 'CY', wikiTitle: 'Paphos' },
  IST: { cityPt: 'Istambul', cc: 'TR', wikiTitle: 'Istanbul' },
  SAW: { cityPt: 'Istambul', cc: 'TR', wikiTitle: 'Istanbul' },
  AYT: { cityPt: 'Antália', cc: 'TR', wikiTitle: 'Antalya' },
  // Nórdicos & Bálticos
  CPH: { cityPt: 'Copenhaga', cc: 'DK', wikiTitle: 'Copenhagen' },
  BLL: { cityPt: 'Billund', cc: 'DK', wikiTitle: 'Copenhagen' },
  ARN: { cityPt: 'Estocolmo', cc: 'SE', wikiTitle: 'Stockholm' },
  STO: { cityPt: 'Estocolmo', cc: 'SE', wikiTitle: 'Stockholm' },
  GOT: { cityPt: 'Gotemburgo', cc: 'SE', wikiTitle: 'Gothenburg' },
  OSL: { cityPt: 'Oslo', cc: 'NO', wikiTitle: 'Oslo' },
  BGO: { cityPt: 'Bergen', cc: 'NO', wikiTitle: 'Bergen' },
  HEL: { cityPt: 'Helsínquia', cc: 'FI', wikiTitle: 'Helsinki' },
  KEF: { cityPt: 'Reiquiavique', cc: 'IS', wikiTitle: 'Reykjavík' },
  REK: { cityPt: 'Reiquiavique', cc: 'IS', wikiTitle: 'Reykjavík' },
  TLL: { cityPt: 'Talin', cc: 'EE', wikiTitle: 'Tallinn' },
  RIX: { cityPt: 'Riga', cc: 'LV', wikiTitle: 'Riga' },
  VNO: { cityPt: 'Vilnius', cc: 'LT', wikiTitle: 'Vilnius' },
  // Norte de África, Médio Oriente & Intercontinentais
  RAK: { cityPt: 'Marraquexe', cc: 'MA', wikiTitle: 'Marrakesh' },
  AGA: { cityPt: 'Agadir', cc: 'MA', wikiTitle: 'Agadir' },
  CMN: { cityPt: 'Casablanca', cc: 'MA', wikiTitle: 'Casablanca' },
  FEZ: { cityPt: 'Fez', cc: 'MA', wikiTitle: 'Fez, Morocco' },
  TNG: { cityPt: 'Tânger', cc: 'MA', wikiTitle: 'Tangier' },
  RBA: { cityPt: 'Rabat', cc: 'MA', wikiTitle: 'Rabat' },
  TUN: { cityPt: 'Tunes', cc: 'TN', wikiTitle: 'Tunis' },
  CAI: { cityPt: 'Cairo', cc: 'EG', wikiTitle: 'Cairo' },
  SID: { cityPt: 'Ilha do Sal', cc: 'CV', wikiTitle: 'Sal, Cape Verde' },
  RAI: { cityPt: 'Praia', cc: 'CV', wikiTitle: 'Cape Verde' },
  BVC: { cityPt: 'Boa Vista', cc: 'CV', wikiTitle: 'Boa Vista, Cape Verde' },
  DXB: { cityPt: 'Dubai', cc: 'AE', wikiTitle: 'Dubai' },
  AUH: { cityPt: 'Abu Dhabi', cc: 'AE', wikiTitle: 'Abu Dhabi' },
  DOH: { cityPt: 'Doha', cc: 'QA', wikiTitle: 'Doha' },
  AMM: { cityPt: 'Amã', cc: 'JO', wikiTitle: 'Petra' },
  NYC: { cityPt: 'Nova Iorque', cc: 'US', wikiTitle: 'New York City' },
  JFK: { cityPt: 'Nova Iorque', cc: 'US', wikiTitle: 'New York City' },
  EWR: { cityPt: 'Nova Iorque', cc: 'US', wikiTitle: 'New York City' },
  BOS: { cityPt: 'Boston', cc: 'US', wikiTitle: 'Boston' },
  MIA: { cityPt: 'Miami', cc: 'US', wikiTitle: 'Miami' },
  WAS: { cityPt: 'Washington', cc: 'US', wikiTitle: 'Washington, D.C.' },
  ORD: { cityPt: 'Chicago', cc: 'US', wikiTitle: 'Chicago' },
  LAX: { cityPt: 'Los Angeles', cc: 'US', wikiTitle: 'Los Angeles' },
  SFO: { cityPt: 'São Francisco', cc: 'US', wikiTitle: 'San Francisco' },
  YTO: { cityPt: 'Toronto', cc: 'CA', wikiTitle: 'Toronto' },
  YYZ: { cityPt: 'Toronto', cc: 'CA', wikiTitle: 'Toronto' },
  YMQ: { cityPt: 'Montreal', cc: 'CA', wikiTitle: 'Montreal' },
  YUL: { cityPt: 'Montreal', cc: 'CA', wikiTitle: 'Montreal' },
  CUN: { cityPt: 'Cancún', cc: 'MX', wikiTitle: 'Cancún' },
  MEX: { cityPt: 'Cidade do México', cc: 'MX', wikiTitle: 'Mexico City' },
  RIO: { cityPt: 'Rio de Janeiro', cc: 'BR', wikiTitle: 'Rio de Janeiro' },
  GIG: { cityPt: 'Rio de Janeiro', cc: 'BR', wikiTitle: 'Rio de Janeiro' },
  SAO: { cityPt: 'São Paulo', cc: 'BR', wikiTitle: 'São Paulo' },
  GRU: { cityPt: 'São Paulo', cc: 'BR', wikiTitle: 'São Paulo' },
  SSA: { cityPt: 'Salvador', cc: 'BR', wikiTitle: 'Salvador, Bahia' },
  FOR: { cityPt: 'Fortaleza', cc: 'BR', wikiTitle: 'Fortaleza' },
  REC: { cityPt: 'Recife', cc: 'BR', wikiTitle: 'Recife' },
  BUE: { cityPt: 'Buenos Aires', cc: 'AR', wikiTitle: 'Buenos Aires' },
  EZE: { cityPt: 'Buenos Aires', cc: 'AR', wikiTitle: 'Buenos Aires' },
  BOG: { cityPt: 'Bogotá', cc: 'CO', wikiTitle: 'Bogotá' },
  LIM: { cityPt: 'Lima', cc: 'PE', wikiTitle: 'Lima' },
  SCL: { cityPt: 'Santiago', cc: 'CL', wikiTitle: 'Santiago' },
  TYO: { cityPt: 'Tóquio', cc: 'JP', wikiTitle: 'Tokyo' },
  BKK: { cityPt: 'Banguecoque', cc: 'TH', wikiTitle: 'Bangkok' },
  SIN: { cityPt: 'Singapura', cc: 'SG', wikiTitle: 'Singapore' },
  DPS: { cityPt: 'Bali', cc: 'ID', wikiTitle: 'Bali' },
  SEL: { cityPt: 'Seul', cc: 'KR', wikiTitle: 'Seoul' },
  CPT: { cityPt: 'Cidade do Cabo', cc: 'ZA', wikiTitle: 'Cape Town' },
  LAD: { cityPt: 'Luanda', cc: 'AO', wikiTitle: 'Luanda' },
  MPM: { cityPt: 'Maputo', cc: 'MZ', wikiTitle: 'Maputo' },
};

/** Cidade/monumento icónico por código de país ISO-2 para garantir fotos de paisagem incríveis (nunca bandeiras!). */
const COUNTRY_SCENIC_WIKI: Record<string, string> = {
  PT: 'Lisbon',
  ES: 'Barcelona',
  FR: 'Paris',
  IT: 'Rome',
  GB: 'London',
  IE: 'Dublin',
  BE: 'Brussels',
  NL: 'Amsterdam',
  LU: 'Luxembourg City',
  DE: 'Berlin',
  CH: 'Lucerne',
  AT: 'Vienna',
  CZ: 'Prague',
  HU: 'Budapest',
  PL: 'Kraków',
  HR: 'Dubrovnik',
  BA: 'Mostar',
  SI: 'Lake Bled',
  SK: 'Bratislava',
  RO: 'Brașov',
  BG: 'Sofia',
  RS: 'Belgrade',
  AL: 'Berat',
  ME: 'Kotor',
  MK: 'Ohrid',
  GR: 'Santorini',
  MT: 'Valletta',
  CY: 'Paphos',
  TR: 'Istanbul',
  DK: 'Copenhagen',
  SE: 'Stockholm',
  NO: 'Bergen',
  FI: 'Helsinki',
  IS: 'Reykjavík',
  EE: 'Tallinn',
  LV: 'Riga',
  LT: 'Vilnius',
  MA: 'Marrakesh',
  TN: 'Sidi Bou Said',
  EG: 'Giza pyramid complex',
  CV: 'Sal, Cape Verde',
  AE: 'Dubai',
  QA: 'Doha',
  JO: 'Petra',
  US: 'New York City',
  CA: 'Toronto',
  MX: 'Cancún',
  BR: 'Rio de Janeiro',
  AR: 'Buenos Aires',
  CO: 'Cartagena, Colombia',
  PE: 'Machu Picchu',
  CL: 'Santiago',
  JP: 'Tokyo',
  TH: 'Bangkok',
  SG: 'Singapore',
  ID: 'Bali',
  KR: 'Seoul',
  ZA: 'Cape Town',
  AO: 'Luanda',
  MZ: 'Maputo',
};

const photoMemCache = new Map<string, string | null>();
const exploreMemCache = new Map<string, ExploreSearchResult>();

function countryNameFor(cc: string, lang: AppLanguage, fallback?: string): string {
  const code = (cc || '').trim().toUpperCase();
  if (code.length === 2) {
    try {
      const dn = new Intl.DisplayNames([LOCALE_FOR_REGION[lang] || 'pt-PT'], { type: 'region' });
      const resolved = dn.of(code);
      if (resolved && resolved !== code) return resolved;
    } catch {
      // fallback
    }
  }
  return fallback || code;
}

function isBadImageUrl(url: string): boolean {
  return /\.svg\b|flag_of_|coat_of_arms|emblem_of|map_of|locator|blank_map|logo/i.test(url);
}

/** Obtém em lote (1 único pedido HTTP!) fotos paisagísticas reais em alta resolução (720px) via Wikipédia/Wikimedia Commons com cache de 30 dias em D1. */
async function fetchScenicPhotosBatch(wikiTitles: string[]): Promise<Map<string, string>> {
  const unique = Array.from(new Set(wikiTitles.map((t) => t.trim()).filter(Boolean)));
  const result = new Map<string, string>();
  const missing: string[] = [];

  for (const title of unique) {
    if (photoMemCache.has(title)) {
      const val = photoMemCache.get(title);
      if (val) result.set(title, val);
    } else {
      missing.push(title);
    }
  }

  // Consulta D1 para títulos que não estão na memória do isolate
  if (missing.length > 0) {
    const stillMissing: string[] = [];
    const d1Checks = await Promise.all(
      missing.map(async (title) => {
        const cached = await getCachedJson<string | null>(`explore:photo:v1:${title.toLowerCase()}`);
        return { title, cached };
      })
    );
    for (const item of d1Checks) {
      if (item.cached !== null) {
        photoMemCache.set(item.title, item.cached);
        if (item.cached) result.set(item.title, item.cached);
      } else {
        stillMissing.push(item.title);
      }
    }

    // Wikipédia `action=query&prop=pageimages` aceita até 50 títulos por pedido!
    for (let i = 0; i < stillMissing.length; i += 45) {
      const chunk = stillMissing.slice(i, i + 45);
      try {
        const params = new URLSearchParams({
          action: 'query',
          titles: chunk.join('|'),
          prop: 'pageimages',
          pithumbsize: '720',
          redirects: '1',
          format: 'json',
        });
        const res = await fetch(`https://en.wikipedia.org/w/api.php?${params.toString()}`, {
          headers: UA,
          signal: AbortSignal.timeout(7000),
        });
        if (!res.ok) continue;
        const data = (await res.json()) as {
          query?: {
            normalized?: Array<{ from: string; to: string }>;
            redirects?: Array<{ from: string; to: string }>;
            pages?: Record<string, { title?: string; thumbnail?: { source?: string } }>;
          };
        };

        const titleToImg = new Map<string, string>();
        for (const page of Object.values(data.query?.pages || {})) {
          const src = page.thumbnail?.source;
          if (page.title && src && !isBadImageUrl(src)) {
            titleToImg.set(page.title, src);
          }
        }

        const normMap = new Map<string, string>();
        for (const n of data.query?.normalized || []) normMap.set(n.from, n.to);
        const redirMap = new Map<string, string>();
        for (const r of data.query?.redirects || []) redirMap.set(r.from, r.to);

        for (const origTitle of chunk) {
          const step1 = normMap.get(origTitle) || origTitle;
          const finalTitle = redirMap.get(step1) || step1;
          const img = titleToImg.get(finalTitle) || titleToImg.get(step1) || titleToImg.get(origTitle) || '';
          photoMemCache.set(origTitle, img || null);
          if (img) {
            result.set(origTitle, img);
            setCachedJson(`explore:photo:v1:${origTitle.toLowerCase()}`, img, PHOTO_TTL_SECONDS);
          }
        }
      } catch {
        // segue silenciosamente sem bloquear o resultado
      }
    }
  }

  return result;
}

interface RyanairExploreAirport {
  iataCode?: string;
  name?: string;
  countryName?: string;
  city?: { name?: string; countryCode?: string };
}

interface RyanairRtFareItem {
  outbound?: {
    arrivalAirport?: RyanairExploreAirport;
    departureDate?: string;
  };
  inbound?: {
    departureDate?: string;
  };
  summary?: {
    price?: { value?: number };
  };
}

interface RyanairOwFareItem {
  outbound?: {
    arrivalAirport?: RyanairExploreAirport;
    departureDate?: string;
    price?: { value?: number };
  };
}

interface TpExploreItem {
  destination?: string;
  destination_airport?: string;
  price?: number;
  airline?: string;
  departure_at?: string;
  return_at?: string;
  transfers?: number;
  return_transfers?: number;
}

interface RawExploreEntry {
  city: string;
  iata: string;
  countryCode: string;
  countryFallback?: string;
  wikiTitle: string;
  priceTotal: number;
  direct: boolean;
  transfers: number;
  airline: string;
  departureDate: string;
  returnDate?: string;
}

function ryanairMarket(lang: AppLanguage): string {
  if (lang === 'en') return 'en-gb';
  if (lang === 'es') return 'es-es';
  if (lang === 'fr') return 'fr-fr';
  if (lang === 'de') return 'de-de';
  return 'pt-pt';
}

export async function searchExploreDestinations(query: TripQuery): Promise<ExploreSearchResult> {
  const lang = safeLang(query.lang);
  const origin = query.origin.trim();
  const originGeo = await geocodeCity(origin, lang);
  const originIata = await resolveGlobalIata(origin, originGeo, 220);

  if (!originIata) {
    throw new Error(
      lang === 'en'
        ? `Could not find a departure airport near ${origin}. Try a nearby major city (e.g. Lisbon, Porto, Madrid).`
        : `Não foi encontrado aeroporto de partida próximo de ${origin}. Experimente indicar uma cidade próxima com aeroporto (ex.: Lisboa, Porto, Faro, Madrid).`
    );
  }

  const isOneWay = query.tripType === 'oneway';
  const isFlexible = query.dateMode === 'flexible';
  const nights = isOneWay
    ? Math.max(0, query.stayNights ?? 3)
    : isFlexible
      ? Math.max(0, Number.isFinite(query.flexibleNights) ? query.flexibleNights : 4)
      : query.departureDate && query.returnDate
        ? Math.max(0, diffDays(query.departureDate, query.returnDate))
        : 4;

  const tb = classifyQueryTravelers(query);
  const seatedPax = tb.seatedPax;

  // Janelas de datas para consulta em Ryanair + Travelpayouts (respeitando estritamente nº de noites + meses escolhidos!)
  let outFrom: string;
  let outTo: string;
  let inFrom: string;
  let inTo: string;
  let tpDepAt: string;
  let tpRetAt: string;
  let enforceExactNights = false;
  let depBoundsAll: Set<string> | null = null;
  let retBoundsAll: Set<string> | null = null;

  if (isFlexible) {
    const depBounds = resolveFlexibleMonthBounds(query.flexibleMonth);
    const rawRetBounds = query.flexibleReturnMonth
      ? resolveFlexibleMonthBounds(query.flexibleReturnMonth)
      : depBounds;
    const retBounds =
      rawRetBounds.monthYm >= depBounds.monthYm ? rawRetBounds : depBounds;
    const isCross = retBounds.monthYm > depBounds.monthYm;
    depBoundsAll = new Set(depBounds.allDates);
    retBoundsAll = new Set(retBounds.allDates);

    const minCrossSpan = diffDays(depBounds.endDate, retBounds.startDate);
    const maxCrossSpan = diffDays(depBounds.startDate, retBounds.endDate);
    const nightsCanFitWindow = !isCross
      ? nights >= 0 && nights <= maxCrossSpan
      : nights >= minCrossSpan && nights <= maxCrossSpan;
    enforceExactNights = !isOneWay && nightsCanFitWindow;

    if (!isOneWay && enforceExactNights) {
      // Restringe a janela de ida e volta para que TODAS as combinações possíveis caibam nos meses escolhidos com exatamente N noites!
      const validDeps = depBounds.allDates.filter((d) => retBoundsAll!.has(addDays(d, nights)));
      if (validDeps.length > 0) {
        outFrom = validDeps[0];
        outTo = validDeps[validDeps.length - 1];
        inFrom = addDays(outFrom, nights);
        inTo = addDays(outTo, nights);
      } else {
        outFrom = depBounds.startDate;
        outTo = depBounds.endDate;
        inFrom = addDays(outFrom, nights);
        inTo = addDays(outTo, nights);
      }
    } else {
      outFrom = depBounds.startDate;
      outTo = depBounds.endDate;
      inFrom = isCross ? retBounds.startDate : addDays(depBounds.startDate, nights);
      inTo = isCross ? retBounds.endDate : addDays(depBounds.endDate, nights);
    }
    tpDepAt = depBounds.monthYm;
    tpRetAt = retBounds.monthYm;
  } else {
    const dep = query.departureDate || addDays(todayStr(), 30);
    const ret = query.returnDate || addDays(dep, Math.max(1, nights));
    outFrom = dep;
    outTo = dep;
    inFrom = ret;
    inTo = ret;
    tpDepAt = dep;
    tpRetAt = ret;
    enforceExactNights = !isOneWay;
  }

  const cacheKey = `explore:v2|${originIata}|${isOneWay ? 'ow' : 'rt'}|${isFlexible ? 'fl' : 'ex'}|${outFrom}|${outTo}|${inFrom}|${inTo}|n${nights}|${tb.rawAdults}|${tb.agesKey}|${lang}`;
  const memHit = exploreMemCache.get(cacheKey);
  if (memHit) return memHit;
  const d1Hit = await getCachedJson<ExploreSearchResult>(cacheKey);
  if (d1Hit) {
    exploreMemCache.set(cacheKey, d1Hit);
    return d1Hit;
  }

  // Mapeia metro IATA para aeroporto Ryanair principal quando necessário (ex.: LON->STN, PAR->BVA, MIL->BGY, ROM->FCO)
  const RYANAIR_METRO_MAP: Record<string, string> = {
    LON: 'STN',
    PAR: 'BVA',
    MIL: 'BGY',
    ROM: 'FCO',
    BRU: 'CRL',
    STO: 'ARN',
    BUH: 'OTP',
  };
  const ryrOrigin = RYANAIR_METRO_MAP[originIata] || originIata;

  const fetchRyanairExplore = async (): Promise<RawExploreEntry[]> => {
    try {
      if (isOneWay || nights === 0) {
        const u =
          `https://www.ryanair.com/api/farfnd/v4/oneWayFares` +
          `?departureAirportIataCode=${ryrOrigin}` +
          `&outboundDepartureDateFrom=${outFrom}` +
          `&outboundDepartureDateTo=${outTo}` +
          `&currency=EUR&market=${ryanairMarket(lang)}` +
          (!isOneWay && nights === 0 ? `&outboundDepartureTimeFrom=05:00&outboundDepartureTimeTo=13:30` : '');
        const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(8000) });
        if (!r.ok) return [];
        const data = (await r.json()) as { fares?: RyanairOwFareItem[] };
        const entries: RawExploreEntry[] = [];
        for (const f of data.fares || []) {
          const ob = f.outbound;
          const ap = ob?.arrivalAirport;
          const unit = ob?.price?.value;
          if (!ap?.iataCode || !unit || unit <= 0 || !ob?.departureDate) continue;
          const iata = ap.iataCode.toUpperCase();
          const known = KNOWN_IATA_PLACES[iata];
          const cc = (ap.city?.countryCode || known?.cc || '').toUpperCase();
          if (!cc) continue;
          const cityPt = known?.cityPt || ap.city?.name || ap.name || iata;
          const mult = isOneWay ? 1 : 2;
          const total = computeRyanairGroupPrice(unit * mult, tb, mult);
          entries.push({
            city: localizeCityName(cityPt, lang),
            iata,
            countryCode: cc,
            countryFallback: ap.countryName,
            wikiTitle: known?.wikiTitle || ap.city?.name || cityPt,
            priceTotal: total,
            direct: true,
            transfers: 0,
            airline: 'Ryanair',
            departureDate: ob.departureDate.slice(0, 10),
            returnDate: isOneWay ? undefined : ob.departureDate.slice(0, 10),
          });
        }
        return entries;
      }

      // Ryanair `roundTripFares` aceita no máximo 25 resultados por página (limit=100 devolve HTTP 400 InvalidLimit!).
      // Passa `durationFrom=${nights}&durationTo=${nights}` para garantir EXATAMENTE o número de noites escolhido!
      const fetchRyrPage = async (offset: number): Promise<RyanairRtFareItem[]> => {
        let u =
          `https://www.ryanair.com/api/farfnd/v4/roundTripFares` +
          `?departureAirportIataCode=${ryrOrigin}` +
          `&outboundDepartureDateFrom=${outFrom}` +
          `&outboundDepartureDateTo=${outTo}` +
          `&inboundDepartureDateFrom=${inFrom}` +
          `&inboundDepartureDateTo=${inTo}` +
          `&currency=EUR&market=${ryanairMarket(lang)}` +
          `&offset=${offset}`;
        if (enforceExactNights && nights >= 1 && nights <= 30) {
          u += `&durationFrom=${nights}&durationTo=${nights}`;
        }
        const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(8000) });
        if (!r.ok) return [];
        const data = (await r.json()) as { fares?: RyanairRtFareItem[] };
        return Array.isArray(data.fares) ? data.fares : [];
      };

      const pages = await Promise.all([fetchRyrPage(0), fetchRyrPage(25)]);
      const allFares = pages.flat();
      const entries: RawExploreEntry[] = [];
      for (const f of allFares) {
        const ob = f.outbound;
        const ib = f.inbound;
        const ap = ob?.arrivalAirport;
        const unitRt = f.summary?.price?.value;
        if (!ap?.iataCode || !unitRt || unitRt <= 0 || !ob?.departureDate || !ib?.departureDate) continue;
        const depD = ob.departureDate.slice(0, 10);
        const retD = ib.departureDate.slice(0, 10);
        if (enforceExactNights && diffDays(depD, retD) !== nights) continue;
        if (depBoundsAll && !depBoundsAll.has(depD)) continue;
        if (retBoundsAll && !retBoundsAll.has(retD) && (!enforceExactNights || retD > inTo)) continue;

        const iata = ap.iataCode.toUpperCase();
        const known = KNOWN_IATA_PLACES[iata];
        const cc = (ap.city?.countryCode || known?.cc || '').toUpperCase();
        if (!cc) continue;
        const cityPt = known?.cityPt || ap.city?.name || ap.name || iata;
        const total = computeRyanairGroupPrice(unitRt, tb, 2);
        entries.push({
          city: localizeCityName(cityPt, lang),
          iata,
          countryCode: cc,
          countryFallback: ap.countryName,
          wikiTitle: known?.wikiTitle || ap.city?.name || cityPt,
          priceTotal: total,
          direct: true,
          transfers: 0,
          airline: 'Ryanair',
          departureDate: depD,
          returnDate: retD,
        });
      }
      return entries;
    } catch {
      return [];
    }
  };

  const fetchTravelpayoutsExplore = async (): Promise<RawExploreEntry[]> => {
    const token = getEnv('TRAVELPAYOUTS_API_TOKEN')?.trim();
    if (!token) return [];

    // Usa `unique=false&limit=1000` para obter TODAS as durações de estadia e filtrar EXATAMENTE por `nights`!
    const queryTp = async (depAt: string, retAt?: string): Promise<TpExploreItem[]> => {
      const p = new URLSearchParams({
        origin: originIata,
        departure_at: depAt,
        one_way: isOneWay ? 'true' : 'false',
        currency: 'eur',
        sorting: 'price',
        limit: '1000',
        unique: isOneWay ? 'true' : 'false',
        token,
      });
      if (!isOneWay && retAt) p.set('return_at', retAt);
      try {
        const res = await fetch(`https://api.travelpayouts.com/aviasales/v3/prices_for_dates?${p.toString()}`, {
          headers: UA,
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) return [];
        const json = (await res.json()) as { data?: TpExploreItem[] };
        return Array.isArray(json.data) ? json.data : [];
      } catch {
        return [];
      }
    };

    const items = await queryTp(tpDepAt, isOneWay ? undefined : tpRetAt);

    const entries: RawExploreEntry[] = [];
    for (const it of items) {
      if (!it.price || it.price <= 0 || !it.departure_at) continue;
      const depD = it.departure_at.slice(0, 10);
      const retD = !isOneWay && it.return_at ? it.return_at.slice(0, 10) : undefined;

      if (!isOneWay) {
        if (!retD) continue;
        if (enforceExactNights && diffDays(depD, retD) !== nights) continue;
        if (depBoundsAll && !depBoundsAll.has(depD)) continue;
        if (retBoundsAll && !retBoundsAll.has(retD)) continue;
      } else if (depBoundsAll && !depBoundsAll.has(depD)) {
        continue;
      }

      const destCode = (it.destination || it.destination_airport || '').toUpperCase();
      const apCode = (it.destination_airport || destCode).toUpperCase();
      if (!destCode || destCode === originIata) continue;

      const known = KNOWN_IATA_PLACES[destCode] || KNOWN_IATA_PLACES[apCode];
      if (!known) continue;

      const airlineCode = (it.airline || '').toUpperCase();
      const isRyr = RYANAIR_GROUP_CODES.has(airlineCode);
      const transfers = Math.max(it.transfers ?? 0, it.return_transfers ?? 0);
      const segs = isOneWay ? (it.transfers ?? 0) + 1 : (it.transfers ?? 0) + (it.return_transfers ?? 0) + 2;
      const total = computeAirlineUnitGroupPrice(it.price, tb, isRyr, segs);

      entries.push({
        city: localizeCityName(known.cityPt, lang),
        iata: destCode,
        countryCode: known.cc,
        wikiTitle: known.wikiTitle,
        priceTotal: total,
        direct: transfers === 0,
        transfers,
        airline: AIRLINE_LABELS[airlineCode] || airlineCode || 'Companhia Aérea',
        departureDate: depD,
        returnDate: retD,
      });
    }
    return entries;
  };

  const [ryrEntries, tpEntries] = await Promise.all([
    fetchRyanairExplore(),
    fetchTravelpayoutsExplore(),
  ]);

  const allRaw = [...ryrEntries, ...tpEntries].filter((e) => e.priceTotal > 0 && e.countryCode);

  // Mantém a tarifa mais barata por cidade (agrupando vários aeroportos da mesma cidade, ex.: STN/LGW/LTN -> Londres)
  const cityBestMap = new Map<string, RawExploreEntry>();
  for (const item of allRaw) {
    const key = `${item.countryCode}|${item.city.toLowerCase()}`;
    const existing = cityBestMap.get(key);
    if (
      !existing ||
      item.priceTotal < existing.priceTotal ||
      (Math.abs(item.priceTotal - existing.priceTotal) <= 1 && item.direct && !existing.direct)
    ) {
      cityBestMap.set(key, item);
    }
  }

  const bestCitiesRaw = Array.from(cityBestMap.values()).sort((a, b) => a.priceTotal - b.priceTotal);

  // Recolhe todos os títulos de Wikipédia (país + cidade mais barata + cidades) num ÚNICO pedido em lote!
  const photoTitles = new Set<string>();
  for (const c of bestCitiesRaw.slice(0, 80)) {
    if (c.wikiTitle) photoTitles.add(c.wikiTitle);
    const scenicCountry = COUNTRY_SCENIC_WIKI[c.countryCode];
    if (scenicCountry) photoTitles.add(scenicCountry);
  }
  const photosMap = await fetchScenicPhotosBatch(Array.from(photoTitles));

  const cityDeals: ExploreCityDeal[] = bestCitiesRaw.slice(0, 90).map((c) => {
    const cName = countryNameFor(c.countryCode, lang, c.countryFallback);
    const scenicCountryTitle = COUNTRY_SCENIC_WIKI[c.countryCode];
    const imageUrl =
      photosMap.get(c.wikiTitle) ||
      (scenicCountryTitle ? photosMap.get(scenicCountryTitle) : undefined);

    return {
      city: c.city,
      iata: c.iata,
      countryCode: c.countryCode,
      countryName: cName,
      priceTotal: Math.round(c.priceTotal * 100) / 100,
      pricePerPerson: tb.infants > 0 ? undefined : Math.round((c.priceTotal / seatedPax) * 100) / 100,
      direct: c.direct,
      transfers: c.transfers,
      airline: c.airline,
      departureDate: c.departureDate,
      returnDate: c.returnDate,
      imageUrl,
      mode: 'aviao',
    };
  });

  // Agrupa por país (exactamente como na vista "Explorar todos os destinos") ordenado pelo preço mais barato!
  const byCountry = new Map<string, ExploreCityDeal[]>();
  for (const city of cityDeals) {
    const list = byCountry.get(city.countryCode) || [];
    list.push(city);
    byCountry.set(city.countryCode, list);
  }

  const countries: ExploreCountryDeal[] = [];
  for (const [cc, cities] of byCountry.entries()) {
    cities.sort((a, b) => a.priceTotal - b.priceTotal);
    const cheapest = cities[0];
    const hasDirect = cities.some((c) => c.direct);
    const scenicCountryTitle = COUNTRY_SCENIC_WIKI[cc];
    const countryImg =
      (scenicCountryTitle ? photosMap.get(scenicCountryTitle) : undefined) ||
      cities.find((c) => c.imageUrl)?.imageUrl;

    countries.push({
      countryCode: cc,
      countryName: cheapest.countryName,
      minPriceTotal: cheapest.priceTotal,
      minPricePerPerson: cheapest.pricePerPerson,
      direct: cheapest.direct,
      hasDirect,
      cheapestCity: cheapest.city,
      cheapestIata: cheapest.iata,
      cheapestAirline: cheapest.airline,
      departureDate: cheapest.departureDate,
      returnDate: cheapest.returnDate,
      imageUrl: countryImg,
      citiesCount: cities.length,
      cities,
    });
  }

  countries.sort((a, b) => a.minPriceTotal - b.minPriceTotal);

  const sources: SourceLink[] = [];
  if (ryrEntries.length > 0) {
    sources.push({
      title: `Ryanair Fare Finder (${ryrOrigin})`,
      url: `https://www.ryanair.com/${lang === 'en' ? 'gb/en' : lang === 'es' ? 'es/es' : lang === 'fr' ? 'fr/fr' : lang === 'de' ? 'de/de' : 'pt/pt'}/cheap-flights`,
    });
  }
  if (tpEntries.length > 0) {
    sources.push({
      title: `Google Voos Explorar (${originIata})`,
      url: `https://www.google.com/travel/explore?q=${encodeURIComponent(`Flights from ${originIata}`)}&curr=EUR&hl=${googleHl(lang)}`,
    });
  }

  const noteByLang: Record<AppLanguage, string> = {
    pt: `Encontrados ${countries.length} países (${cityDeals.length} cidades) com tarifas reais ao vivo a partir de ${origin} (${originIata}), ordenados do mais barato para o mais caro. Clique num país ou cidade para ver todos os transportes, alojamentos e guia PDF.`,
    en: `Found ${countries.length} countries (${cityDeals.length} cities) with live fares from ${origin} (${originIata}), sorted from lowest to highest price. Click any country or city to compare all transports, stays and PDF guide.`,
    es: `Encontrados ${countries.length} países (${cityDeals.length} ciudades) con tarifas reales en vivo desde ${origin} (${originIata}), ordenados por precio creciente. Haz clic en cualquier destino para ver transportes, alojamientos y guía PDF.`,
    fr: `${countries.length} pays (${cityDeals.length} villes) trouvés avec tarifs réels en direct au départ de ${origin} (${originIata}), triés par prix croissant. Cliquez sur une destination pour voir tous les transports, hébergements et le guide PDF.`,
    de: `${countries.length} Länder (${cityDeals.length} Städte) mit Live-Preisen ab ${origin} (${originIata}) gefunden, aufsteigend nach Preis sortiert. Klicke auf ein Reiseziel für alle Verbindungen, Unterkünfte und PDF-Guide.`,
  };

  const result: ExploreSearchResult = {
    source: 'online',
    note: noteByLang[lang],
    sources,
    origin,
    originIata,
    originAirportLabel: `${origin} (${originIata})`,
    isOneWay,
    nights,
    countries,
    cities: cityDeals,
  };

  if (countries.length > 0) {
    exploreMemCache.set(cacheKey, result);
    setCachedJson(cacheKey, result, EXPLORE_TTL_SECONDS);
  }
  return result;
}
