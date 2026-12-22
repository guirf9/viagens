// Catálogo offline de destinos (usado só como estimativa quando não há pesquisa online)
export interface DestinationProfile {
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

export function normalizeKey(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function getProfile(city: string): { profile: DestinationProfile; isVerifiedCatalog: boolean } {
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

    