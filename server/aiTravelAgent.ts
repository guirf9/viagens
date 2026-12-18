import type {
  CategoryPlan,
  PriceTierId,
  TransportComparisonOption,
  TransportLeg,
  AccommodationStay,
  TripPlanResponse,
  TripSearchRequest,
} from '../src/types/travel.js';
import {
  fetchAmadeusFlights,
  fetchAmadeusHotels,
  type LiveFlightOffer,
  type LiveHotelOffer,
} from './livePricing.js';

interface DestinationProfile {
  region: 'portugal' | 'europe' | 'longhaul';
  /** Preço médio realista ida+volta em Económica por adulto (EUR) */
  roundTripFlightEcon: number;
  flightDuration: string;
  airlines: { econ: string; reg: string; cls: string };
  trainAvailableFromPT: boolean;
  busAvailableFromPT: boolean;
  busProvider: string;
  busRoundTripEcon: number;
  busDuration: string;
  hotelNightRates: { econ: number; reg: number; cls: number };
  zones: { econ: string; reg: string; cls: string };
  /** Apenas hotéis reais, conhecidos e reserváveis */
  hotels: { econ: string[]; reg: string[]; cls: string[] };
}

const DESTINATION_PROFILES: Record<string, DestinationProfile> = {
  paris: {
    region: 'europe',
    roundTripFlightEcon: 130,
    flightDuration: '2h 35m',
    airlines: { econ: 'Transavia', reg: 'TAP Air Portugal', cls: 'Air France' },
    trainAvailableFromPT: false,
    busAvailableFromPT: true,
    busProvider: 'FlixBus',
    busRoundTripEcon: 98,
    busDuration: '19h – 22h (direto/noturno)',
    hotelNightRates: { econ: 88, reg: 175, cls: 480 },
    zones: { econ: 'Montmartre / Gare du Nord', reg: 'Le Marais / Saint-Germain', cls: 'Place Vendôme / Champs-Élysées' },
    hotels: {
      econ: ['Generator Paris', 'Ibis Styles Paris Montmartre Nord', 'The People Paris Marais'],
      reg: ['Hôtel Fabric', 'citizenM Paris Gare de Lyon', 'Hôtel Bourg Tibourg'],
      cls: ['Le Bristol Paris', 'Hôtel Plaza Athénée', 'Shangri-La Paris'],
    },
  },
  roma: {
    region: 'europe',
    roundTripFlightEcon: 120,
    flightDuration: '2h 55m',
    airlines: { econ: 'Ryanair', reg: 'TAP Air Portugal', cls: 'ITA Airways' },
    trainAvailableFromPT: false,
    busAvailableFromPT: false,
    busProvider: 'FlixBus',
    busRoundTripEcon: 0,
    busDuration: '',
    hotelNightRates: { econ: 82, reg: 165, cls: 450 },
    zones: { econ: 'Termini / San Lorenzo', reg: 'Trastevere / Repubblica', cls: 'Piazza di Spagna / Via Veneto' },
    hotels: {
      econ: ['The RomeHello', 'Generator Rome', 'Hotel Contilia'],
      reg: ['Hotel Artemide', 'Chapter Roma', 'The Hoxton, Rome'],
      cls: ['Hotel Hassler Roma', 'Six Senses Rome', 'Anantara Palazzo Naiadi Rome'],
    },
  },
  florença: {
    region: 'europe',
    roundTripFlightEcon: 145,
    flightDuration: '2h 50m',
    airlines: { econ: 'Vueling', reg: 'TAP Air Portugal', cls: 'ITA Airways' },
    trainAvailableFromPT: false,
    busAvailableFromPT: false,
    busProvider: 'FlixBus',
    busRoundTripEcon: 0,
    busDuration: '',
    hotelNightRates: { econ: 85, reg: 170, cls: 460 },
    zones: { econ: 'Santa Maria Novella', reg: 'Centro Histórico / Duomo', cls: 'Lungarno / Oltrarno' },
    hotels: {
      econ: ['Plus Florence', 'Ostello Bello Firenze', 'B&B Hotel Firenze Nuovo Palazzo di Giustizia'],
      reg: ['Hotel Spadai', '25hours Hotel Florence Piazza San Paolino', 'Hotel Brunelleschi'],
      cls: ['Four Seasons Hotel Firenze', 'The St. Regis Florence', 'Hotel Savoy Florence'],
    },
  },
  veneza: {
    region: 'europe',
    roundTripFlightEcon: 135,
    flightDuration: '2h 55m',
    airlines: { econ: 'Ryanair', reg: 'TAP Air Portugal', cls: 'ITA Airways' },
    trainAvailableFromPT: false,
    busAvailableFromPT: false,
    busProvider: 'FlixBus',
    busRoundTripEcon: 0,
    busDuration: '',
    hotelNightRates: { econ: 95, reg: 190, cls: 520 },
    zones: { econ: 'Mestre / Cannaregio', reg: 'San Polo / Dorsoduro', cls: 'San Marco / Grande Canal' },
    hotels: {
      econ: ['Generator Venice', 'Anda Venice Hostel', 'Hotel Plaza Venice'],
      reg: ['H10 Palazzo Canova', 'Hotel Moresco', 'Ca’ Sagredo Hotel'],
      cls: ['The Gritti Palace', 'Belmond Hotel Cipriani', 'Aman Venice'],
    },
  },
  madrid: {
    region: 'europe',
    roundTripFlightEcon: 78,
    flightDuration: '1h 20m',
    airlines: { econ: 'Ryanair', reg: 'Iberia', cls: 'Iberia' },
    trainAvailableFromPT: true,
    busAvailableFromPT: true,
    busProvider: 'FlixBus',
    busRoundTripEcon: 44,
    busDuration: '7h 30m (direto centro a centro)',
    hotelNightRates: { econ: 75, reg: 150, cls: 390 },
    zones: { econ: 'Lavapiés / Atocha', reg: 'Malasaña / Gran Vía', cls: 'Salamanca / Retiro' },
    hotels: {
      econ: ['The Hat Madrid', 'Generator Madrid', 'ibis Madrid Centro las Ventas'],
      reg: ['Room Mate Óscar', 'Only YOU Boutique Hotel Madrid', 'Dear Hotel Madrid'],
      cls: ['Mandarin Oriental Ritz, Madrid', 'Four Seasons Hotel Madrid', 'Rosewood Villa Magna'],
    },
  },
  barcelona: {
    region: 'europe',
    roundTripFlightEcon: 88,
    flightDuration: '1h 50m',
    airlines: { econ: 'Vueling', reg: 'TAP Air Portugal', cls: 'Iberia' },
    trainAvailableFromPT: true,
    busAvailableFromPT: true,
    busProvider: 'FlixBus',
    busRoundTripEcon: 78,
    busDuration: '14h – 16h',
    hotelNightRates: { econ: 82, reg: 168, cls: 420 },
    zones: { econ: 'El Raval / Sants', reg: 'Eixample / El Born', cls: 'Passeig de Gràcia / Barceloneta' },
    hotels: {
      econ: ['Generator Barcelona', 'Casa Gracia', 'ibis Styles Barcelona City Bogatell'],
      reg: ['H10 Casa Mimosa', 'Yurbban Passage Hotel & Spa', 'Hotel Praktik Èssens'],
      cls: ['Mandarin Oriental, Barcelona', 'Hotel Arts Barcelona', 'Monument Hotel'],
    },
  },
  londres: {
    region: 'europe',
    roundTripFlightEcon: 105,
    flightDuration: '2h 40m',
    airlines: { econ: 'EasyJet', reg: 'TAP Air Portugal', cls: 'British Airways' },
    trainAvailableFromPT: false,
    busAvailableFromPT: false,
    busProvider: 'FlixBus',
    busRoundTripEcon: 0,
    busDuration: '',
    hotelNightRates: { econ: 98, reg: 195, cls: 520 },
    zones: { econ: 'King’s Cross / Paddington', reg: 'Covent Garden / South Bank', cls: 'Mayfair / Knightsbridge' },
    hotels: {
      econ: ['Point A Hotel London Kings Cross', 'Wombat’s City Hostel London', 'hub by Premier Inn London King’s Cross'],
      reg: ['The Hoxton, Holborn', 'citizenM Tower of London', 'The Resident Soho'],
      cls: ['The Savoy', 'Claridge’s', 'Rosewood London'],
    },
  },
  amesterdao: {
    region: 'europe',
    roundTripFlightEcon: 135,
    flightDuration: '2h 55m',
    airlines: { econ: 'Transavia', reg: 'KLM', cls: 'KLM' },
    trainAvailableFromPT: false,
    busAvailableFromPT: false,
    busProvider: 'FlixBus',
    busRoundTripEcon: 0,
    busDuration: '',
    hotelNightRates: { econ: 95, reg: 185, cls: 460 },
    zones: { econ: 'Amsterdam Noord / Sloterdijk', reg: 'Jordaan / De Pijp', cls: 'Canal Ring / Museumkwartier' },
    hotels: {
      econ: ['ClinkNOORD Hostel', 'ibis Amsterdam Centre Stopera', 'Generator Amsterdam'],
      reg: ['Hotel Mercier', 'citizenM Amstel Amsterdam', 'The Hoxton, Amsterdam'],
      cls: ['Waldorf Astoria Amsterdam', 'Pulitzer Amsterdam', 'Conservatorium Hotel'],
    },
  },
  porto: {
    region: 'portugal',
    roundTripFlightEcon: 36,
    flightDuration: '2h 55m (Alfa Pendular)',
    airlines: { econ: 'Rede Expressos', reg: 'CP — Comboios de Portugal', cls: 'TAP Air Portugal' },
    trainAvailableFromPT: true,
    busAvailableFromPT: true,
    busProvider: 'Rede Expressos',
    busRoundTripEcon: 24,
    busDuration: '3h 15m (direto)',
    hotelNightRates: { econ: 62, reg: 125, cls: 290 },
    zones: { econ: 'Campanhã / Boavista', reg: 'Baixa / Cedofeita', cls: 'Ribeira / Foz do Douro' },
    hotels: {
      econ: ['Selina Porto', 'Moov Hotel Porto Centro', 'Gallery Hostel'],
      reg: ['NH Collection Porto Batalha', 'Torel Avantgarde', 'Maison Albar Hotels Le Monumental Palace'],
      cls: ['The Yeatman', 'Vila Foz Hotel & SPA', 'InterContinental Porto - Palácio das Cardosas'],
    },
  },
  lisboa: {
    region: 'portugal',
    roundTripFlightEcon: 36,
    flightDuration: '2h 55m (Alfa Pendular)',
    airlines: { econ: 'Rede Expressos', reg: 'CP — Comboios de Portugal', cls: 'TAP Air Portugal' },
    trainAvailableFromPT: true,
    busAvailableFromPT: true,
    busProvider: 'Rede Expressos',
    busRoundTripEcon: 24,
    busDuration: '3h 15m (direto)',
    hotelNightRates: { econ: 68, reg: 135, cls: 320 },
    zones: { econ: 'Arroios / Saldanha', reg: 'Baixa / Chiado', cls: 'Avenida da Liberdade / Lapa' },
    hotels: {
      econ: ['Yes! Lisbon Hostel', 'Selina Secret Garden Lisbon', 'ibis Lisboa Liberdade'],
      reg: ['AlmaLusa Baixa/Chiado', 'H10 Duque de Loulé', 'The Vintage Hotel & Spa Lisbon'],
      cls: ['Four Seasons Hotel Ritz Lisbon', 'Verride Palácio Santa Catarina', 'Olissippo Lapa Palace'],
    },
  },
  algarve: {
    region: 'portugal',
    roundTripFlightEcon: 34,
    flightDuration: '2h 45m',
    airlines: { econ: 'Rede Expressos', reg: 'CP — Comboios de Portugal', cls: 'TAP Air Portugal' },
    trainAvailableFromPT: true,
    busAvailableFromPT: true,
    busProvider: 'Rede Expressos',
    busRoundTripEcon: 26,
    busDuration: '3h 20m (direto)',
    hotelNightRates: { econ: 65, reg: 135, cls: 340 },
    zones: { econ: 'Faro / Portimão', reg: 'Lagos / Carvoeiro', cls: 'Quinta do Lago / Vilamoura' },
    hotels: {
      econ: ['Hotel Faro & Beach Club', 'Jupiter Marina Hotel', 'Casa d’Alagoa'],
      reg: ['Tivoli Carvoeiro Algarve Resort', '3HB Faro', 'Pousada Palácio de Estói'],
      cls: ['Pine Cliffs Hotel, a Luxury Collection Resort', 'Conrad Algarve', 'Vila Vita Parc Resort & Spa'],
    },
  },
  toquio: {
    region: 'longhaul',
    roundTripFlightEcon: 790,
    flightDuration: '14h 30m (1 escala)',
    airlines: { econ: 'Turkish Airlines', reg: 'KLM', cls: 'ANA' },
    trainAvailableFromPT: false,
    busAvailableFromPT: false,
    busProvider: 'FlixBus',
    busRoundTripEcon: 0,
    busDuration: '',
    hotelNightRates: { econ: 85, reg: 185, cls: 560 },
    zones: { econ: 'Asakusa / Ueno', reg: 'Shinjuku / Shibuya', cls: 'Ginza / Marunouchi' },
    hotels: {
      econ: ['APA Hotel Asakusa Ekimae', 'Sotetsu Fresa Inn Higashi Shinjuku', 'UNPLAN Shinjuku'],
      reg: ['Hotel Groove Shinjuku, A PARKROYAL Hotel', 'sequence MIYASHITA PARK', 'Mitsui Garden Hotel Ginza Premier'],
      cls: ['Aman Tokyo', 'Park Hyatt Tokyo', 'The Peninsula Tokyo'],
    },
  },
  'nova iorque': {
    region: 'longhaul',
    roundTripFlightEcon: 520,
    flightDuration: '8h 10m',
    airlines: { econ: 'TAP Air Portugal', reg: 'TAP Air Portugal', cls: 'TAP Air Portugal' },
    trainAvailableFromPT: false,
    busAvailableFromPT: false,
    busProvider: 'FlixBus',
    busRoundTripEcon: 0,
    busDuration: '',
    hotelNightRates: { econ: 145, reg: 265, cls: 650 },
    zones: { econ: 'Queens / Brooklyn', reg: 'Midtown / Chelsea', cls: 'Upper East Side / SoHo' },
    hotels: {
      econ: ['Pod 51', 'HI New York City Hostel', 'Moxy NYC Times Square'],
      reg: ['Arlo NoMad', 'The Hoxton, Williamsburg', 'citizenM New York Bowery'],
      cls: ['The Plaza', 'Aman New York', 'The St. Regis New York'],
    },
  },
};

function normalizeKey(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function getProfile(city: string): { profile: DestinationProfile; isVerifiedCatalog: boolean } {
  const key = normalizeKey(city);
  for (const [k, profile] of Object.entries(DESTINATION_PROFILES)) {
    const normK = normalizeKey(k);
    if (key.includes(normK) || normK.includes(key)) {
      return { profile, isVerifiedCatalog: true };
    }
  }
  return {
    isVerifiedCatalog: false,
    profile: {
      region: 'europe',
      roundTripFlightEcon: 140,
      flightDuration: '2h 50m',
      airlines: { econ: 'Ryanair', reg: 'TAP Air Portugal', cls: 'Air France' },
      trainAvailableFromPT: false,
      busAvailableFromPT: true,
      busProvider: 'FlixBus',
      busRoundTripEcon: 85,
      busDuration: 'Consultar rota direta',
      hotelNightRates: { econ: 80, reg: 155, cls: 380 },
      zones: { econ: 'Zona com acesso a metro', reg: 'Centro da cidade', cls: 'Zona exclusiva / Central' },
      hotels: {
        econ: [`Alojamento 2★/3★ em ${city} (ver disponíveis)`],
        reg: [`Hotel 4★ em ${city} (ver disponíveis)`],
        cls: [`Hotel 5★ Luxo em ${city} (ver disponíveis)`],
      },
    },
  };
}

function classifyAges(ages: number[]) {
  let babies = 0;
  let children = 0;
  let youths = 0;
  let adults = 0;
  let seniors = 0;

  for (const age of ages) {
    if (age < 2) babies++;
    else if (age <= 11) children++;
    else if (age <= 17) youths++;
    else if (age <= 64) adults++;
    else seniors++;
  }

  const transportUnits =
    babies * 0.1 + children * 0.75 + youths * 0.95 + adults * 1.0 + seniors * 0.92;

  const bedCount = children + youths + adults + seniors;
  const roomsNeeded = Math.max(1, Math.ceil(bedCount / 2.5));

  const parts: string[] = [];
  if (adults) parts.push(`${adults} ${adults === 1 ? 'adulto' : 'adultos'}`);
  if (seniors) parts.push(`${seniors} ${seniors === 1 ? 'sénior (65+)' : 'seniores (65+)'}`);
  if (youths) parts.push(`${youths} ${youths === 1 ? 'jovem (12-17)' : 'jovens (12-17)'}`);
  if (children) parts.push(`${children} ${children === 1 ? 'criança (2-11)' : 'crianças (2-11)'}`);
  if (babies) parts.push(`${babies} ${babies === 1 ? 'bebé (<2)' : 'bebés (<2)'}`);

  return {
    babies,
    children,
    youths,
    adults,
    seniors,
    transportUnits: Math.max(1, transportUnits),
    roomsNeeded,
    summaryText: parts.join(', '),
    hasKids: babies + children > 0,
    hasSeniors: seniors > 0,
  };
}

function computeNights(req: TripSearchRequest): { nights: number; datesLabel: string } {
  if (req.dateMode === 'specific' && req.departureDate && req.returnDate) {
    const start = new Date(req.departureDate);
    const end = new Date(req.returnDate);
    const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    const nights = Math.max(1, isNaN(diff) ? 5 : diff);
    const fmt = (d: Date) =>
      d.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short', year: 'numeric' });
    return {
      nights,
      datesLabel: `${fmt(start)} → ${fmt(end)} (${nights} ${nights === 1 ? 'noite' : 'noites'})`,
    };
  }

  const prefMap = {
    any: 'qualquer dia da semana',
    weekend: 'incluindo fim de semana',
    midweek: 'a meio da semana (tarifas mais baixas)',
  };
  const nights = Math.max(1, req.flexibleNights || 5);
  return {
    nights,
    datesLabel: `Flexível em ${req.flexibleMonth || 'próximos meses'} · ${nights} noites (${prefMap[req.flexiblePreference]})`,
  };
}

function getSeasonMultiplier(req: TripSearchRequest): number {
  const text =
    req.dateMode === 'specific'
      ? req.departureDate
      : req.flexibleMonth.toLowerCase();

  // Julho, Agosto, Dezembro (Natal), Abril (Páscoa) tendem a ser época alta
  if (
    text.includes('-07-') ||
    text.includes('-08-') ||
    text.includes('-12-') ||
    text.includes('julho') ||
    text.includes('agosto') ||
    text.includes('natal') ||
    text.includes('páscoa')
  ) {
    return 1.22;
  }
  if (text.includes('-01-') || text.includes('-02-') || text.includes('-11-') || text.includes('janeiro') || text.includes('fevereiro') || text.includes('novembro')) {
    return 0.88;
  }
  return 1.0;
}

function buildRoomSetup(
  tier: PriceTierId,
  ageStats: ReturnType<typeof classifyAges>,
  refinement?: string
): string {
  const { roomsNeeded, hasKids, babies, hasSeniors } = ageStats;
  const cribNote = babies > 0 ? ' + berço' : '';
  const seniorNote = hasSeniors ? ' (com elevador)' : '';
  const poolNote = refinement?.toLowerCase().includes('piscina') ? ' · Piscina' : '';

  if (tier === 'economica') {
    if (hasKids) {
      return `${roomsNeeded} ${roomsNeeded === 1 ? 'Quarto Familiar' : 'Quartos Familiares'} Standard${cribNote}${poolNote}`;
    }
    return `${roomsNeeded} ${roomsNeeded === 1 ? 'Quarto Duplo/Twin' : 'Quartos Duplos/Twin'} Económico${cribNote}`;
  }

  if (tier === 'regular') {
    if (hasKids) {
      return `${roomsNeeded} ${roomsNeeded === 1 ? 'Quarto Familiar Superior' : 'Quartos Comunicantes'}${cribNote}${seniorNote}${poolNote}`;
    }
    return `${roomsNeeded} ${roomsNeeded === 1 ? 'Quarto Superior' : 'Quartos Superiores'}${seniorNote}${poolNote}`;
  }

  return `${roomsNeeded} ${roomsNeeded === 1 ? 'Suite Júnior / Familiar VIP' : 'Suites Comunicantes VIP'}${cribNote}${seniorNote}${poolNote}`;
}

function buildTierPlan(
  tier: PriceTierId,
  req: TripSearchRequest,
  citiesPlan: { city: string; nights: number }[],
  ageStats: ReturnType<typeof classifyAges>
): CategoryPlan {
  const origin = req.origin.trim() || 'Lisboa';
  const mainDest = citiesPlan[0].city;
  const { profile: mainProfile } = getProfile(mainDest);
  const preferTrain = req.refinementPrompt?.toLowerCase().includes('comboio');
  const preferBus = req.refinementPrompt?.toLowerCase().includes('autocarro');

  const tierConfig = {
    economica: {
      name: 'Económica' as const,
      tagline: 'O essencial bem pensado para maximizar o orçamento',
      badge: 'Melhor Preço',
      flightMult: 1.0,
      board: 'Só alojamento',
      stars: '2★ / 3★ ou Hostel Privado',
      perks: [
        'Mala de cabine pequena incluída',
        'Check-in online prioritário',
        'Alojamento próximo de transportes públicos',
      ],
    },
    regular: {
      name: 'Regular' as const,
      tagline: 'Equilíbrio ideal entre conforto, localização e valor',
      badge: 'Mais Escolhida',
      flightMult: 1.65,
      board: 'Pequeno-almoço incluído',
      stars: '4★ Boutique / Central',
      perks: [
        'Bagagem de porão + seleção de lugares juntos',
        'Pequeno-almoço buffet diário',
        'Cancelamento flexível na maioria das tarifas',
      ],
    },
    classe: {
      name: 'Classe' as const,
      tagline: 'Experiência de luxo, privacidade e zero preocupações',
      badge: 'Experiência Premium',
      flightMult: 3.1,
      board: 'Meia pensão / Pequeno-almoço gourmet',
      stars: '5★ Luxo / Resort',
      perks: [
        'Acesso a Lounge VIP + Fast Track no aeroporto',
        'Classe Executiva + hotéis 5★ de referência',
        'Late check-out e concierge dedicado',
      ],
    },
  }[tier];

  const flexDiscount =
    req.dateMode === 'flexible' && req.flexiblePreference === 'midweek' ? 0.9 : 1.0;
  const seasonMult = getSeasonMultiplier(req);

  const transports: TransportLeg[] = [];
  const lastCity = citiesPlan[citiesPlan.length - 1].city;
  const { profile: lastProfile } = getProfile(lastCity);

  // 1. Ida — compara avião vs autocarro vs comboio e escolhe o mais vantajoso para a categoria
  const busIsCheaperThanFlight =
    mainProfile.busAvailableFromPT &&
    mainProfile.busRoundTripEcon > 0 &&
    mainProfile.busRoundTripEcon < mainProfile.roundTripFlightEcon;
  const useBusIda =
    tier !== 'classe' &&
    mainProfile.busAvailableFromPT &&
    (preferBus || (tier === 'economica' && busIsCheaperThanFlight));
  const useTrainIda =
    !useBusIda &&
    (mainProfile.region === 'portugal' || (preferTrain && mainProfile.trainAvailableFromPT)) &&
    tier !== 'classe';

  const idaSingleEcon = useBusIda
    ? mainProfile.busRoundTripEcon / 2
    : mainProfile.roundTripFlightEcon / 2;
  const idaPrice = Math.round(
    idaSingleEcon *
      (useBusIda ? 1.0 : tierConfig.flightMult) *
      flexDiscount *
      seasonMult *
      ageStats.transportUnits
  );

  transports.push({
    legType: 'ida',
    from: origin,
    to: mainDest,
    mode: useBusIda
      ? 'Autocarro Expresso'
      : useTrainIda
        ? 'Comboio Alfa Pendular / Rápido'
        : tier === 'classe'
          ? 'Voo Executivo'
          : 'Voo Direto',
    provider: useBusIda
      ? mainProfile.busProvider
      : useTrainIda
        ? mainProfile.region === 'portugal'
          ? 'CP — Comboios de Portugal'
          : 'Trainline'
        : tier === 'economica'
          ? mainProfile.airlines.econ
          : tier === 'regular'
            ? mainProfile.airlines.reg
            : mainProfile.airlines.cls,
    classLabel: useBusIda
      ? 'Lugar Reservado + Bagagem'
      : tier === 'economica'
        ? 'Tarifa Basic'
        : tier === 'regular'
          ? 'Tarifa Classic / Flex'
          : 'Business / Executiva',
    duration: useBusIda ? mainProfile.busDuration : mainProfile.flightDuration,
    scheduleHint: useBusIda
      ? 'Partida do terminal central (sem taxas de aeroporto)'
      : tier === 'economica'
        ? 'Partida matinal ou noturna'
        : tier === 'regular'
          ? 'Horário diurno confortável'
          : 'Horário flexível à escolha',
    price: idaPrice,
    notes: useBusIda
      ? 'Opção mais económica de centro a centro, com mala incluída.'
      : 'Valor estimado — clique para confirmar a tarifa ao vivo diretamente na operadora.',
  });

  // 2. Intercidades
  for (let i = 0; i < citiesPlan.length - 1; i++) {
    const fromCity = citiesPlan[i].city;
    const toCity = citiesPlan[i + 1].city;
    const interBase = tier === 'economica' ? 24 : tier === 'regular' ? 48 : 115;
    const interPrice = Math.round(interBase * ageStats.transportUnits);

    transports.push({
      legType: 'intercidades',
      from: fromCity,
      to: toCity,
      mode:
        tier === 'economica'
          ? 'Autocarro Expresso'
          : tier === 'regular'
            ? 'Comboio Alta Velocidade'
            : 'Comboio 1ª Classe / Transfer Privado',
      provider:
        tier === 'economica'
          ? 'FlixBus'
          : tier === 'regular'
            ? 'Trainline'
            : 'Booking.com Transfers',
      classLabel:
        tier === 'economica' ? 'Económica' : tier === 'regular' ? 'Conforto' : '1ª Classe / Privado',
      duration: '1h 45m – 3h 30m',
      scheduleHint: 'Após check-out (11h00)',
      price: interPrice,
      notes: `Ligação direta entre ${fromCity} e ${toCity}.`,
    });
  }

  // 3. Regresso
  const regSingleEcon = useBusIda
    ? (lastProfile.busRoundTripEcon || mainProfile.busRoundTripEcon) / 2
    : lastProfile.roundTripFlightEcon / 2;
  const regPrice = Math.round(
    regSingleEcon *
      (useBusIda ? 1.0 : tierConfig.flightMult) *
      flexDiscount *
      seasonMult *
      ageStats.transportUnits
  );

  transports.push({
    legType: 'regresso',
    from: lastCity,
    to: origin,
    mode: useBusIda
      ? 'Autocarro Expresso'
      : useTrainIda
        ? 'Comboio Alfa Pendular / Rápido'
        : tier === 'classe'
          ? 'Voo Executivo'
          : 'Voo de Regresso',
    provider: useBusIda
      ? lastProfile.busProvider || mainProfile.busProvider
      : useTrainIda
        ? lastProfile.region === 'portugal'
          ? 'CP — Comboios de Portugal'
          : 'Trainline'
        : tier === 'economica'
          ? lastProfile.airlines.econ
          : tier === 'regular'
            ? lastProfile.airlines.reg
            : lastProfile.airlines.cls,
    classLabel: useBusIda
      ? 'Lugar Reservado + Bagagem'
      : tier === 'economica'
        ? 'Tarifa Basic'
        : tier === 'regular'
          ? 'Tarifa Classic / Flex'
          : 'Business / Executiva',
    duration: useBusIda
      ? lastProfile.busDuration || mainProfile.busDuration
      : lastProfile.flightDuration,
    scheduleHint: useBusIda
      ? 'Regresso direto ao terminal central'
      : tier === 'economica'
        ? 'Regresso final do dia'
        : tier === 'regular'
          ? 'Regresso à tarde'
          : 'Regresso flexível',
    price: regPrice,
    notes: useBusIda
      ? 'Regresso direto de autocarro com bagagem incluída.'
      : 'Valor estimado — clique para confirmar a tarifa ao vivo diretamente na operadora.',
  });

  // Alojamentos (apenas hotéis reais verificados ou pesquisa direta filtrada por categoria)
  const accommodations: AccommodationStay[] = citiesPlan.map((stop, idx) => {
    const { profile: prof } = getProfile(stop.city);
    const hotelPool =
      tier === 'economica'
        ? prof.hotels.econ
        : tier === 'regular'
          ? prof.hotels.reg
          : prof.hotels.cls;
    const hotelName = hotelPool[idx % hotelPool.length];
    const zone =
      tier === 'economica'
        ? prof.zones.econ
        : tier === 'regular'
          ? prof.zones.reg
          : prof.zones.cls;

    const baseNight =
      tier === 'economica'
        ? prof.hotelNightRates.econ
        : tier === 'regular'
          ? prof.hotelNightRates.reg
          : prof.hotelNightRates.cls;

    const pricePerNight = Math.round(
      baseNight * ageStats.roomsNeeded * flexDiscount * seasonMult
    );
    const totalStay = pricePerNight * stop.nights;

    const highlights: string[] = [];
    if (ageStats.hasKids) highlights.push('Adequado a famílias e crianças');
    if (ageStats.hasSeniors) highlights.push('Elevador e zona acessível');
    if (tier === 'economica') highlights.push('Excelente relação qualidade/preço');
    if (tier === 'regular') highlights.push('Localização central bem avaliada');
    if (tier === 'classe') highlights.push('Hotel 5★ reservável de referência');

    return {
      city: stop.city,
      nights: stop.nights,
      hotelName,
      categoryLabel: tierConfig.stars,
      zone,
      boardType: tierConfig.board,
      roomSetup: buildRoomSetup(tier, ageStats, req.refinementPrompt),
      pricePerNight,
      totalPrice: totalStay,
      highlights,
    };
  });

  const transportTotal = transports.reduce((acc, t) => acc + t.price, 0);
  const accommodationTotal = accommodations.reduce((acc, a) => acc + a.totalPrice, 0);
  const totalPrice = transportTotal + accommodationTotal;
  const travelerCount = Math.max(1, req.travelers.length);

  const aiTipMap: Record<PriceTierId, string> = {
    economica:
      ageStats.hasKids
        ? `Mesmo na opção Económica, selecionei alojamentos familiares reais e lugares juntos para as crianças (${ageStats.summaryText}).`
        : `Ideal para poupar nas deslocações e investir em experiências locais. Confirme os valores finais nos links diretos.`,
    regular:
      req.dateMode === 'flexible'
        ? `Com datas flexíveis, esta categoria oferece o melhor retorno: hotéis 4★ reais e bem situados com voos diretos.`
        : `A escolha mais equilibrada para ${travelerCount} ${travelerCount === 1 ? 'viajante' : 'viajantes'}: hotéis 4★ reserváveis e voos em horários cómodos.`,
    classe:
      citiesPlan.length > 1
        ? `Para ${citiesPlan.length} cidades, combina hotéis 5★ icónicos e classe executiva com total conforto.`
        : `Desenhada para conforto absoluto: classe executiva e hotéis 5★ reais adaptados às idades do grupo.`,
  };

  return {
    id: tier,
    name: tierConfig.name,
    tagline: tierConfig.tagline,
    badge: tierConfig.badge,
    totalPrice,
    pricePerPerson: Math.round(totalPrice / travelerCount),
    transportTotal,
    accommodationTotal,
    transports,
    accommodations,
    aiTip: aiTipMap[tier],
    includedPerks: tierConfig.perks,
  };
}

function buildTransportComparisons(
  req: TripSearchRequest,
  mainProfile: DestinationProfile,
  ageStats: ReturnType<typeof classifyAges>,
  seasonMult: number,
  liveFlights: LiveFlightOffer[] | null
): TransportComparisonOption[] {
  if (liveFlights && liveFlights.length > 0) {
    const sorted = [...liveFlights].sort((a, b) => a.priceTotal - b.priceTotal);
    const uniqueByCarrier: LiveFlightOffer[] = [];
    for (const offer of sorted) {
      if (!uniqueByCarrier.some((u) => u.carrierName === offer.carrierName && u.cabin === offer.cabin)) {
        uniqueByCarrier.push(offer);
      }
      if (uniqueByCarrier.length >= 5) break;
    }
    return uniqueByCarrier.map((offer, idx) => ({
      provider: offer.carrierName,
      mode: offer.cabin === 'BUSINESS' ? 'Voo Executivo' : 'Voo',
      duration: offer.duration,
      stopsLabel: offer.stops === 0 ? 'Direto' : `${offer.stops} escala`,
      estimatedRoundTripPrice: offer.priceTotal,
      recommendedFor:
        offer.cabin === 'BUSINESS'
          ? 'classe'
          : idx === 0
            ? 'economica'
            : 'regular',
      isLivePrice: true,
    }));
  }

  const base = mainProfile.roundTripFlightEcon * seasonMult * ageStats.transportUnits;
  const options: TransportComparisonOption[] = [
    {
      provider: mainProfile.airlines.econ,
      mode: mainProfile.region === 'portugal' ? 'Autocarro Expresso' : 'Voo Low-Cost',
      duration: mainProfile.flightDuration,
      stopsLabel: 'Direto',
      estimatedRoundTripPrice: Math.round(base),
      recommendedFor: 'economica',
      isLivePrice: false,
    },
    {
      provider: mainProfile.airlines.reg,
      mode: mainProfile.region === 'portugal' ? 'Comboio Alfa Pendular' : 'Voo Regular',
      duration: mainProfile.flightDuration,
      stopsLabel: 'Direto',
      estimatedRoundTripPrice: Math.round(base * 1.65),
      recommendedFor: 'regular',
      isLivePrice: false,
    },
    {
      provider: mainProfile.airlines.cls,
      mode: 'Voo Executivo',
      duration: mainProfile.flightDuration,
      stopsLabel: 'Direto + Fast Track',
      estimatedRoundTripPrice: Math.round(base * 3.1),
      recommendedFor: 'classe',
      isLivePrice: false,
    },
  ];

  if (mainProfile.busAvailableFromPT && mainProfile.busRoundTripEcon > 0) {
    options.unshift({
      provider: mainProfile.busProvider,
      mode: 'Autocarro Expresso',
      duration: mainProfile.busDuration,
      stopsLabel: 'Centro a centro · mala incluída',
      estimatedRoundTripPrice: Math.round(
        mainProfile.busRoundTripEcon * seasonMult * ageStats.transportUnits
      ),
      recommendedFor: 'economica',
      isLivePrice: false,
    });
  }

  if (mainProfile.trainAvailableFromPT && mainProfile.region !== 'portugal') {
    options.push({
      provider: 'Trainline',
      mode: 'Comboio',
      duration: '7h – 10h',
      stopsLabel: '1 transbordo',
      estimatedRoundTripPrice: Math.round(140 * ageStats.transportUnits),
      recommendedFor: 'regular',
      isLivePrice: false,
    });
  }

  return options;
}

function buildFallbackPlan(
  req: TripSearchRequest,
  liveFlights: LiveFlightOffer[] | null = null,
  liveHotelsByCity: Record<string, LiveHotelOffer[]> = {}
): TripPlanResponse {
  const { nights, datesLabel } = computeNights(req);
  const ageStats = classifyAges(req.travelers.map((t) => t.age));
  const mainDest = req.mainDestination.trim() || 'Paris';
  const { profile: mainProfile } = getProfile(mainDest);
  const seasonMult = getSeasonMultiplier(req);

  let citiesPlan: { city: string; nights: number }[] = [];
  if (req.staySamePlace || req.additionalCities.length === 0) {
    citiesPlan = [{ city: mainDest, nights }];
  } else {
    const extraNights = req.additionalCities.reduce((sum, c) => sum + Math.max(1, c.nights || 1), 0);
    const mainNights = Math.max(1, nights - extraNights);
    citiesPlan = [
      { city: mainDest, nights: mainNights },
      ...req.additionalCities
        .filter((c) => c.city.trim().length > 0)
        .map((c) => ({ city: c.city.trim(), nights: Math.max(1, c.nights || 1) })),
    ];
  }

  const totalNights = citiesPlan.reduce((sum, c) => sum + c.nights, 0);
  const routeLabel = `${req.origin || 'Lisboa'} → ${citiesPlan.map((c) => c.city).join(' → ')} → ${req.origin || 'Lisboa'}`;

  const stayModeLabel = req.staySamePlace
    ? `Sempre no mesmo alojamento em ${mainDest}`
    : `Roteiro multi-cidade (${citiesPlan.length} ${citiesPlan.length === 1 ? 'paragem' : 'paragens'})`;

  const livePricingActive = Boolean(
    (liveFlights && liveFlights.length > 0) || Object.keys(liveHotelsByCity).length > 0
  );

  const refinementNote = req.refinementPrompt
    ? ` Nota aplicada: "${req.refinementPrompt}".`
    : '';

  const aiReasoning = livePricingActive
    ? `Preços reais obtidos ao vivo via Amadeus para ${citiesPlan.map((c) => `${c.city} (${c.nights}n)`).join(', ')} (${req.travelers.length} ${req.travelers.length === 1 ? 'pessoa' : 'pessoas'}: ${ageStats.summaryText}).${refinementNote}`
    : `Sem chave de API em tempo real configurada (AMADEUS_CLIENT_ID / AMADEUS_CLIENT_SECRET), o motor local compara opções de transporte e estima valores indicativos para ${citiesPlan.map((c) => `${c.city} (${c.nights}n)`).join(', ')} (${ageStats.summaryText}). Clique em cada companhia ou hotel para consultar o preço exato ao vivo.${refinementNote}`;

  const categories: CategoryPlan[] = [
    buildTierPlan('economica', req, citiesPlan, ageStats),
    buildTierPlan('regular', req, citiesPlan, ageStats),
    buildTierPlan('classe', req, citiesPlan, ageStats),
  ];

  // Se houver ofertas reais da Amadeus, aplica os preços/nomes reais às 3 categorias
  if (liveFlights && liveFlights.length > 0) {
    const sortedFlights = [...liveFlights].sort((a, b) => a.priceTotal - b.priceTotal);
    const econFlight = sortedFlights[0];
    const regFlight =
      sortedFlights.find((f) => f.cabin === 'PREMIUM_ECONOMY') ||
      sortedFlights[Math.floor(sortedFlights.length / 2)] ||
      econFlight;
    const clsFlight =
      sortedFlights.find((f) => f.cabin === 'BUSINESS') ||
      sortedFlights[sortedFlights.length - 1] ||
      regFlight;

    const mapLiveFlight = (cat: CategoryPlan, offer: LiveFlightOffer) => {
      const half = Math.round(offer.priceTotal / 2);
      if (cat.transports[0]) {
        cat.transports[0].provider = offer.carrierName;
        cat.transports[0].price = half;
        cat.transports[0].duration = offer.duration;
        cat.transports[0].notes = 'Tarifa obtida ao vivo via Amadeus.';
      }
      if (cat.transports[cat.transports.length - 1]) {
        const lastIdx = cat.transports.length - 1;
        cat.transports[lastIdx].provider = offer.carrierName;
        cat.transports[lastIdx].price = offer.priceTotal - half;
        cat.transports[lastIdx].duration = offer.duration;
        cat.transports[lastIdx].notes = 'Tarifa obtida ao vivo via Amadeus.';
      }
      cat.transportTotal = cat.transports.reduce((s, t) => s + t.price, 0);
    };

    mapLiveFlight(categories[0], econFlight);
    mapLiveFlight(categories[1], regFlight);
    mapLiveFlight(categories[2], clsFlight);
  }

  for (const cat of categories) {
    cat.accommodations = cat.accommodations.map((stay) => {
      const liveList = liveHotelsByCity[stay.city];
      if (!liveList || liveList.length === 0) return stay;
      const pick =
        cat.id === 'economica'
          ? liveList[0]
          : cat.id === 'regular'
            ? liveList[Math.floor(liveList.length / 2)] || liveList[0]
            : liveList[liveList.length - 1] || liveList[0];
      return {
        ...stay,
        hotelName: pick.name,
        pricePerNight: pick.pricePerNight,
        totalPrice: pick.priceTotal,
      };
    });
    cat.accommodationTotal = cat.accommodations.reduce((s, a) => s + a.totalPrice, 0);
    cat.totalPrice = cat.transportTotal + cat.accommodationTotal;
    cat.pricePerPerson = Math.round(cat.totalPrice / Math.max(1, req.travelers.length));
  }

  const transportComparisons = buildTransportComparisons(
    req,
    mainProfile,
    ageStats,
    seasonMult,
    liveFlights
  );

  return {
    generatedBy: livePricingActive ? 'amadeus-live' : 'rota-ai-engine',
    livePricingActive,
    transportComparisons,
    summary: {
      routeLabel,
      totalNights,
      datesLabel,
      travelersCount: req.travelers.length,
      ageBreakdown: ageStats.summaryText,
      stayModeLabel,
      aiReasoning,
    },
    categories,
  };
}

async function callGeminiIfConfigured(req: TripSearchRequest): Promise<TripPlanResponse | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const fallback = buildFallbackPlan(req);

  try {
    const prompt = `És um agente de viagens especialista. Responde APENAS em JSON válido (sem markdown) seguindo exatamente a estrutura do exemplo abaixo, usando APENAS hotéis reais que existem e podem ser reservados no Booking.com e companhias aéreas reais que operam a rota, com preços realistas em EUR em Português de Portugal (PT-PT):
Pedido:
- Origem: ${req.origin}
- Destino principal: ${req.mainDestination}
- Datas: ${req.dateMode === 'specific' ? `${req.departureDate} a ${req.returnDate}` : `${req.flexibleMonth}, ${req.flexibleNights} noites, ${req.flexiblePreference}`}
- Mesmo alojamento e cidade: ${req.staySamePlace ? 'Sim' : 'Não'}
- Cidades adicionais: ${req.staySamePlace ? 'Nenhuma' : JSON.stringify(req.additionalCities)}
- Viajantes (${req.travelers.length}): idades [${req.travelers.map((t) => t.age).join(', ')}]
- Refinamento: ${req.refinementPrompt || 'Nenhum'}

Estrutura JSON obrigatória:
${JSON.stringify(fallback)}`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.3,
          },
        }),
      }
    );

    if (!response.ok) return null;
    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;

    const parsed = JSON.parse(text) as TripPlanResponse;
    if (!parsed.categories || parsed.categories.length !== 3) return null;
    parsed.generatedBy = 'gemini-ai';
    return parsed;
  } catch {
    return null;
  }
}

export async function generateTripPlan(req: TripSearchRequest): Promise<TripPlanResponse> {
  const { nights } = computeNights(req);
  const mainDest = req.mainDestination.trim() || 'Paris';
  const liveFlights = await fetchAmadeusFlights(req);
  const liveHotels = await fetchAmadeusHotels(mainDest, nights, req);
  const liveHotelsByCity: Record<string, LiveHotelOffer[]> = {};
  if (liveHotels && liveHotels.length > 0) {
    liveHotelsByCity[mainDest] = liveHotels;
  }

  if ((liveFlights && liveFlights.length > 0) || (liveHotels && liveHotels.length > 0)) {
    return buildFallbackPlan(req, liveFlights, liveHotelsByCity);
  }

  const aiResult = await callGeminiIfConfigured(req);
  if (aiResult) return aiResult;
  return buildFallbackPlan(req, null, {});
}
