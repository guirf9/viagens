import type { TransportMode, TripQuery } from '../src/types/trip.js';
import { classifyQueryTravelers } from '../src/utils/travelers.js';
import { haversineKm, normalizeText, type GeoPlace } from './geo.js';
import { googleHl, safeLang } from './i18n.js';

const CITY_IATA: Record<string, string> = {
  // Portugal
  lisboa: 'LIS',
  lisbon: 'LIS',
  porto: 'OPO',
  faro: 'FAO',
  algarve: 'FAO',
  funchal: 'FNC',
  madeira: 'FNC',
  'ponta delgada': 'PDL',
  acores: 'PDL',
  // Europa
  madrid: 'MAD',
  barcelona: 'BCN',
  sevilha: 'SVQ',
  valencia: 'VLC',
  malaga: 'AGP',
  bilbau: 'BIO',
  palma: 'PMI',
  ibiza: 'IBZ',
  tenerife: 'TFS',
  paris: 'PAR',
  nice: 'NCE',
  lyon: 'LYS',
  bordeus: 'BOD',
  toulouse: 'TLS',
  roma: 'ROM',
  florenca: 'FLR',
  veneza: 'VCE',
  milao: 'MIL',
  napoles: 'NAP',
  bolonha: 'BLQ',
  londres: 'LON',
  edimburgo: 'EDI',
  manchester: 'MAN',
  dublin: 'DUB',
  amesterdao: 'AMS',
  bruxelas: 'BRU',
  berlim: 'BER',
  munique: 'MUC',
  frankfurt: 'FRA',
  zurique: 'ZRH',
  genebra: 'GVA',
  viena: 'VIE',
  praga: 'PRG',
  budapeste: 'BUD',
  varsovia: 'WAW',
  cracovia: 'KRK',
  atenas: 'ATH',
  oslo: 'OSL',
  estocolmo: 'ARN',
  copenhaga: 'CPH',
  helsinquia: 'HEL',
  malta: 'MLA',
  istambul: 'IST',
  // Américas
  'nova iorque': 'NYC',
  'new york': 'NYC',
  miami: 'MIA',
  'los angeles': 'LAX',
  'sao francisco': 'SFO',
  boston: 'BOS',
  orlando: 'MCO',
  'las vegas': 'LAS',
  toronto: 'YYZ',
  'cidade do mexico': 'MEX',
  cancun: 'CUN',
  tulum: 'TQO',
  'punta cana': 'PUJ',
  'santo domingo': 'SDQ',
  'republica dominicana': 'PUJ',
  havana: 'HAV',
  varadero: 'VRA',
  'montego bay': 'MBJ',
  aruba: 'AUA',
  curacao: 'CUR',
  'san juan': 'SJU',
  nassau: 'NAS',
  barbados: 'BGI',
  panama: 'PTY',
  'san jose': 'SJO',
  'rio de janeiro': 'GIG',
  'sao paulo': 'GRU',
  salvador: 'SSA',
  fortaleza: 'FOR',
  recife: 'REC',
  natal: 'NAT',
  maceio: 'MCZ',
  florianopolis: 'FLN',
  'porto seguro': 'BPS',
  'buenos aires': 'EZE',
  lima: 'LIM',
  bogota: 'BOG',
  medellin: 'MDE',
  cartagena: 'CTG',
  quito: 'UIO',
  santiago: 'SCL',
  // África & Médio Oriente
  marraquexe: 'RAK',
  marrakech: 'RAK',
  casablanca: 'CMN',
  cairo: 'CAI',
  'cidade do cabo': 'CPT',
  'cape town': 'CPT',
  joanesburgo: 'JNB',
  sal: 'SID',
  'boa vista': 'BVC',
  'sao vicente': 'VXE',
  'cabo verde': 'SID',
  praia: 'RAI',
  luanda: 'LAD',
  maputo: 'MPM',
  zanzibar: 'ZNZ',
  mauricia: 'MRU',
  seicheles: 'SEZ',
  dubai: 'DXB',
  doha: 'DOH',
  // Ásia & Oceânia
  toquio: 'TYO',
  tokyo: 'TYO',
  quioto: 'KIX',
  osaca: 'KIX',
  banguecoque: 'BKK',
  bangkok: 'BKK',
  phuket: 'HKT',
  maldivas: 'MLE',
  male: 'MLE',
  singapura: 'SIN',
  seul: 'ICN',
  'hong kong': 'HKG',
  pequim: 'PEK',
  xangai: 'PVG',
  bali: 'DPS',
  sydney: 'SYD',
  melbourne: 'MEL',
};

export function iataFor(city: string): string | null {
  const norm = normalizeText(city);
  for (const [k, code] of Object.entries(CITY_IATA)) {
    if (norm === k || norm.includes(k)) return code;
  }
  return null;
}

const dynamicIataCache = new Map<string, string | null>();

interface TravelpayoutsPlace {
  code?: string;
  type?: 'city' | 'airport';
  name?: string;
  country_code?: string;
  country_name?: string;
  coordinates?: { lat?: number; lon?: number };
}

/**
 * Resolve o código IATA real para QUALQUER cidade ou país no mundo (ex: Mongólia -> UBN, Nepal -> KTM, Islândia -> KEF).
 * Valida estritamente o país (e distância para cidades) para nunca inventar aeroportos em cidades sem aeroporto (ex: Leiria).
 */
export async function resolveGlobalIata(
  city: string,
  geo: GeoPlace | null,
  maxDistanceKm = 220
): Promise<string | null> {
  const staticCode = iataFor(city);
  if (staticCode) return staticCode;

  const norm = normalizeText(city);
  if (!norm) return null;
  const cacheKey = `${norm}|${geo?.countryCode || ''}|${maxDistanceKm}`;
  if (dynamicIataCache.has(cacheKey)) return dynamicIataCache.get(cacheKey) ?? null;

  try {
    const clean = city.replace(/[~!@#$%^&*+=<>?]/g, '').trim();
    const res = await fetch(
      `https://autocomplete.travelpayouts.com/places2?term=${encodeURIComponent(clean)}&locale=pt&types[]=airport&types[]=city`,
      {
        headers: { 'User-Agent': 'FairTryp/1.0 (https://fairtryp.com)' },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return null;
    const items = (await res.json()) as TravelpayoutsPlace[];
    if (!Array.isArray(items) || items.length === 0) {
      dynamicIataCache.set(cacheKey, null);
      return null;
    }

    const filtered = items.filter((item) => {
      if (!item.code || !/^[A-Z]{3}$/.test(item.code)) return false;
      const itemCC = (item.country_code || '').toUpperCase();
      // Se sabemos o país via geocodificação, exige correspondência exata do país (bloqueia Leiria -> Noruega/EUA!)
      if (geo?.countryCode && itemCC && itemCC !== geo.countryCode) return false;
      // Verifica se o termo pesquisado corresponde ao nome do país ou da cidade/aeroporto
      const nameMatch =
        normalizeText(item.name || '').includes(norm) ||
        norm.includes(normalizeText(item.name || '')) ||
        normalizeText(item.country_name || '').includes(norm) ||
        norm.includes(normalizeText(item.country_name || ''));

      const isCountrySearch =
        normalizeText(item.country_name || '') === norm ||
        normalizeText(geo?.country || '') === norm;

      if (isCountrySearch) return true;

      if (geo && item.coordinates?.lat != null && item.coordinates?.lon != null) {
        const dist = haversineKm(geo.lat, geo.lon, item.coordinates.lat, item.coordinates.lon);
        if (dist > maxDistanceKm) return false;
      } else if (!nameMatch) {
        return false;
      }

      return true;
    });

    const pick = filtered[0]?.code || null;
    dynamicIataCache.set(cacheKey, pick);
    return pick;
  } catch {
    return null;
  }
}

const AIRLINE_HOME: Record<string, string> = {
  'tap air portugal': 'https://www.flytap.com/pt-pt/',
  portugalia: 'https://www.flytap.com/pt-pt/',
  tap: 'https://www.flytap.com/pt-pt/',
  vueling: 'https://www.vueling.com/pt',
  'wizz air': 'https://wizzair.com/pt-pt',
  iberia: 'https://www.iberia.com/pt/',
  'air france': 'https://www.airfrance.pt/',
  'british airways': 'https://www.britishairways.com/travel/home/public/pt_pt/',
  'ita airways': 'https://www.ita-airways.com/pt_pt',
  klm: 'https://www.klm.pt/',
  lufthansa: 'https://www.lufthansa.com/pt/pt/homepage',
  swiss: 'https://www.swiss.com/',
  austrian: 'https://www.austrian.com/',
  'brussels airlines': 'https://www.brusselsairlines.com/',
  eurowings: 'https://www.eurowings.com/',
  'aer lingus': 'https://www.aerlingus.com/',
  'turkish airlines': 'https://www.turkishairlines.com/pt-pt/',
  'air europa': 'https://www.aireuropa.com/pt/pt/home',
  volotea: 'https://www.volotea.com/pt/',
  binter: 'https://www.bintercanarias.com/pt/',
  azores: 'https://www.azoresairlines.pt/',
  sata: 'https://www.azoresairlines.pt/',
  'royal air maroc': 'https://www.royalairmaroc.com/',
  emirates: 'https://www.emirates.com/',
  qatar: 'https://www.qatarairways.com/',
  etihad: 'https://www.etihad.com/',
  united: 'https://www.united.com/',
  delta: 'https://www.delta.com/',
  'american airlines': 'https://www.aa.com/',
  'air canada': 'https://www.aircanada.com/',
  'air transat': 'https://www.airtransat.com/',
  latam: 'https://www.latamairlines.com/',
  azul: 'https://www.voeazul.com.br/',
  gol: 'https://www.voegol.com.br/',
  avianca: 'https://www.avianca.com/',
  norwegian: 'https://www.norwegian.com/',
  sas: 'https://www.flysas.com/',
  scandinavian: 'https://www.flysas.com/',
  finnair: 'https://www.finnair.com/',
  aegean: 'https://en.aegeanair.com/',
  lot: 'https://www.lot.com/',
  airbaltic: 'https://www.airbaltic.com/',
  icelandair: 'https://www.icelandair.com/',
  play: 'https://www.flyplay.com/',
  norse: 'https://flynorse.com/',
  pegasus: 'https://www.flypgs.com/',
  jet2: 'https://www.jet2.com/',
  tui: 'https://www.tui.co.uk/flight/',
  singapore: 'https://www.singaporeair.com/',
  ana: 'https://www.ana.co.jp/',
  'japan airlines': 'https://www.jal.co.jp/',
  cathay: 'https://www.cathaypacific.com/',
  taag: 'https://www.taag.com/',
};

export interface LinkInput {
  mode: TransportMode;
  provider: string;
  from: string;
  to: string;
  date: string;
}

export interface TransportLinks {
  bookingUrl: string;
  compareUrl?: string;
}

/** Link para a pesquisa do trajeto exato (um sentido) no site da operadora. */
export function transportLinks(opt: LinkInput, query: TripQuery): TransportLinks {
  const provider = normalizeText(opt.provider);
  const tb = classifyQueryTravelers(query);
  const loc = safeLang(query.lang);
  const explicitFrom = opt.from.match(/\(([A-Z]{3})\)/)?.[1] || null;
  const explicitTo = opt.to.match(/\(([A-Z]{3})\)/)?.[1] || null;
  const fromIata = explicitFrom || iataFor(opt.from);
  const toIata = explicitTo || iataFor(opt.to);

  const googleFlights =
    fromIata && toIata
      ? `https://www.google.com/travel/flights?q=${encodeURIComponent(
          `Flights from ${fromIata} to ${toIata} on ${opt.date} one way`
        )}&curr=EUR&hl=${googleHl(loc)}`
      : undefined;

  if (opt.mode === 'aviao') {
    if ((provider.includes('ryanair') || provider.includes('malta air') || provider.includes('buzz') || provider.includes('lauda')) && fromIata && toIata) {
      const sitePath =
        loc === 'en' ? 'gb/en' : loc === 'es' ? 'es/es' : loc === 'fr' ? 'fr/fr' : loc === 'de' ? 'de/de' : 'pt/pt';
      const p = new URLSearchParams({
        adults: String(tb.ryrAdults),
        teens: String(tb.ryrTeens),
        children: String(tb.ryrChildren),
        infants: String(tb.ryrInfants),
        dateOut: opt.date,
        isConnectedFlight: 'false',
        isReturn: 'false',
        originIata: fromIata,
        destinationIata: toIata,
        tpAdults: String(tb.ryrAdults),
        tpTeens: String(tb.ryrTeens),
        tpChildren: String(tb.ryrChildren),
        tpInfants: String(tb.ryrInfants),
        tpStartDate: opt.date,
        tpOriginIata: fromIata,
        tpDestinationIata: toIata,
      });
      return {
        bookingUrl: `https://www.ryanair.com/${sitePath}/trip/flights/select?${p.toString()}`,
        compareUrl: googleFlights,
      };
    }
    if (provider.includes('easyjet') && fromIata && toIata) {
      const ejLocale = loc === 'en' ? 'en' : loc === 'es' ? 'es' : loc === 'fr' ? 'fr' : loc === 'de' ? 'de' : 'pt';
      return {
        bookingUrl: `https://www.easyjet.com/${ejLocale}/buy/flights?dep=${fromIata}&dest=${toIata}&dd=${opt.date}&ap=${tb.ejAdults}&cp=${tb.ejChildren}&ip=${tb.ejInfants}`,
        compareUrl: googleFlights,
      };
    }
    if (provider.includes('transavia') && fromIata && toIata) {
      const tvLocale = loc === 'en' ? 'en-EU' : loc === 'es' ? 'es-ES' : loc === 'fr' ? 'fr-FR' : loc === 'de' ? 'de-DE' : 'pt-PT';
      return {
        bookingUrl: `https://www.transavia.com/${tvLocale}/book-a-flight/flights/search/?routeSelection.departureStation=${fromIata}&routeSelection.arrivalStation=${toIata}&dateSelection.outboundDate=${opt.date}&passengers.adultCount=${tb.tvAdults}&passengers.childCount=${tb.tvChildren}&passengers.infantCount=${tb.tvInfants}`,
        compareUrl: googleFlights,
      };
    }
    for (const [key, url] of Object.entries(AIRLINE_HOME)) {
      if (provider.includes(key)) return { bookingUrl: url, compareUrl: googleFlights };
    }
    return { bookingUrl: googleFlights || `https://www.google.com/travel/flights?hl=${googleHl(loc)}`, compareUrl: googleFlights };
  }

  if (opt.mode === 'autocarro') {
    if (provider.includes('rede expressos')) {
      return { bookingUrl: 'https://rede-expressos.pt/pt' };
    }
    if (provider.includes('alsa')) {
      return { bookingUrl: 'https://www.alsa.com/pt/web/bus/home' };
    }
    const [d, m, y] = [opt.date.slice(8, 10), opt.date.slice(5, 7), opt.date.slice(0, 4)];
    const p = new URLSearchParams({
      route: `${opt.from}-${opt.to}`,
      rideDate: `${d}.${m}.${y}`,
      adult: String(tb.flixAdults),
      children: String(tb.flixChildren),
    });
    return { bookingUrl: `https://shop.flixbus.pt/search?${p.toString()}` };
  }

  if (opt.mode === 'comboio') {
    if (provider.includes('cp')) {
      return { bookingUrl: 'https://www.cp.pt/passageiros/pt/comprar-bilhetes' };
    }
    const p = new URLSearchParams({ origin: opt.from, destination: opt.to, outwardDate: opt.date });
    return { bookingUrl: `https://www.thetrainline.com/pt/search?${p.toString()}` };
  }

  if (opt.mode === 'ferry') {
    return { bookingUrl: `https://www.directferries.pt/` };
  }

  return {
    bookingUrl: `https://www.google.com/search?q=${encodeURIComponent(
      `${opt.provider} ${opt.from} ${opt.to} ${opt.date}`
    )}`,
  };
}

export function lodgingLink(args: {
  name: string;
  city: string;
  checkIn: string;
  checkOut: string;
  query: TripQuery;
  searchByPrice?: boolean;
}): string {
  const tb = classifyQueryTravelers(args.query);
  const p = new URLSearchParams({
    ss: args.searchByPrice ? args.city : `${args.name}, ${args.city}`,
    checkin: args.checkIn,
    checkout: args.checkOut,
    group_adults: String(tb.rawAdults),
    group_children: String(tb.childAges.length),
    no_rooms: String(tb.rooms),
  });
  for (const age of tb.childAges) {
    p.append('age', String(age));
  }
  if (args.searchByPrice) p.set('order', 'price');
  return `https://www.booking.com/searchresults.pt-pt.html?${p.toString()}`;
}
