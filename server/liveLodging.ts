import { addDays, diffDays } from '../src/utils/dates.js';
import { classifyQueryTravelers } from '../src/utils/travelers.js';
import type { AppLanguage, LodgingCityGroup, LodgingOption, LodgingTier, SourceLink, TripQuery } from '../src/types/trip.js';
import { apifyConfigured, fetchApifyGoogleHotels } from './apify.js';
import { fetchSelfHostedGoogleHotels, selfHostedTravelConfigured } from './selfHostedTravel.js';
import { getCachedJson, setCachedJson } from './cache.js';
import { geocodeCity, normalizeText, type GeoPlace } from './geo.js';
import {
  buildGoogleHotelsUrl,
  dataForSeoConfigured,
  fetchDataForSeoGoogleHotels,
  fetchSearchApiGoogleHotels,
  searchApiConfigured,
} from './googleHotels.js';
import { safeLang, serverT } from './i18n.js';
import { lodgingLink } from './links.js';
import { fetchSerpApiHotels, serpApiConfigured } from './serpapi.js';

const XOTELO_TTL = 6 * 60 * 60; // 6 horas na Cloudflare D1
const XOTELO_CATALOG_TTL = 7 * 24 * 60 * 60; // 7 dias para catálogo de hotéis económicos por cidade
interface XoteloCatalog {
  budgetTop: XoteloHotel[];
  midRangeTop: XoteloHotel[];
  luxuryTop: XoteloHotel[];
  reliableHotels: XoteloHotel[];
}

const xoteloMemCache = new Map<string, LodgingOption[]>();
const xoteloCatalogMemCache = new Map<string, XoteloCatalog>();

const ULTRA_BUDGET_RE =
  /ibis budget|premi[eè]re classe|hotel ?f1|formule ?1|easyhotel|a&o\b|meininger|auberge de jeunesse|youth hostel|backpack|dorm\b|peace and love|st\.? christopher|generator|ostello|albergue|hostel|safestay|wombat|clink|capsule|pod\b|the people|kiez\b|yellowsquare|hi\s/i;

const BUDGET_STAY_RE =
  /hostel|auberge|budget|b&b|ibis|premi[eè]re classe|formule|f1\b|easyhotel|generator|meininger|a&o|st\.? christopher|peace and love|yellowsquare|ostello|youth|albergue|hostal|pens[aã]o|pensi[oó]n|residencial|motel|guest ?house|affittacamere|camping|dorm|capsule|pod|campanile|kyriad|travelodge|premier inn|smart hotel|rooms\b|gasthaus|zimmer|inn\b|hi\s/i;

const LUXURY_STAY_RE =
  /ritz|four seasons|mandarin oriental|peninsula|sofitel|intercontinental|marriott|hilton|hyatt|fairmont|waldorf|st\.?\s*regis|shangri|palace\b|grand hotel|luxury|corinthia|belmond|w\s+hotel|westin|radisson collection|nh collection|meli[aá]|sheraton|epic sana|le meurice|plaza ath[eé]n[eé]e|bulgari|armani|tivoli avenida|pestana palace|pousada de|kempinski|rosewood|six senses|banyan tree|jw\s+marriott|curio collection|autograph collection|lxr|conrad|park hyatt|pullman|reina victoria|parador|spa\s*&\s*resort|5\s*star/i;

const UA = { 'User-Agent': 'FairTryp/1.0 (https://fairtryp.com)' };

const TRIPADVISOR_LOCATION_KEYS: Record<string, string> = {
  // Portugal
  leiria: 'g230085',
  lisboa: 'g189158',
  lisbon: 'g189158',
  porto: 'g189180',
  coimbra: 'g189143',
  braga: 'g189171',
  guimaraes: 'g189174',
  aveiro: 'g189140',
  evora: 'g189106',
  faro: 'g189116',
  algarve: 'g189116',
  lagos: 'g189117',
  albufeira: 'g189112',
  portimao: 'g189120',
  sagres: 'g189121',
  funchal: 'g189167',
  madeira: 'g189167',
  'ponta delgada': 'g189135',
  acores: 'g189135',
  viseu: 'g189149',
  setubal: 'g189163',
  sintra: 'g189164',
  cascais: 'g189154',
  estoril: 'g189156',
  nazare: 'g315902',
  fatima: 'g189157',
  tomar: 'g312717',
  'viana do castelo': 'g189185',
  braganca: 'g189172',
  covilha: 'g189145',
  guarda: 'g230084',
  'figueira da foz': 'g189146',
  chaves: 'g315901',
  mafra: 'g189159',
  ericeira: 'g189159',
  // Europa
  andorra: 'g190391',
  'andorra la vella': 'g190392',
  'andorra-a-velha': 'g190392',
  madrid: 'g187514',
  barcelona: 'g187497',
  sevilha: 'g187443',
  seville: 'g187443',
  valencia: 'g187529',
  malaga: 'g187438',
  bilbau: 'g187454',
  bilbao: 'g187454',
  palma: 'g187463',
  maiorca: 'g187462',
  ibiza: 'g187460',
  tenerife: 'g187479',
  'gran canaria': 'g187471',
  paris: 'g187147',
  nice: 'g187234',
  lyon: 'g187265',
  bordeus: 'g187079',
  bordeaux: 'g187079',
  roma: 'g187791',
  rome: 'g187791',
  florenca: 'g187895',
  florence: 'g187895',
  veneza: 'g187870',
  venice: 'g187870',
  milao: 'g187849',
  milan: 'g187849',
  napoles: 'g187785',
  naples: 'g187785',
  bolonha: 'g187801',
  londres: 'g186338',
  london: 'g186338',
  edimburgo: 'g186525',
  manchester: 'g187069',
  amesterdao: 'g188590',
  amsterdam: 'g188590',
  bruxelas: 'g188644',
  bruges: 'g188671',
  berlim: 'g187323',
  berlin: 'g187323',
  munique: 'g187309',
  munich: 'g187309',
  frankfurt: 'g187337',
  zurique: 'g188113',
  zurich: 'g188113',
  genebra: 'g188057',
  geneva: 'g188057',
  praga: 'g274707',
  prague: 'g274707',
  viena: 'g190454',
  vienna: 'g190454',
  budapeste: 'g274887',
  budapest: 'g274887',
  cracovia: 'g274772',
  varsovia: 'g274856',
  atenas: 'g189400',
  athens: 'g189400',
  dublin: 'g186605',
  oslo: 'g190479',
  estocolmo: 'g189852',
  copenhaga: 'g189541',
  marraquexe: 'g293734',
  marrakech: 'g293734',
  malta: 'g190311',
  istambul: 'g293974',
  istanbul: 'g293974',
  // Intercontinental
  'nova iorque': 'g60763',
  'new york': 'g60763',
  miami: 'g34438',
  'los angeles': 'g32655',
  'sao francisco': 'g60713',
  'san francisco': 'g60713',
  boston: 'g60745',
  orlando: 'g34515',
  'las vegas': 'g45963',
  toronto: 'g155019',
  'cidade do mexico': 'g150800',
  'mexico city': 'g150800',
  cancun: 'g150807',
  'rio de janeiro': 'g303506',
  'sao paulo': 'g303631',
  salvador: 'g303272',
  fortaleza: 'g303293',
  recife: 'g304560',
  'buenos aires': 'g312741',
  lima: 'g294316',
  bogota: 'g294074',
  santiago: 'g294305',
  dubai: 'g295424',
  doha: 'g294009',
  cairo: 'g294201',
  'cidade do cabo': 'g312659',
  'cape town': 'g312659',
  sal: 'g482848',
  'cabo verde': 'g482848',
  praia: 'g293775',
  luanda: 'g293763',
  maputo: 'g293819',
  toquio: 'g298184',
  tokyo: 'g298184',
  quioto: 'g298564',
  kyoto: 'g298564',
  banguecoque: 'g293916',
  bangkok: 'g293916',
  singapura: 'g294265',
  singapore: 'g294265',
  seul: 'g294197',
  seoul: 'g294197',
  'hong kong': 'g294217',
  bali: 'g294226',
  pequim: 'g294212',
  beijing: 'g294212',
  xangai: 'g308272',
  shanghai: 'g308272',
  sydney: 'g255060',
  // Expansão verificada ao vivo (Portugal, Europa, Balcãs, Américas, Ásia, Oceânia)
  tavira: 'g285715',
  obidos: 'g189160',
  peniche: 'g608952',
  sesimbra: 'g189162',
  beja: 'g189105',
  zagreb: 'g294454',
  split: 'g295370',
  dubrovnik: 'g295371',
  zadar: 'g295374',
  pula: 'g295373',
  ljubljana: 'g274873',
  liubliana: 'g274873',
  bratislava: 'g274924',
  bucharest: 'g294458',
  bucareste: 'g294458',
  sofia: 'g294452',
  tirana: 'g294446',
  valletta: 'g190328',
  valeta: 'g190328',
  reykjavik: 'g189970',
  reiquiavique: 'g189970',
  helsinki: 'g189934',
  helsinquia: 'g189934',
  tallinn: 'g274958',
  talin: 'g274958',
  riga: 'g274967',
  vilnius: 'g274951',
  granada: 'g187441',
  alicante: 'g1064230',
  'san sebastian': 'g187457',
  donostia: 'g187457',
  cordoba: 'g187430',
  cordova: 'g187430',
  salamanca: 'g187493',
  vigo: 'g187509',
  'santiago de compostela': 'g187508',
  zaragoza: 'g187448',
  saragoca: 'g187448',
  santander: 'g187484',
  belgrade: 'g294472',
  belgrado: 'g294472',
  luxembourg: 'g190356',
  luxemburgo: 'g190356',
  monaco: 'g190409',
  gdansk: 'g274725',
  wroclaw: 'g274812',
  salzburg: 'g190441',
  salzburgo: 'g190441',
  innsbruck: 'g190445',
  basel: 'g188049',
  basileia: 'g188049',
  bern: 'g188052',
  berna: 'g188052',
  antwerp: 'g188636',
  antuerpia: 'g188636',
  ghent: 'g188666',
  gante: 'g188666',
  rotterdam: 'g188632',
  roterdao: 'g188632',
  hamburg: 'g187331',
  hamburgo: 'g187331',
  cologne: 'g187371',
  colonia: 'g187371',
  dusseldorf: 'g187373',
  stuttgart: 'g187291',
  estugarda: 'g187291',
  verona: 'g187871',
  turin: 'g187855',
  turim: 'g187855',
  palermo: 'g187890',
  catania: 'g187888',
  bari: 'g187874',
  pisa: 'g187899',
  toulouse: 'g187175',
  marseille: 'g187253',
  marselha: 'g187253',
  strasbourg: 'g187075',
  estrasburgo: 'g187075',
  nantes: 'g187198',
  lille: 'g187178',
  glasgow: 'g186534',
  liverpool: 'g186337',
  birmingham: 'g186402',
  bristol: 'g186220',
  belfast: 'g186470',
  cork: 'g186600',
  galway: 'g186609',
  thessaloniki: 'g189473',
  salonica: 'g189473',
  santorini: 'g189433',
  mykonos: 'g189430',
  miconos: 'g189430',
  crete: 'g189413',
  creta: 'g189413',
  rhodes: 'g189449',
  rodes: 'g189449',
  corfu: 'g189458',
  nicosia: 'g190383',
  larnaca: 'g190379',
  paphos: 'g190384',
  limassol: 'g190382',
  bergen: 'g190502',
  gothenburg: 'g189894',
  gotemburgo: 'g189894',
  malmo: 'g189839',
  aarhus: 'g189530',
  sarajevo: 'g294450',
  podgorica: 'g304088',
  kotor: 'g295381',
  skopje: 'g295110',
  tbilisi: 'g294195',
  yerevan: 'g293932',
  baku: 'g293934',
  antalya: 'g297962',
  izmir: 'g298006',
  bodrum: 'g298658',
  ankara: 'g298656',
  casablanca: 'g293732',
  fez: 'g293733',
  rabat: 'g293736',
  tangier: 'g293737',
  tanger: 'g293737',
  agadir: 'g293731',
  tunis: 'g293758',
  hurghada: 'g297549',
  sharm: 'g297555',
  luxor: 'g294205',
  'abu dhabi': 'g294013',
  amman: 'g293986',
  'tel aviv': 'g293984',
  chicago: 'g35805',
  washington: 'g28970',
  seattle: 'g60878',
  austin: 'g30196',
  'new orleans': 'g60864',
  'nova orleaes': 'g60864',
  honolulu: 'g60982',
  montreal: 'g155032',
  vancouver: 'g154943',
  quebec: 'g155033',
  medellin: 'g297478',
  cartagena: 'g297476',
  quito: 'g294308',
  montevideo: 'g294323',
  montevideu: 'g294323',
  cusco: 'g294314',
  florianopolis: 'g303576',
  curitiba: 'g303441',
  'belo horizonte': 'g303374',
  brasilia: 'g303322',
  'porto alegre': 'g303546',
  natal: 'g303518',
  maceio: 'g303216',
  osaka: 'g298566',
  hiroshima: 'g298561',
  sapporo: 'g298560',
  busan: 'g297884',
  taipei: 'g293913',
  hanoi: 'g293924',
  'ho chi minh': 'g293925',
  'kuala lumpur': 'g298570',
  phuket: 'g293920',
  'chiang mai': 'g293917',
  manila: 'g298573',
  jakarta: 'g294229',
  mumbai: 'g304554',
  'new delhi': 'g304551',
  'nova deli': 'g304551',
  jaipur: 'g304555',
  goa: 'g297604',
  melbourne: 'g255100',
  brisbane: 'g255068',
  perth: 'g255103',
  auckland: 'g255106',
  queenstown: 'g255122',
};

const dynamicKeyCache = new Map<string, string | null>();

async function fetchWikidataTripAdvisorId(qid: string): Promise<string | null> {
  const wdRes = await fetch(`https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`, {
    headers: UA,
    signal: AbortSignal.timeout(6000),
  });
  if (!wdRes.ok) return null;
  const wdJson = (await wdRes.json()) as {
    entities?: Record<
      string,
      {
        claims?: {
          P3134?: Array<{ mainsnak?: { datavalue?: { value?: string } } }>;
          P36?: Array<{ mainsnak?: { datavalue?: { value?: { id?: string } } } }>;
        };
      }
    >;
  };
  const claims = wdJson.entities?.[qid]?.claims;
  const taId = claims?.P3134?.[0]?.mainsnak?.datavalue?.value;
  if (taId && /^\d+$/.test(taId)) return `g${taId}`;

  const capitalId = claims?.P36?.[0]?.mainsnak?.datavalue?.value?.id;
  if (capitalId && capitalId !== qid) {
    const capRes = await fetch(`https://www.wikidata.org/wiki/Special:EntityData/${capitalId}.json`, {
      headers: UA,
      signal: AbortSignal.timeout(6000),
    });
    if (capRes.ok) {
      const capJson = (await capRes.json()) as {
        entities?: Record<
          string,
          { claims?: { P3134?: Array<{ mainsnak?: { datavalue?: { value?: string } } }> } }
        >;
      };
      const capTaId = capJson.entities?.[capitalId]?.claims?.P3134?.[0]?.mainsnak?.datavalue?.value;
      if (capTaId && /^\d+$/.test(capTaId)) return `g${capTaId}`;
    }
  }
  return null;
}

async function resolveTripAdvisorKey(city: string, cityGeo?: GeoPlace | null): Promise<string | null> {
  const candidates = Array.from(
    new Set(
      [city.trim(), cityGeo?.name?.trim(), cityGeo?.country?.trim()].filter(
        (x): x is string => Boolean(x && x.length >= 2)
      )
    )
  );

  for (const cand of candidates.slice(0, 2)) {
    const norm = normalizeText(cand);
    for (const [k, code] of Object.entries(TRIPADVISOR_LOCATION_KEYS)) {
      if (norm === k || norm.includes(k)) return code;
    }
  }

  const normPrimary = normalizeText(city);
  if (dynamicKeyCache.has(normPrimary)) return dynamicKeyCache.get(normPrimary) ?? null;

  const lookupNames = Array.from(
    new Set(
      [
        city.trim(),
        cityGeo?.name && cityGeo?.country ? `${cityGeo.name}, ${cityGeo.country}` : null,
        cityGeo?.name || null,
      ].filter((x): x is string => Boolean(x))
    )
  );

  for (const queryName of lookupNames.slice(0, 2)) {
    for (const lang of ['en', 'pt']) {
      try {
        const wpRes = await fetch(
          `https://${lang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(queryName)}&prop=pageprops&ppprop=wikibase_item&redirects=1&format=json`,
          { headers: UA, signal: AbortSignal.timeout(5000) }
        );
        if (!wpRes.ok) continue;
        const wpJson = (await wpRes.json()) as {
          query?: { pages?: Record<string, { pageprops?: { wikibase_item?: string } }> };
        };
        let qid = Object.values(wpJson.query?.pages || {})[0]?.pageprops?.wikibase_item;

        if (!qid) {
          const searchRes = await fetch(
            `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(queryName)}&srlimit=1&format=json`,
            { headers: UA, signal: AbortSignal.timeout(5000) }
          );
          if (searchRes.ok) {
            const sj = (await searchRes.json()) as { query?: { search?: Array<{ title?: string }> } };
            const hitTitle = sj.query?.search?.[0]?.title;
            if (hitTitle) {
              const p2 = await fetch(
                `https://${lang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(hitTitle)}&prop=pageprops&ppprop=wikibase_item&redirects=1&format=json`,
                { headers: UA, signal: AbortSignal.timeout(5000) }
              );
              if (p2.ok) {
                const pj2 = (await p2.json()) as {
                  query?: { pages?: Record<string, { pageprops?: { wikibase_item?: string } }> };
                };
                qid = Object.values(pj2.query?.pages || {})[0]?.pageprops?.wikibase_item;
              }
            }
          }
        }

        if (!qid) continue;
        const key = await fetchWikidataTripAdvisorId(qid);
        if (key) {
          dynamicKeyCache.set(normPrimary, key);
          return key;
        }
      } catch {
        // continue
      }
    }
  }

  dynamicKeyCache.set(normPrimary, null);
  return null;
}

interface XoteloHotel {
  name: string;
  key: string;
  accommodation_type?: string;
  url?: string;
  image?: string;
  geo?: { latitude?: number; longitude?: number };
  review_summary?: { rating?: number; count?: number };
}

interface XoteloRate {
  code: string;
  name: string;
  rate: number;
  tax?: number | null;
}

function translateAccommType(type: string | undefined, lang: AppLanguage = 'pt'): string {
  const st = serverT(lang);
  const t = (type || '').toLowerCase();
  if (t.includes('hostel')) return st.accommTypes.hostel;
  if (t.includes('b&b') || t.includes('bed')) return st.accommTypes.bnb;
  if (t.includes('guest')) return st.accommTypes.guestHouse;
  if (t.includes('apart')) return st.accommTypes.apartment;
  if (t.includes('boutique')) return st.accommTypes.boutique;
  if (t.includes('resort')) return st.accommTypes.resort;
  return st.accommTypes.hotel;
}

function scoreBudgetCandidate(h: XoteloHotel, tailRatio = 0): number {
  const t = (h.accommodation_type || '').toLowerCase();
  const name = h.name || '';
  const rating = h.review_summary?.rating ?? 0;
  const count = h.review_summary?.count ?? 0;

  let s = 0;
  if (ULTRA_BUDGET_RE.test(name) || t.includes('hostel')) {
    s += 195;
  } else if (BUDGET_STAY_RE.test(name)) {
    s += 115;
  } else if (t.includes('b&b') || t.includes('bed') || t.includes('guest') || t.includes('specialty') || t.includes('inn')) {
    s += 75;
  }

  // No ranking `best_value` do TripAdvisor, hotéis 1★/2★ ultra-baratos (25€–50€) concentram-se nos últimos 45% da lista
  if (tailRatio >= 0.7) s += 85;
  else if (tailRatio >= 0.5) s += 45;

  if (rating > 0 && rating <= 3.3) s += 75;
  else if (rating > 0 && rating <= 3.8) s += 45;
  else if (rating > 0 && rating <= 4.1) s += 15;

  // Propriedades ativas (>=25 avaliações) respondem rápido e têm disponibilidade real; evita anúncios mortos que dão timeout
  if (count >= 40) s += 30;
  else if (count >= 15) s += 15;
  else if (count < 5) s -= 45;

  return s;
}

function scoreMidRangeCandidate(h: XoteloHotel, rankIndex = 0): number {
  const t = (h.accommodation_type || '').toLowerCase();
  const name = h.name || '';
  const rating = h.review_summary?.rating ?? 0;
  const count = h.review_summary?.count ?? 0;

  let s = 0;
  if (ULTRA_BUDGET_RE.test(name) || t.includes('hostel')) s -= 200;
  else if (LUXURY_STAY_RE.test(name)) s -= 70;
  else if (t.includes('hotel') || t.includes('boutique') || t.includes('apart')) s += 95;
  else if (t.includes('b&b') || t.includes('guest')) s += 45;

  if (rating >= 3.9 && rating <= 4.6) s += 85;
  else if (rating >= 3.5 && rating < 3.9) s += 40;
  else if (rating > 4.6) s += 35;

  if (count >= 80) s += 45;
  else if (count >= 25) s += 25;
  else if (count < 10) s -= 40;

  if (rankIndex >= 5 && rankIndex <= 55) s += 30;
  return s;
}

function scoreLuxuryCandidate(h: XoteloHotel, rankIndex = 0): number {
  const t = (h.accommodation_type || '').toLowerCase();
  const name = h.name || '';
  const rating = h.review_summary?.rating ?? 0;
  const count = h.review_summary?.count ?? 0;

  let s = 0;
  if (ULTRA_BUDGET_RE.test(name) || BUDGET_STAY_RE.test(name) || t.includes('hostel')) s -= 260;
  if (LUXURY_STAY_RE.test(name)) s += 195;
  if (t.includes('resort') || t.includes('boutique')) s += 75;
  else if (t.includes('hotel')) s += 45;

  if (rating >= 4.6) s += 120;
  else if (rating >= 4.4) s += 85;
  else if (rating >= 4.2) s += 45;
  else if (rating > 0 && rating < 3.9) s -= 60;

  if (count >= 120) s += 55;
  else if (count >= 40) s += 30;
  else if (count < 15) s -= 45;

  if (rankIndex < 30) s += 35;
  return s;
}

function selectTop6ForTier(candidates: LodgingOption[], tier: LodgingTier, rooms: number): LodgingOption[] {
  const sortedAsc = [...candidates].sort((a, b) => (a.priceTotal ?? Infinity) - (b.priceTotal ?? Infinity));
  if (tier === 'budget' || sortedAsc.length <= 6) {
    return sortedAsc.slice(0, 6);
  }

  const isBudgetLike = (o: LodgingOption) =>
    /hostel|albergue|ostello|auberge/i.test(`${o.kind} ${o.name}`) || ULTRA_BUDGET_RE.test(o.name);
  const isLuxuryLike = (o: LodgingOption) =>
    (o.stars != null && o.stars >= 5) || LUXURY_STAY_RE.test(o.name);

  const priced = sortedAsc.filter((o) => typeof o.pricePerNight === 'number' && (o.pricePerNight || 0) > 0);
  const nightsPrices = priced.map((o) => o.pricePerNight as number);
  const pAt = (ratio: number) =>
    nightsPrices.length > 0
      ? nightsPrices[Math.min(nightsPrices.length - 1, Math.floor((nightsPrices.length - 1) * ratio))]
      : 0;

  if (tier === 'midrange') {
    const nonHostels = sortedAsc.filter((o) => !isBudgetLike(o));
    const pool = nonHostels.length >= 6 ? nonHostels : sortedAsc;
    const minBand = Math.max(55 * rooms, pAt(0.2));
    const maxBand = Math.max(210 * rooms, pAt(0.8));

    const scored = pool.map((o) => {
      const pn = o.pricePerNight ?? 0;
      let score = 0;
      if (o.stars === 3 || o.stars === 4) score += 90;
      else if (o.stars === 5) score -= 25;
      else if (o.stars != null && o.stars <= 2) score -= 30;
      if (isLuxuryLike(o)) score -= 35;
      if (pn >= minBand && pn <= maxBand) score += 70;
      else if (pn < minBand) score -= 20;
      if ((o.rating ?? 0) >= 8.0) score += 35;
      else if ((o.rating ?? 0) >= 7.2) score += 15;
      return { o, score };
    });

    return scored
      .sort((a, b) => b.score - a.score || (a.o.priceTotal ?? Infinity) - (b.o.priceTotal ?? Infinity))
      .slice(0, 6)
      .map((x) => x.o)
      .sort((a, b) => (a.priceTotal ?? Infinity) - (b.priceTotal ?? Infinity));
  }

  // tier === 'luxury' (Alta gama / Premium · 4–5★)
  const nonBudget = sortedAsc.filter((o) => !isBudgetLike(o));
  const pool = nonBudget.length >= 6 ? nonBudget : sortedAsc;
  const highFloor = Math.max(135 * rooms, pAt(0.55));

  const scored = pool.map((o) => {
    const pn = o.pricePerNight ?? 0;
    let score = 0;
    if (o.stars === 5) score += 150;
    else if (o.stars === 4) score += 95;
    else if (o.stars != null && o.stars <= 2) score -= 90;
    if (LUXURY_STAY_RE.test(o.name)) score += 110;
    if (pn >= highFloor) score += 80;
    else if (pn >= highFloor * 0.75) score += 35;
    if ((o.rating ?? 0) >= 8.8) score += 70;
    else if ((o.rating ?? 0) >= 8.2) score += 40;
    return { o, score };
  });

  return scored
    .sort((a, b) => b.score - a.score || (b.o.priceTotal ?? 0) - (a.o.priceTotal ?? 0))
    .slice(0, 6)
    .map((x) => x.o)
    .sort((a, b) => (a.priceTotal ?? Infinity) - (b.priceTotal ?? Infinity));
}

export function buildPlatformLinks(args: {
  city: string;
  checkIn: string;
  checkOut: string;
  query: TripQuery;
}): SourceLink[] {
  const { city, checkIn, checkOut, query } = args;
  const lang = safeLang(query.lang);
  const st = serverT(lang);
  const tb = classifyQueryTravelers(query);
  const adults = tb.rawAdults;
  const children = tb.childAges.length;
  const totalGuests = tb.totalGuests;

  const airbnbParams = new URLSearchParams({
    checkin: checkIn,
    checkout: checkOut,
    adults: String(tb.airbnbAdults),
  });
  if (tb.airbnbChildren > 0) airbnbParams.set('children', String(tb.airbnbChildren));
  if (tb.airbnbInfants > 0) airbnbParams.set('infants', String(tb.airbnbInfants));

  const hostelParams = new URLSearchParams({
    q: city,
    dateFrom: checkIn,
    dateTo: checkOut,
    guests: String(tb.bedGuests),
  });

  const vrboParams = new URLSearchParams({
    destination: city,
    startDate: checkIn,
    endDate: checkOut,
    adults: String(adults),
    sort: 'PRICE_LOW_TO_HIGH',
  });
  if (tb.childAges.length > 0) {
    vrboParams.set('children', tb.childAges.map((a) => `1_${a}`).join(','));
  }

  const airbnbDomain = lang === 'pt' ? 'airbnb.pt' : 'airbnb.com';
  const vrboLocale = lang === 'pt' ? 'pt-pt' : lang === 'es' ? 'es-es' : lang === 'fr' ? 'fr-fr' : lang === 'de' ? 'de-de' : 'en-gb';

  return [
    {
      title: st.platforms.googleHotels,
      url: buildGoogleHotelsUrl({ city, checkIn, checkOut, adults, children, lang }),
    },
    {
      title: st.platforms.booking,
      url: lodgingLink({ name: '', city, checkIn, checkOut, query, searchByPrice: true }),
    },
    {
      title: st.platforms.airbnb,
      url: `https://www.${airbnbDomain}/s/${encodeURIComponent(city)}/homes?${airbnbParams.toString()}`,
    },
    {
      title: st.platforms.hostelworld,
      url: `https://www.hostelworld.com/pwa/s?${hostelParams.toString()}`,
    },
    {
      title: st.platforms.vrbo,
      url: `https://www.vrbo.com/${vrboLocale}/search?${vrboParams.toString()}`,
    },
  ];
}

export interface LiveCityLodgingBundle {
  group: LodgingCityGroup;
  sources: SourceLink[];
  roomsCount: number;
  livePricesFound: boolean;
}

export async function searchLiveCityLodging(args: {
  query: TripQuery;
  city: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  tier?: LodgingTier;
}): Promise<LiveCityLodgingBundle> {
  const { query, checkIn, checkOut, nights } = args;
  const tier: LodgingTier = args.tier || 'budget';
  const lang = safeLang(query.lang);
  const st = serverT(lang);
  const city = args.city.trim();
  const tb = classifyQueryTravelers(query);
  const adults = tb.rawAdults;
  const children = tb.childAges.length;
  const totalGuests = tb.totalGuests;
  const rooms = tb.rooms;

  const extraPlatforms = buildPlatformLinks({ city, checkIn, checkOut, query });
  const sources: SourceLink[] = [];

  const cityGeo = await geocodeCity(city);
  const country = cityGeo?.country;

  // Cascata económica de Google Hotels LIVE (evita gastar 2 APIs pagas na mesma pesquisa!):
  // 1.º API própria self-hosted (0 €) -> 2.º DataForSEO -> 3.º SearchApi.io -> 4.º SerpApi -> 5.º Apify, sempre em paralelo com Xotelo (0 €).
  const fetchGoogleHotelsCascade = async (): Promise<{ options: LodgingOption[]; sources: SourceLink[] }> => {
    let bestOptions: LodgingOption[] = [];
    let bestSources: SourceLink[] = [];

    if (selfHostedTravelConfigured()) {
      const sh = await fetchSelfHostedGoogleHotels({ query, city, country, checkIn, checkOut, nights, tier });
      bestOptions = [...bestOptions, ...sh.options];
      bestSources = [...bestSources, ...sh.sources];
    }

    if (bestOptions.length < 3 && dataForSeoConfigured()) {
      const dfs = await fetchDataForSeoGoogleHotels({
        query,
        city,
        country,
        lat: cityGeo?.lat,
        lon: cityGeo?.lon,
        checkIn,
        checkOut,
        nights,
        tier,
      });
      bestOptions = [...bestOptions, ...dfs.options];
      bestSources = [...bestSources, ...dfs.sources];
    }

    if (bestOptions.length < 3 && searchApiConfigured()) {
      const sa = await fetchSearchApiGoogleHotels({ query, city, country, checkIn, checkOut, nights, tier });
      bestOptions = [...bestOptions, ...sa.options];
      bestSources = [...bestSources, ...sa.sources];
    }

    if (bestOptions.length < 3 && serpApiConfigured()) {
      const sp = await fetchSerpApiHotels({ query, city, country, checkIn, checkOut, nights, tier });
      bestOptions = [...bestOptions, ...sp.options];
      bestSources = [...bestSources, ...sp.sources];
    }

    if (bestOptions.length < 3 && apifyConfigured()) {
      const ap = await fetchApifyGoogleHotels({ query, city, country, checkIn, checkOut, nights, tier });
      bestOptions = [...bestOptions, ...ap.options];
      bestSources = [...bestSources, ...ap.sources];
    }

    return { options: bestOptions, sources: bestSources };
  };

  const [googleHotelsResult, locationKey] = await Promise.all([
    fetchGoogleHotelsCascade(),
    resolveTripAdvisorKey(city, cityGeo),
  ]);

  let xoteloOptions: LodgingOption[] = [];
  if (locationKey) {
    const xoteloCacheKey = `xotelo:v6|${tier}|${locationKey}|${checkIn}|${checkOut}|${tb.bedGuests}|inf${tb.infants}|${rooms}|${lang}`;
    const cachedXotelo =
      xoteloMemCache.get(xoteloCacheKey) || (await getCachedJson<LodgingOption[]>(xoteloCacheKey));
    if (cachedXotelo) {
      xoteloMemCache.set(xoteloCacheKey, cachedXotelo);
      xoteloOptions = cachedXotelo;
    } else {
      try {
        const catCacheKey = `xotelo:cat:v4|${locationKey}`;
        let catalog =
          xoteloCatalogMemCache.get(catCacheKey) ||
          (await getCachedJson<XoteloCatalog>(catCacheKey));

        if (!catalog) {
          const list0Url = `https://data.xotelo.com/api/list?location_key=${locationKey}&offset=0&limit=100&sort=best_value`;
          const list0Res = await fetch(list0Url, { headers: UA, signal: AbortSignal.timeout(6500) });
          if (list0Res.ok) {
            const list0Json = (await list0Res.json()) as {
              result?: { total_count?: number; list?: XoteloHotel[] };
            };
            const firstPage = list0Json.result?.list || [];
            const totalCount = list0Json.result?.total_count || firstPage.length;

            // Explora a cauda económica real do catálogo (até 3600 para evitar anúncios inativos sem OTA em megacidades de 10.000+)
            const effectiveSize = Math.min(totalCount, 3600);
            const extraOffsets: number[] = [];
            if (effectiveSize > 120) {
              if (effectiveSize <= 350) {
                extraOffsets.push(Math.max(100, effectiveSize - 100));
              } else {
                extraOffsets.push(
                  Math.floor(effectiveSize * 0.55),
                  Math.floor(effectiveSize * 0.78),
                  Math.max(100, effectiveSize - 110)
                );
              }
            }

            const [extraPages, popList] = await Promise.all([
              extraOffsets.length > 0
                ? Promise.all(
                    extraOffsets.map((off) =>
                      fetch(
                        `https://data.xotelo.com/api/list?location_key=${locationKey}&offset=${off}&limit=100&sort=best_value`,
                        { headers: UA, signal: AbortSignal.timeout(6000) }
                      )
                        .then((r) => (r.ok ? r.json() : null))
                        .then((j) => ({
                          off,
                          list: (j as { result?: { list?: XoteloHotel[] } } | null)?.result?.list || [],
                        }))
                        .catch(() => ({ off, list: [] as XoteloHotel[] }))
                    )
                  )
                : Promise.resolve([]),
              fetch(
                `https://data.xotelo.com/api/list?location_key=${locationKey}&offset=0&limit=60&sort=popularity`,
                { headers: UA, signal: AbortSignal.timeout(5500) }
              )
                .then((r) => (r.ok ? r.json() : null))
                .then((j) => (j as { result?: { list?: XoteloHotel[] } } | null)?.result?.list || [])
                .catch(() => [] as XoteloHotel[]),
            ]);

            const scoredBudget = new Map<string, { hotel: XoteloHotel; score: number }>();
            const scoredMid = new Map<string, { hotel: XoteloHotel; score: number }>();
            const scoredLux = new Map<string, { hotel: XoteloHotel; score: number }>();

            firstPage.forEach((h, idx) => {
              scoredBudget.set(h.key, { hotel: h, score: scoreBudgetCandidate(h, 0) });
              scoredMid.set(h.key, { hotel: h, score: scoreMidRangeCandidate(h, idx) });
              scoredLux.set(h.key, { hotel: h, score: scoreLuxuryCandidate(h, idx) });
            });
            popList.forEach((h, idx) => {
              const ms = scoreMidRangeCandidate(h, idx + 8);
              const ls = scoreLuxuryCandidate(h, idx);
              if (!scoredMid.has(h.key) || ms > scoredMid.get(h.key)!.score) scoredMid.set(h.key, { hotel: h, score: ms });
              if (!scoredLux.has(h.key) || ls > scoredLux.get(h.key)!.score) scoredLux.set(h.key, { hotel: h, score: ls });
            });
            for (const page of extraPages) {
              const tailRatio = page.off / Math.max(1, totalCount);
              for (const h of page.list) {
                const sc = scoreBudgetCandidate(h, tailRatio);
                const prev = scoredBudget.get(h.key);
                if (!prev || sc > prev.score) {
                  scoredBudget.set(h.key, { hotel: h, score: sc });
                }
              }
            }

            const budgetTop = Array.from(scoredBudget.values())
              .sort((a, b) => b.score - a.score)
              .slice(0, 18)
              .map((x) => x.hotel);
            const midRangeTop = Array.from(scoredMid.values())
              .sort((a, b) => b.score - a.score)
              .slice(0, 18)
              .map((x) => x.hotel);
            const luxuryTop = Array.from(scoredLux.values())
              .sort((a, b) => b.score - a.score)
              .slice(0, 18)
              .map((x) => x.hotel);
            const budgetKeys = new Set(budgetTop.map((h) => h.key));
            const reliableHotels = firstPage.filter((h) => !budgetKeys.has(h.key)).slice(0, 10);

            catalog = { budgetTop, midRangeTop, luxuryTop, reliableHotels };
            if (budgetTop.length > 0 || reliableHotels.length > 0) {
              xoteloCatalogMemCache.set(catCacheKey, catalog);
              setCachedJson(catCacheKey, catalog, XOTELO_CATALOG_TTL);
            }
          }
        } else {
          xoteloCatalogMemCache.set(catCacheKey, catalog);
        }

        if (catalog) {
          const { budgetTop, midRangeTop, luxuryTop, reliableHotels } = catalog;
          const primaryList =
            tier === 'luxury' ? luxuryTop : tier === 'midrange' ? midRangeTop : budgetTop;

          const batch1: XoteloHotel[] = primaryList.slice(0, 10);
          const batch2: XoteloHotel[] = [...primaryList.slice(10, 17), ...reliableHotels.slice(0, 3)];
          const batch3: XoteloHotel[] = reliableHotels.slice(3, 9);

          const chunks: Array<{ ci: string; co: string; n: number }> = [];
          let cursor = checkIn;
          while (cursor < checkOut) {
            const rem = diffDays(cursor, checkOut);
            const span = Math.min(27, rem);
            const next = addDays(cursor, span);
            chunks.push({ ci: cursor, co: next, n: span });
            cursor = next;
          }

          const priceOneHotel = async (h: XoteloHotel): Promise<LodgingOption | null> => {
            try {
              const chunkResults = await Promise.all(
                chunks.map(async (ch) => {
                  const rateUrl =
                    `https://data.xotelo.com/api/rates?hotel_key=${encodeURIComponent(h.key)}` +
                    `&chk_in=${ch.ci}&chk_out=${ch.co}&currency=EUR&adults=${tb.bedGuests}&rooms=${rooms}`;
                  const rRes = await fetch(rateUrl, { headers: UA, signal: AbortSignal.timeout(5500) });
                  if (!rRes.ok) return null;
                  const rJson = (await rRes.json()) as { result?: { rates?: XoteloRate[] } };
                  const validRates = (rJson.result?.rates || [])
                    .filter((r) => typeof r.rate === 'number' && r.rate > 0)
                    .sort((a, b) => a.rate - b.rate);
                  if (validRates.length === 0) return null;
                  return { best: validRates[0], validRates, nights: ch.n };
                })
              );

              if (chunkResults.some((c) => c === null)) return null;
              const okChunks = chunkResults as Array<{
                best: XoteloRate;
                validRates: XoteloRate[];
                nights: number;
              }>;

              const groupPriceTotal = okChunks.reduce(
                (sum, c) => sum + Math.round(c.best.rate) * rooms * c.nights,
                0
              );
              const groupPricePerNight = Math.round(groupPriceTotal / Math.max(1, nights));
              const roomNightRate = Math.round(groupPricePerNight / rooms);
              const best = okChunks[0].best;
              const validRates = okChunks[0].validRates;

              const rating10 =
                typeof h.review_summary?.rating === 'number' && h.review_summary.rating > 0
                  ? Math.round(h.review_summary.rating * 2 * 10) / 10
                  : null;

              const bookingUrl = lodgingLink({ name: h.name, city, checkIn, checkOut, query });
              const googleHotelsUrl = buildGoogleHotelsUrl({
                name: h.name,
                city,
                checkIn,
                checkOut,
                adults,
                children,
                lang,
              });
              const comparedSummary = validRates
                .slice(0, 4)
                .map((r) => `${r.name}: ${Math.round(r.rate * rooms)}€${st.perNightShort}`)
                .join(' · ');

              const infantCribBit =
                tb.infants > 0
                  ? ` + ${tb.infants} ${tb.infants === 1 ? 'bebé' : 'bebés'} (<2 anos, berço habitualmente grátis)`
                  : '';
              const roomBreakdown =
                rooms > 1
                  ? `${roomNightRate}€${st.perRoomShort} × ${rooms} ${st.roomWord(rooms)} = ${groupPricePerNight}€${st.perNightShort} (${tb.bedGuests} ${st.guestWord(tb.bedGuests)}${infantCribBit})`
                  : `${groupPricePerNight}€${st.perNightShort} (1 ${st.roomWord(1)} · ${tb.bedGuests} ${st.guestWord(tb.bedGuests)}${infantCribBit})`;

              const longStayNote = chunks.length > 1 ? st.longStayNote(nights, chunks.length) : '';
              const reviewsNote = h.review_summary?.count
                ? ` (${st.reviewsWord(h.review_summary.count)})`
                : '';

              return {
                id: `xotelo-${city}-${h.key}`,
                city,
                name: h.name,
                kind: translateAccommType(h.accommodation_type, lang),
                stars: null,
                area: `${city}${reviewsNote}`,
                pricePerNight: groupPricePerNight,
                priceTotal: groupPriceTotal,
                checkInTime: h.accommodation_type?.toLowerCase().includes('hostel') ? '14:00' : '15:00',
                checkOutTime: '11:00',
                rating: rating10,
                approximate: false,
                availableConfirmed: true,
                roomsCount: rooms,
                providerName: best.name,
                imageUrl: h.image || undefined,
                lat: h.geo?.latitude,
                lon: h.geo?.longitude,
                directHotelUrl: h.url || undefined,
                googleHotelsUrl,
                notes: `${st.confirmedAvailable}: ${roomBreakdown}.${longStayNote} ${st.comparedPrefix}: ${comparedSummary}.`,
                bookingUrl,
              };
            } catch {
              return null;
            }
          };

          const batch1Res = (await Promise.all(batch1.map(priceOneHotel))).filter(
            (x): x is LodgingOption => x !== null
          );
          let allPriced = [...batch1Res].sort((a, b) => (a.priceTotal ?? Infinity) - (b.priceTotal ?? Infinity));
          const sixthPerNight = allPriced[5]?.pricePerNight ?? Infinity;
          const needBatch2 =
            allPriced.length < 6 || (tier === 'budget' && sixthPerNight > 60 * rooms);
          if (needBatch2 && batch2.length > 0) {
            const batch2Res = (await Promise.all(batch2.map(priceOneHotel))).filter(
              (x): x is LodgingOption => x !== null
            );
            allPriced = [...allPriced, ...batch2Res].sort(
              (a, b) => (a.priceTotal ?? Infinity) - (b.priceTotal ?? Infinity)
            );
          }
          if (allPriced.length < 3 && batch3.length > 0) {
            const batch3Res = (await Promise.all(batch3.map(priceOneHotel))).filter(
              (x): x is LodgingOption => x !== null
            );
            allPriced = [...allPriced, ...batch3Res];
          }

          xoteloOptions = allPriced;
          if (xoteloOptions.length > 0) {
            xoteloMemCache.set(xoteloCacheKey, xoteloOptions);
            setCachedJson(xoteloCacheKey, xoteloOptions, XOTELO_TTL);
          }
        }
      } catch {
        xoteloOptions = [];
      }
    }
  }

  sources.push(...googleHotelsResult.sources);
  if (xoteloOptions.length > 0) {
    sources.push({
      title: st.bookingSource(city, totalGuests),
      url: lodgingLink({ name: '', city, checkIn, checkOut, query, searchByPrice: true }),
    });
    if (googleHotelsResult.sources.length === 0) {
      sources.push({
        title: st.googleHotelsSource(city),
        url: buildGoogleHotelsUrl({ city, checkIn, checkOut, adults, children, lang }),
      });
    }
  }

  // Funde Google Hotels (DataForSEO / SearchApi / SerpApi) + Xotelo Budget-Smart preservando fotos, GPS, link Google Hotels e menor preço!
  const byName = new Map<string, LodgingOption>();
  for (const opt of [...googleHotelsResult.options, ...xoteloOptions]) {
    const key = normalizeText(opt.name);
    const existing = byName.get(key);
    if (!existing) {
      byName.set(key, opt);
    } else if ((opt.priceTotal ?? Infinity) < (existing.priceTotal ?? Infinity)) {
      byName.set(key, {
        ...opt,
        imageUrl: opt.imageUrl || existing.imageUrl,
        lat: opt.lat ?? existing.lat,
        lon: opt.lon ?? existing.lon,
        directHotelUrl: opt.directHotelUrl || existing.directHotelUrl,
        googleHotelsUrl: opt.googleHotelsUrl || existing.googleHotelsUrl,
      });
    } else {
      byName.set(key, {
        ...existing,
        imageUrl: existing.imageUrl || opt.imageUrl,
        lat: existing.lat ?? opt.lat,
        lon: existing.lon ?? opt.lon,
        directHotelUrl: existing.directHotelUrl || opt.directHotelUrl,
        googleHotelsUrl: existing.googleHotelsUrl || opt.googleHotelsUrl,
      });
    }
  }

  const top6 = selectTop6ForTier(Array.from(byName.values()), tier, rooms);

  const coords = top6.filter((h) => typeof h.lat === 'number' && typeof h.lon === 'number');
  const centerLat =
    coords.length > 0
      ? coords.reduce((s, h) => s + h.lat!, 0) / coords.length
      : cityGeo?.lat;
  const centerLon =
    coords.length > 0
      ? coords.reduce((s, h) => s + h.lon!, 0) / coords.length
      : cityGeo?.lon;

  return {
    group: {
      city,
      checkIn,
      checkOut,
      nights,
      centerLat,
      centerLon,
      options: top6,
      extraPlatforms,
    },
    sources,
    roomsCount: rooms,
    livePricesFound: top6.length > 0,
  };
}
