import type {
  AccommodationStay,
  CategoryPlan,
  TransportLeg,
  TripSearchRequest,
} from '../types/travel';

export interface BookingLinkItem {
  kind: 'transporte' | 'alojamento';
  label: string;
  providerName: string;
  url: string;
}

const AIRLINE_URLS: Record<string, string> = {
  'tap air portugal': 'https://www.flytap.com/pt-pt/',
  ryanair: 'https://www.ryanair.com/pt/pt',
  easyjet: 'https://www.easyjet.com/pt',
  transavia: 'https://www.transavia.com/pt-PT/inicio/',
  vueling: 'https://www.vueling.com/pt',
  'wizz air': 'https://wizzair.com/pt-pt',
  iberia: 'https://www.iberia.com/pt/',
  'air france': 'https://www.airfrance.pt/',
  'british airways': 'https://www.britishairways.com/travel/home/public/pt_pt/',
  'ita airways': 'https://www.ita-airways.com/pt_pt',
  klm: 'https://www.klm.pt/',
  lufthansa: 'https://www.lufthansa.com/pt/pt/homepage',
  'turkish airlines': 'https://www.turkishairlines.com/pt-pt/',
  'air china': 'https://www.airchina.pt/',
  ana: 'https://www.ana.co.jp/en/pt/',
  emirates: 'https://www.emirates.com/pt/portuguese/',
  united: 'https://www.united.com/pt/pt',
  'delta air lines': 'https://pt.delta.com/',
};

export function buildTransportBookingUrl(
  leg: TransportLeg,
  _request: TripSearchRequest
): BookingLinkItem {
  const modeLower = leg.mode.toLowerCase();
  const providerLower = leg.provider.toLowerCase();

  if (providerLower.includes('cp') || (modeLower.includes('comboio') && providerLower.includes('cp'))) {
    return {
      kind: 'transporte',
      label: `${leg.from} → ${leg.to} (${leg.mode})`,
      providerName: 'CP — Comboios de Portugal',
      url: 'https://www.cp.pt/passageiros/pt/comprar-bilhetes',
    };
  }

  if (providerLower.includes('trainline') || modeLower.includes('comboio')) {
    return {
      kind: 'transporte',
      label: `${leg.from} → ${leg.to} (${leg.mode})`,
      providerName: 'Trainline',
      url: `https://www.thetrainline.com/pt?origin=${encodeURIComponent(leg.from)}&destination=${encodeURIComponent(leg.to)}`,
    };
  }

  if (providerLower.includes('rede expressos')) {
    return {
      kind: 'transporte',
      label: `${leg.from} → ${leg.to} (${leg.mode})`,
      providerName: 'Rede Expressos',
      url: 'https://rede-expressos.pt/pt',
    };
  }

  if (providerLower.includes('flixbus') || modeLower.includes('autocarro')) {
    return {
      kind: 'transporte',
      label: `${leg.from} → ${leg.to} (${leg.mode})`,
      providerName: 'FlixBus',
      url: `https://shop.flixbus.pt/search?route=${encodeURIComponent(`${leg.from}-${leg.to}`)}`,
    };
  }

  if (providerLower.includes('booking.com transfers') || (modeLower.includes('transfer') && !modeLower.includes('voo'))) {
    return {
      kind: 'transporte',
      label: `${leg.from} → ${leg.to} (${leg.mode})`,
      providerName: 'Booking.com Transfers',
      url: 'https://www.booking.com/taxi/index.pt-pt.html',
    };
  }

  // Redireciona diretamente para a página oficial da companhia aérea
  for (const [airlineKey, airlineUrl] of Object.entries(AIRLINE_URLS)) {
    if (providerLower.includes(airlineKey)) {
      return {
        kind: 'transporte',
        label: `${leg.from} → ${leg.to} (${leg.mode})`,
        providerName: leg.provider,
        url: airlineUrl,
      };
    }
  }

  return {
    kind: 'transporte',
    label: `${leg.from} → ${leg.to} (${leg.mode})`,
    providerName: leg.provider || 'TAP Air Portugal',
    url: 'https://www.flytap.com/pt-pt/',
  };
}

export function buildAccommodationBookingUrl(
  stay: AccommodationStay,
  request: TripSearchRequest
): BookingLinkItem {
  const adults = Math.max(
    1,
    request.travelers.filter((t) => t.age >= 18).length
  );
  const children = request.travelers.filter((t) => t.age < 18).length;
  const isGenericCitySearch = stay.hotelName.includes('(ver disponíveis)');

  const params = new URLSearchParams({
    ss: isGenericCitySearch ? stay.city : `${stay.hotelName}, ${stay.city}`,
    group_adults: String(adults),
    group_children: String(children),
    no_rooms: String(Math.max(1, Math.ceil((adults + children) / 2.5))),
  });

  if (stay.categoryLabel.includes('5★')) {
    params.set('nflt', 'class=5');
  } else if (stay.categoryLabel.includes('4★')) {
    params.set('nflt', 'class=4');
  } else if (stay.categoryLabel.includes('2★') || stay.categoryLabel.includes('3★')) {
    params.set('nflt', 'class=3;class=2');
  }

  if (request.dateMode === 'specific' && request.departureDate && request.returnDate) {
    params.set('checkin', request.departureDate);
    params.set('checkout', request.returnDate);
  }

  return {
    kind: 'alojamento',
    label: `${stay.hotelName} (${stay.city} · ${stay.nights} ${stay.nights === 1 ? 'noite' : 'noites'})`,
    providerName: 'Booking.com',
    url: `https://www.booking.com/searchresults.pt-pt.html?${params.toString()}`,
  };
}

export function buildCategoryBookingLinks(
  category: CategoryPlan,
  request: TripSearchRequest
): BookingLinkItem[] {
  const transportLinks = category.transports.map((leg) =>
    buildTransportBookingUrl(leg, request)
  );
  const stayLinks = category.accommodations.map((stay) =>
    buildAccommodationBookingUrl(stay, request)
  );
  return [...transportLinks, ...stayLinks];
}
