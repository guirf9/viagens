import type { TransportMode, TripQuery } from '../src/types/trip.js';
import { normalizeText } from './geo.js';

const CITY_IATA: Record<string, string> = {
  lisboa: 'LIS',
  porto: 'OPO',
  faro: 'FAO',
  algarve: 'FAO',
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

export function iataFor(city: string): string | null {
  const norm = normalizeText(city);
  for (const [k, code] of Object.entries(CITY_IATA)) {
    if (norm.includes(k)) return code;
  }
  return null;
}

const AIRLINE_HOME: Record<string, string> = {
  'tap air portugal': 'https://www.flytap.com/pt-pt/',
  tap: 'https://www.flytap.com/pt-pt/',
  vueling: 'https://www.vueling.com/pt',
  'wizz air': 'https://wizzair.com/pt-pt',
  iberia: 'https://www.iberia.com/pt/',
  'air france': 'https://www.airfrance.pt/',
  'british airways': 'https://www.britishairways.com/travel/home/public/pt_pt/',
  'ita airways': 'https://www.ita-airways.com/pt_pt',
  klm: 'https://www.klm.pt/',
  lufthansa: 'https://www.lufthansa.com/pt/pt/homepage',
  'turkish airlines': 'https://www.turkishairlines.com/pt-pt/',
  'air europa': 'https://www.aireuropa.com/pt/pt/home',
  volotea: 'https://www.volotea.com/pt/',
  binter: 'https://www.bintercanarias.com/pt/',
  azores: 'https://www.azoresairlines.pt/',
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

function passengers(query: TripQuery) {
  return { adults: Math.max(1, query.adults), children: Math.max(0, query.children) };
}

/** Link para a pesquisa do trajeto exato (um sentido) no site da operadora. */
export function transportLinks(opt: LinkInput, query: TripQuery): TransportLinks {
  const provider = normalizeText(opt.provider);
  const { adults, children } = passengers(query);
  const fromIata = iataFor(opt.from);
  const toIata = iataFor(opt.to);

  const googleFlights =
    fromIata && toIata
      ? `https://www.google.com/travel/flights?q=${encodeURIComponent(
          `Flights from ${fromIata} to ${toIata} on ${opt.date} one way`
        )}&curr=EUR&hl=pt-PT`
      : undefined;

  if (opt.mode === 'aviao') {
    if (provider.includes('ryanair') && fromIata && toIata) {
      const p = new URLSearchParams({
        adults: String(adults),
        teens: '0',
        children: String(children),
        infants: '0',
        dateOut: opt.date,
        isReturn: 'false',
        originIata: fromIata,
        destinationIata: toIata,
      });
      return {
        bookingUrl: `https://www.ryanair.com/pt/pt/trip/flights/select?${p.toString()}`,
        compareUrl: googleFlights,
      };
    }
    if (provider.includes('easyjet') && fromIata && toIata) {
      return {
        bookingUrl: `https://www.easyjet.com/pt/comprar-voos?dep=${fromIata}&dest=${toIata}&dd=${opt.date}&ap=${adults}&cp=${children}&ip=0`,
        compareUrl: googleFlights,
      };
    }
    if (provider.includes('transavia') && fromIata && toIata) {
      return {
        bookingUrl: `https://www.transavia.com/pt-PT/reservar-voo/voos/pesquisar/?routeSelection.departureStation=${fromIata}&routeSelection.arrivalStation=${toIata}&dateSelection.outboundDate=${opt.date}&passengers.adultCount=${adults}&passengers.childCount=${children}&passengers.infantCount=0`,
        compareUrl: googleFlights,
      };
    }
    for (const [key, url] of Object.entries(AIRLINE_HOME)) {
      if (provider.includes(key)) return { bookingUrl: url, compareUrl: googleFlights };
    }
    return { bookingUrl: googleFlights || 'https://www.google.com/travel/flights?hl=pt-PT', compareUrl: googleFlights };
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
      adult: String(adults),
      children: String(children),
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
  const { adults, children } = passengers(args.query);
  const persons = adults + children;
  const p = new URLSearchParams({
    ss: args.searchByPrice ? args.city : `${args.name}, ${args.city}`,
    checkin: args.checkIn,
    checkout: args.checkOut,
    group_adults: String(adults),
    group_children: String(children),
    no_rooms: String(Math.max(1, Math.ceil(persons / 2))),
  });
  if (args.searchByPrice) p.set('order', 'price');
  return `https://www.booking.com/searchresults.pt-pt.html?${p.toString()}`;
}
