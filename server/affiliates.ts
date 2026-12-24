import type { AppLanguage, GuideExtra, TransportOption } from '../src/types/trip.js';
import { getEnv } from './env.js';

/**
 * Domínios explicitamente permitidos no redirecionador /go para impedir qualquer abuso de open-redirect.
 */
/**KNIGEIJDIZBSQL2EFRNUK42CNFLWYT3R gyg*/
const ALLOWED_REDIRECT_HOSTS = [
  'booking.com',
  'airbnb.pt',
  'airbnb.com',
  'flixbus.com',
  'flixbus.pt',
  'ryanair.com',
  'regiojet.com',
  'cp.pt',
  'rede-expressos.pt',
  'transport-ticket.com',
  'gipsyy.com',
  'alsa.es',
  'alsa.com',
  'renfe.com',
  'iryo.eu',
  'ouigo.com',
  'sncf-connect.com',
  'eurostar.com',
  'trenitalia.com',
  'italotreno.com',
  'italotreno.it',
  'bahn.de',
  'oebbtickets.at',
  'sbb.ch',
  'blablacar.pt',
  'blablacar.com',
  'nationalexpress.com',
  'itabus.it',
  'citiexpress.eu',
  'avanzabus.com',
  'marinobus.it',
  'omio.pt',
  'omio.com',
  'skyscanner.pt',
  'skyscanner.net',
  'kayak.pt',
  'kayak.com',
  'flytap.com',
  'google.com',
  'trip.com',
  'agoda.com',
  'expedia.com',
  'expedia.pt',
  'vio.com',
  'hostelworld.com',
  'tripadvisor.com',
  'tripadvisor.pt',
  'getyourguide.com',
  'klook.com',
  'tiqets.com',
  'civitatis.com',
  'airalo.com',
  'holafly.com',
  'heymondo.pt',
  'heymondo.com',
  'iatiseguros.pt',
  'safetywing.com',
  'discovercars.com',
  'gettransfer.com',
  'welcomepickups.com',
  'kiwi.com',
  'aviasales.com',
  'aviasales.pt',
  'tp.media',
  'tpx.gr',
  'travelpayouts.com',
  'awin1.com',
];

export function isAllowedPartnerUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    const ok = ALLOWED_REDIRECT_HOSTS.some((d) => host === d || host.endsWith(`.${d}`));
    return ok ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Decora URLs de parceiros com os IDs de afiliado configurados nas variáveis/segredos de ambiente.
 * Se um ID ainda não estiver configurado, devolve o URL limpo original (nunca parte nenhum link!).
 */
export function decorateAffiliateUrl(rawUrl: string): string {
  const parsed = isAllowedPartnerUrl(rawUrl);
  if (!parsed) return rawUrl;

  const host = parsed.hostname.toLowerCase();
  const bookingAid = getEnv('AFFILIATE_BOOKING_AID')?.trim();
  const gygPartnerId = getEnv('AFFILIATE_GETYOURGUIDE_ID')?.trim() || 'WXOYHKZ';
  const airaloRef = getEnv('AFFILIATE_AIRALO_REF')?.trim();
  const tpMarker = getEnv('AFFILIATE_TRAVELPAYOUTS_MARKER')?.trim();
  const discoverCarsId = getEnv('AFFILIATE_DISCOVERCARS_ID')?.trim();

  if (bookingAid && (host === 'booking.com' || host.endsWith('.booking.com'))) {
    parsed.searchParams.set('aid', bookingAid);
    parsed.searchParams.set('label', 'fairtryp');
    return parsed.toString();
  }

  if (gygPartnerId && (host === 'getyourguide.com' || host.endsWith('.getyourguide.com'))) {
    parsed.searchParams.set('partner_id', gygPartnerId);
    parsed.searchParams.set('travel_agent', '1');
    parsed.searchParams.set('cmp', 'share_to_earn');
    return parsed.toString();
  }

  if (airaloRef && (host === 'airalo.com' || host.endsWith('.airalo.com'))) {
    parsed.searchParams.set('ref', airaloRef);
    return parsed.toString();
  }

  if (discoverCarsId && (host === 'discovercars.com' || host.endsWith('.discovercars.com'))) {
    parsed.searchParams.set('a_aid', discoverCarsId);
    return parsed.toString();
  }

  // Se houver marcador Travelpayouts configurado, acrescenta marcador em parceiros suportados
  if (
    tpMarker &&
    /(flixbus|omio|trip\.com|tiqets|kiwi\.com|aviasales|hostelworld|welcomepickups)/i.test(host)
  ) {
    parsed.searchParams.set('marker', tpMarker);
    return parsed.toString();
  }

  return parsed.toString();
}

/** Países dentro da zona de roaming gratuito da UE/EEE (onde viajantes europeus normalmente não precisam de eSIM). */
const EU_EEA_ROAMING_CODES = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE',
  'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  'IS', 'LI', 'NO',
]);

/** Aeroportos secundários/distantes onde transfers ou carro fazem grande diferença. */
const SECONDARY_AIRPORTS = /\((STN|LTN|BGY|BVA|CRL|CIA|NRN|HHN|TRF|NYO|FMM|TSF|GRO|REU)\)/i;

/**
 * Gera recomendações contextuais relevantes para a viagem escolhida (sem spam — apenas o que faz sentido nesta rota),
 * localizadas no idioma selecionado pelo utilizador (PT, EN, ES, FR, DE).
 */
export function buildContextualExtras(args: {
  cities: Array<{ name: string; countryCode?: string; country?: string }>;
  transports: TransportOption[];
  lang?: AppLanguage;
}): GuideExtra[] {
  const lang: AppLanguage = args.lang && ['pt', 'en', 'es', 'fr', 'de'].includes(args.lang) ? args.lang : 'pt';
  const extras: GuideExtra[] = [];
  const mainCity = args.cities[0];

  const tx = {
    pt: {
      skipLine: 'Sem filas',
      gygTitle: (c: string) => `Bilhetes e tours em ${c}`,
      gygDesc: (c: string) =>
        `Compare entradas prioritárias em museus, monumentos e visitas guiadas em ${c} com cancelamento gratuito até 24h.`,
      gygCta: (c: string) => `Ver atividades em ${c}`,
      klookBadgeNonEu: 'Passes & bilhetes móveis',
      klookBadgeEu: 'Passes & experiências',
      klookTitle: (c: string) => `Passes turísticos e atrações em ${c}`,
      klookDescNonEu: (c: string) =>
        `Reserve bilhetes móveis instantâneos, passes de cidade, comboios turísticos e parques temáticos em ${c} na Klook.`,
      klookDescEu: (c: string) =>
        `Compare também passes de cidade, bilhetes instantâneos no telemóvel e excursões em ${c} na Klook.`,
      klookCta: 'Explorar na Klook',
      insSelfBadge: 'Recomendado · 2 voos separados',
      insSelfTitle: 'Seguro de viagem e proteção de escala',
      insSelfDesc:
        'A sua viagem inclui ligação self-transfer (2 bilhetes separados). Proteja-se contra atrasos, perda de ligação, bagagem e despesas médicas.',
      insSelfCta: 'Simular seguro de viagem',
      insNonEuBadge: 'Fora da UE',
      insNonEuTitle: (place: string) => `Seguro de saúde e cancelamento (${place})`,
      insNonEuDesc: (place: string) =>
        `O Cartão Europeu de Seguro de Doença não cobre despesas médicas em ${place}. Viaje protegido desde poucos euros/dia.`,
      insNonEuCta: 'Ver seguro de viagem',
      insStdTitle: 'Seguro de viagem e cancelamento',
      insStdDesc:
        'Proteção para cancelamento de voos, atrasos, bagagem extraviada e assistência médica 24h durante toda a viagem.',
      insStdCta: 'Simular seguro',
      esimNonEuBadge: 'Fora do roaming UE',
      airaloNonEuTitle: (place: string) => `Airalo eSIM em ${place}`,
      airaloNonEuDesc: (place: string) =>
        `Evite tarifas caras de roaming em ${place}: instale o eSIM em 2 minutos antes de embarcar e aterre já com internet.`,
      airaloNonEuCta: 'Ver planos Airalo eSIM',
      yesimBadge: '20% OFF · Código YESIMX',
      yesimNonEuTitle: (place: string) => `Yesim eSIM em ${place} (-20%)`,
      yesimNonEuDesc:
        'Obtenha 20% de desconto na primeira compra com o código promocional YESIMX. Dados móveis ilimitados ou por pacote sem trocar de cartão SIM.',
      yesimCta: 'Ativar 20% na Yesim',
      yesimEuTitle: 'eSIM para viagem (Yesim -20% / Airalo)',
      yesimEuDesc: (c: string) =>
        `Viaja de fora da UE ou precisa de dados extra em ${c}? Use o código YESIMX na Yesim para 20% de desconto na 1.ª compra.`,
      airaloGlobalBadge: 'eSIM global',
      airaloEuTitle: (place: string) => `Airalo eSIM (${place})`,
      airaloEuDesc:
        'Compare também os planos eSIM da Airalo com ativação imediata no telemóvel em mais de 200 destinos.',
      airaloEuCta: 'Ver planos Airalo',
      trSecBadge: 'Aeroporto secundário',
      trNightBadge: 'Chegada noturna',
      trFlightBadge: 'Aeroporto ↔ Hotel',
      trStdBadge: 'Transfer privado',
      trFlightTitle: (c: string) => `Transfer aeroporto → alojamento em ${c}`,
      trStdTitle: (c: string) => `Transfer privado em ${c}`,
      trSecDesc:
        'O seu voo usa um aeroporto secundário mais afastado do centro. Compare propostas de motoristas com preço fixo na GetTransfer.',
      trNightDesc:
        'Chegada em horário noturno: reserve transfer privado do aeroporto até ao hotel com preço fechado antes de viajar.',
      trStdDesc: (c: string) =>
        `Compare transferes privados do aeroporto ou estação até ao alojamento em ${c} com preço fixo na GetTransfer.`,
      trCta: 'Comparar transfers na GetTransfer',
      tripWord: 'viagem',
      europeWord: 'Europa',
    },
    en: {
      skipLine: 'Skip the line',
      gygTitle: (c: string) => `Tickets & tours in ${c}`,
      gygDesc: (c: string) =>
        `Compare skip-the-line museum tickets, landmarks and guided tours in ${c} with free cancellation up to 24h.`,
      gygCta: (c: string) => `Browse activities in ${c}`,
      klookBadgeNonEu: 'Passes & mobile tickets',
      klookBadgeEu: 'Passes & experiences',
      klookTitle: (c: string) => `City passes & attractions in ${c}`,
      klookDescNonEu: (c: string) =>
        `Book instant mobile tickets, city passes, scenic trains and theme parks in ${c} on Klook.`,
      klookDescEu: (c: string) =>
        `Also compare city passes, instant mobile tickets and day trips in ${c} on Klook.`,
      klookCta: 'Explore on Klook',
      insSelfBadge: 'Recommended · 2 separate flights',
      insSelfTitle: 'Travel insurance & connection protection',
      insSelfDesc:
        'Your trip includes a self-transfer (2 separate tickets). Stay protected against delays, missed connections, baggage and medical costs.',
      insSelfCta: 'Get insurance quote',
      insNonEuBadge: 'Outside the EU',
      insNonEuTitle: (place: string) => `Health & cancellation insurance (${place})`,
      insNonEuDesc: (place: string) =>
        `The European Health Insurance Card does not cover medical expenses in ${place}. Travel covered from a few euros/day.`,
      insNonEuCta: 'View travel insurance',
      insStdTitle: 'Travel & cancellation insurance',
      insStdDesc:
        'Coverage for flight cancellations, delays, lost luggage and 24/7 medical assistance throughout your trip.',
      insStdCta: 'Compare insurance',
      esimNonEuBadge: 'Outside EU roaming',
      airaloNonEuTitle: (place: string) => `Airalo eSIM in ${place}`,
      airaloNonEuDesc: (place: string) =>
        `Avoid expensive roaming fees in ${place}: install your eSIM in 2 minutes before boarding and land connected.`,
      airaloNonEuCta: 'View Airalo eSIM plans',
      yesimBadge: '20% OFF · Code YESIMX',
      yesimNonEuTitle: (place: string) => `Yesim eSIM in ${place} (-20%)`,
      yesimNonEuDesc:
        'Get 20% off your first purchase with promo code YESIMX. Unlimited or data-pack eSIM without swapping physical SIM cards.',
      yesimCta: 'Activate 20% on Yesim',
      yesimEuTitle: 'Travel eSIM (Yesim -20% / Airalo)',
      yesimEuDesc: (c: string) =>
        `Traveling from outside the EU or need extra data in ${c}? Use code YESIMX on Yesim for 20% off your first purchase.`,
      airaloGlobalBadge: 'Global eSIM',
      airaloEuTitle: (place: string) => `Airalo eSIM (${place})`,
      airaloEuDesc:
        'Also compare Airalo eSIM plans with instant activation on your phone in 200+ destinations.',
      airaloEuCta: 'View Airalo plans',
      trSecBadge: 'Secondary airport',
      trNightBadge: 'Late-night arrival',
      trFlightBadge: 'Airport ↔ Hotel',
      trStdBadge: 'Private transfer',
      trFlightTitle: (c: string) => `Airport → hotel transfer in ${c}`,
      trStdTitle: (c: string) => `Private transfer in ${c}`,
      trSecDesc:
        'Your flight uses a secondary airport farther from the center. Compare fixed-price driver offers on GetTransfer.',
      trNightDesc:
        'Late-night arrival: book a fixed-price private transfer from the airport to your stay ahead of time.',
      trStdDesc: (c: string) =>
        `Compare fixed-price private transfers from the airport or station to your accommodation in ${c} on GetTransfer.`,
      trCta: 'Compare transfers on GetTransfer',
      tripWord: 'your trip',
      europeWord: 'Europe',
    },
    es: {
      skipLine: 'Sin colas',
      gygTitle: (c: string) => `Entradas y tours en ${c}`,
      gygDesc: (c: string) =>
        `Compara entradas sin colas a museos, monumentos y visitas guiadas en ${c} con cancelación gratuita hasta 24h.`,
      gygCta: (c: string) => `Ver actividades en ${c}`,
      klookBadgeNonEu: 'Pases y entradas móviles',
      klookBadgeEu: 'Pases y experiencias',
      klookTitle: (c: string) => `Pases turísticos y atracciones en ${c}`,
      klookDescNonEu: (c: string) =>
        `Reserva entradas móviles instantáneas, pases urbanos, trenes turísticos y parques en ${c} en Klook.`,
      klookDescEu: (c: string) =>
        `Compara también pases de ciudad, entradas en el móvil y excursiones en ${c} en Klook.`,
      klookCta: 'Explorar en Klook',
      insSelfBadge: 'Recomendado · 2 vuelos separados',
      insSelfTitle: 'Seguro de viaje y protección de escala',
      insSelfDesc:
        'Tu viaje incluye self-transfer (2 billetes separados). Protégete frente a retrasos, pérdida de conexión, equipaje y gastos médicos.',
      insSelfCta: 'Calcular seguro de viaje',
      insNonEuBadge: 'Fuera de la UE',
      insNonEuTitle: (place: string) => `Seguro médico y cancelación (${place})`,
      insNonEuDesc: (place: string) =>
        `La Tarjeta Sanitaria Europea no cubre gastos médicos en ${place}. Viaja protegido desde pocos euros al día.`,
      insNonEuCta: 'Ver seguro de viaje',
      insStdTitle: 'Seguro de viaje y cancelación',
      insStdDesc:
        'Protección ante cancelaciones de vuelos, retrasos, equipaje perdido y asistencia médica 24h durante todo el viaje.',
      insStdCta: 'Calcular seguro',
      esimNonEuBadge: 'Fuera del roaming UE',
      airaloNonEuTitle: (place: string) => `Airalo eSIM en ${place}`,
      airaloNonEuDesc: (place: string) =>
        `Evita cargos elevados de roaming en ${place}: instala tu eSIM en 2 minutos antes de volar y aterriza conectado.`,
      airaloNonEuCta: 'Ver planes Airalo eSIM',
      yesimBadge: '20% DTO · Código YESIMX',
      yesimNonEuTitle: (place: string) => `Yesim eSIM en ${place} (-20%)`,
      yesimNonEuDesc:
        'Consigue 20% de descuento en tu primera compra con el código YESIMX. Datos móviles ilimitados o por paquete sin cambiar de SIM.',
      yesimCta: 'Activar 20% en Yesim',
      yesimEuTitle: 'eSIM de viaje (Yesim -20% / Airalo)',
      yesimEuDesc: (c: string) =>
        `¿Viajas desde fuera de la UE o necesitas datos extra en ${c}? Usa el código YESIMX en Yesim para 20% de descuento.`,
      airaloGlobalBadge: 'eSIM global',
      airaloEuTitle: (place: string) => `Airalo eSIM (${place})`,
      airaloEuDesc:
        'Compara también planes eSIM de Airalo con activación inmediata en más de 200 destinos.',
      airaloEuCta: 'Ver planes Airalo',
      trSecBadge: 'Aeropuerto secundario',
      trNightBadge: 'Llegada nocturna',
      trFlightBadge: 'Aeropuerto ↔ Hotel',
      trStdBadge: 'Traslado privado',
      trFlightTitle: (c: string) => `Traslado aeropuerto → alojamiento en ${c}`,
      trStdTitle: (c: string) => `Traslado privado en ${c}`,
      trSecDesc:
        'Tu vuelo usa un aeropuerto secundario alejado del centro. Compara ofertas de conductores a precio fijo en GetTransfer.',
      trNightDesc:
        'Llegada de noche: reserva un traslado privado del aeropuerto al hotel con precio cerrado antes de viajar.',
      trStdDesc: (c: string) =>
        `Compara traslados privados desde el aeropuerto o estación hasta tu alojamiento en ${c} con precio fijo en GetTransfer.`,
      trCta: 'Comparar traslados en GetTransfer',
      tripWord: 'tu viaje',
      europeWord: 'Europa',
    },
    fr: {
      skipLine: 'Coupe-file',
      gygTitle: (c: string) => `Billets et visites à ${c}`,
      gygDesc: (c: string) =>
        `Comparez les billets coupe-file pour musées, monuments et visites guidées à ${c} avec annulation gratuite jusqu'à 24h.`,
      gygCta: (c: string) => `Voir les activités à ${c}`,
      klookBadgeNonEu: 'Pass & billets mobiles',
      klookBadgeEu: 'Pass & expériences',
      klookTitle: (c: string) => `Pass touristiques et attractions à ${c}`,
      klookDescNonEu: (c: string) =>
        `Réservez billets mobiles instantanés, city pass, trains panoramiques et parcs à ${c} sur Klook.`,
      klookDescEu: (c: string) =>
        `Comparez aussi les city pass, billets mobiles instantanés et excursions à ${c} sur Klook.`,
      klookCta: 'Explorer sur Klook',
      insSelfBadge: 'Recommandé · 2 vols séparés',
      insSelfTitle: 'Assurance voyage & protection correspondance',
      insSelfDesc:
        'Votre voyage inclut une correspondance self-transfer (2 billets séparés). Protégez-vous contre retards, bagages et frais médicaux.',
      insSelfCta: 'Simuler une assurance',
      insNonEuBadge: 'Hors UE',
      insNonEuTitle: (place: string) => `Assurance santé et annulation (${place})`,
      insNonEuDesc: (place: string) =>
        `La carte européenne d'assurance maladie ne couvre pas les frais médicaux à ${place}. Voyagez assuré dès quelques euros/jour.`,
      insNonEuCta: "Voir l'assurance voyage",
      insStdTitle: 'Assurance voyage et annulation',
      insStdDesc:
        'Protection pour annulation de vol, retards, bagages perdus et assistance médicale 24h/24 pendant tout le séjour.',
      insStdCta: 'Simuler une assurance',
      esimNonEuBadge: 'Hors itinérance UE',
      airaloNonEuTitle: (place: string) => `Airalo eSIM (${place})`,
      airaloNonEuDesc: (place: string) =>
        `Évitez les frais d'itinérance élevés à ${place} : installez votre eSIM en 2 minutes avant d'embarquer.`,
      airaloNonEuCta: 'Voir les forfaits Airalo',
      yesimBadge: '-20% · Code YESIMX',
      yesimNonEuTitle: (place: string) => `Yesim eSIM à ${place} (-20%)`,
      yesimNonEuDesc:
        'Profitez de 20% de réduction sur votre premier achat avec le code YESIMX. Données mobiles sans changer de carte SIM.',
      yesimCta: 'Activer -20% sur Yesim',
      yesimEuTitle: 'eSIM voyage (Yesim -20% / Airalo)',
      yesimEuDesc: (c: string) =>
        `Vous voyagez hors UE ou avez besoin de données supplémentaires à ${c} ? Utilisez le code YESIMX sur Yesim (-20%).`,
      airaloGlobalBadge: 'eSIM mondiale',
      airaloEuTitle: (place: string) => `Airalo eSIM (${place})`,
      airaloEuDesc:
        'Comparez également les forfaits eSIM Airalo avec activation immédiate dans plus de 200 destinations.',
      airaloEuCta: 'Voir les plans Airalo',
      trSecBadge: 'Aéroport secondaire',
      trNightBadge: 'Arrivée nocturne',
      trFlightBadge: 'Aéroport ↔ Hôtel',
      trStdBadge: 'Transfert privé',
      trFlightTitle: (c: string) => `Transfert aéroport → hôtel à ${c}`,
      trStdTitle: (c: string) => `Transfert privé à ${c}`,
      trSecDesc:
        'Votre vol utilise un aéroport secondaire éloigné du centre. Comparez des chauffeurs à prix fixe sur GetTransfer.',
      trNightDesc:
        "Arrivée tardive : réservez un transfert privé de l'aéroport à l'hôtel à prix fixe avant votre départ.",
      trStdDesc: (c: string) =>
        `Comparez des transferts privés de l'aéroport ou de la gare jusqu'à votre hébergement à ${c} sur GetTransfer.`,
      trCta: 'Comparer sur GetTransfer',
      tripWord: 'votre voyage',
      europeWord: 'Europe',
    },
    de: {
      skipLine: 'Ohne Anstehen',
      gygTitle: (c: string) => `Tickets & Touren in ${c}`,
      gygDesc: (c: string) =>
        `Vergleiche Tickets ohne Anstehen für Museen, Wahrzeichen und Führungen in ${c} mit kostenloser Stornierung bis 24h vorher.`,
      gygCta: (c: string) => `Aktivitäten in ${c} ansehen`,
      klookBadgeNonEu: 'Pässe & mobile Tickets',
      klookBadgeEu: 'Pässe & Erlebnisse',
      klookTitle: (c: string) => `City-Pässe & Attraktionen in ${c}`,
      klookDescNonEu: (c: string) =>
        `Buche sofortige mobile Tickets, City-Pässe, Panoramazüge und Parks in ${c} auf Klook.`,
      klookDescEu: (c: string) =>
        `Vergleiche auch City-Pässe, sofortige mobile Tickets und Ausflüge in ${c} auf Klook.`,
      klookCta: 'Auf Klook entdecken',
      insSelfBadge: 'Empfohlen · 2 getrennte Flüge',
      insSelfTitle: 'Reiseversicherung & Umsteigeschutz',
      insSelfDesc:
        'Deine Reise beinhaltet einen Self-Transfer (2 getrennte Tickets). Schütze dich gegen Verspätungen, verpasste Anschlüsse und Gepäckverlust.',
      insSelfCta: 'Versicherung berechnen',
      insNonEuBadge: 'Außerhalb der EU',
      insNonEuTitle: (place: string) => `Kranken- & Reiserücktrittsversicherung (${place})`,
      insNonEuDesc: (place: string) =>
        `Die Europäische Krankenversicherungskarte deckt medizinische Kosten in ${place} nicht ab. Reise geschützt ab wenigen Euro/Tag.`,
      insNonEuCta: 'Reiseversicherung ansehen',
      insStdTitle: 'Reise- & Stornoversicherung',
      insStdDesc:
        'Schutz bei Flugausfällen, Verspätungen, verlorenem Gepäck und 24/7 medizinischer Hilfe während der gesamten Reise.',
      insStdCta: 'Versicherung berechnen',
      esimNonEuBadge: 'Außerhalb EU-Roaming',
      airaloNonEuTitle: (place: string) => `Airalo eSIM in ${place}`,
      airaloNonEuDesc: (place: string) =>
        `Vermeide hohe Roaming-Gebühren in ${place}: eSIM in 2 Minuten vor dem Abflug installieren und sofort online landen.`,
      airaloNonEuCta: 'Airalo eSIM-Tarife ansehen',
      yesimBadge: '20% RABATT · Code YESIMX',
      yesimNonEuTitle: (place: string) => `Yesim eSIM in ${place} (-20%)`,
      yesimNonEuDesc:
        '20% Rabatt auf den ersten Kauf mit dem Promo-Code YESIMX. Mobile Daten ohne SIM-Kartenwechsel.',
      yesimCta: '20% bei Yesim aktivieren',
      yesimEuTitle: 'Reise-eSIM (Yesim -20% / Airalo)',
      yesimEuDesc: (c: string) =>
        `Reist du von außerhalb der EU oder brauchst zusätzliche Daten in ${c}? Nutze Code YESIMX bei Yesim für 20% Rabatt.`,
      airaloGlobalBadge: 'Globale eSIM',
      airaloEuTitle: (place: string) => `Airalo eSIM (${place})`,
      airaloEuDesc:
        'Vergleiche auch Airalo eSIM-Tarife mit sofortiger Aktivierung in über 200 Reisezielen.',
      airaloEuCta: 'Airalo-Tarife ansehen',
      trSecBadge: 'Nebenflughafen',
      trNightBadge: 'Nachtankunft',
      trFlightBadge: 'Flughafen ↔ Hotel',
      trStdBadge: 'Privattransfer',
      trFlightTitle: (c: string) => `Flughafen → Hotel Transfer in ${c}`,
      trStdTitle: (c: string) => `Privattransfer in ${c}`,
      trSecDesc:
        'Dein Flug nutzt einen weiter entfernten Nebenflughafen. Vergleiche Festpreis-Angebote auf GetTransfer.',
      trNightDesc:
        'Ankunft spät in der Nacht: buche vorab einen privaten Flughafentransfer zum Festpreis.',
      trStdDesc: (c: string) =>
        `Vergleiche private Transfers vom Flughafen oder Bahnhof zu deiner Unterkunft in ${c} zum Festpreis auf GetTransfer.`,
      trCta: 'Transfers auf GetTransfer vergleichen',
      tripWord: 'deiner Reise',
      europeWord: 'Europa',
    },
  }[lang];

  // 1. Bilhetes sem filas e experiências (GetYourGuide com partner_id oficial + Klook)
  const gygId = getEnv('AFFILIATE_GETYOURGUIDE_ID')?.trim() || 'WXOYHKZ';
  const klookUrl = getEnv('AFFILIATE_KLOOK_URL')?.trim() || 'https://klook.tpx.gr/JjGeEqWZ';
  const nonEuCity = args.cities.find((c) => c.countryCode && !EU_EEA_ROAMING_CODES.has(c.countryCode.toUpperCase()));

  for (const city of args.cities.slice(0, 2)) {
    const gygUrl = `https://www.getyourguide.com/s/?q=${encodeURIComponent(city.name)}&searchSource=3&partner_id=${encodeURIComponent(gygId)}&travel_agent=1&cmp=share_to_earn`;
    extras.push({
      kind: 'atividades',
      badge: tx.skipLine,
      title: tx.gygTitle(city.name),
      description: tx.gygDesc(city.name),
      ctaLabel: tx.gygCta(city.name),
      partner: 'GetYourGuide',
      city: city.name,
      url: gygUrl,
    });
  }

  if (mainCity) {
    extras.push({
      kind: 'atividades',
      badge: nonEuCity ? tx.klookBadgeNonEu : tx.klookBadgeEu,
      title: tx.klookTitle(mainCity.name),
      description: nonEuCity ? tx.klookDescNonEu(mainCity.name) : tx.klookDescEu(mainCity.name),
      ctaLabel: tx.klookCta,
      partner: 'Klook',
      city: mainCity.name,
      url: klookUrl,
    });
  }

  // 2. Seguro de viagem / Proteção de escala separada (Heymondo)
  const hasSelfTransfer = args.transports.some((t) => Boolean(t.segments && t.segments.length >= 2));
  const insuranceUrl = getEnv('AFFILIATE_INSURANCE_URL')?.trim() || 'https://heymondo.pt/';

  if (hasSelfTransfer) {
    extras.push({
      kind: 'seguro',
      badge: tx.insSelfBadge,
      title: tx.insSelfTitle,
      description: tx.insSelfDesc,
      ctaLabel: tx.insSelfCta,
      partner: 'Heymondo',
      city: mainCity?.name,
      url: insuranceUrl,
    });
  } else if (nonEuCity) {
    const place = nonEuCity.country || nonEuCity.name;
    extras.push({
      kind: 'seguro',
      badge: tx.insNonEuBadge,
      title: tx.insNonEuTitle(place),
      description: tx.insNonEuDesc(place),
      ctaLabel: tx.insNonEuCta,
      partner: 'Heymondo',
      city: nonEuCity.name,
      url: insuranceUrl,
    });
  } else {
    extras.push({
      kind: 'seguro',
      title: tx.insStdTitle,
      description: tx.insStdDesc,
      ctaLabel: tx.insStdCta,
      partner: 'Heymondo',
      city: mainCity?.name,
      url: insuranceUrl,
    });
  }

  // 3. eSIM de dados móveis (Airalo + Yesim com 20% desconto YESIMX)
  const hasFlight = args.transports.some((t) => t.mode === 'aviao');
  const airaloUrl = getEnv('AFFILIATE_AIRALO_URL')?.trim() || 'https://airalo.tpx.gr/PXBW2MAh';
  const yesimUrl = getEnv('AFFILIATE_YESIM_URL')?.trim() || 'https://yesim.tpx.gr/yhsfRt7o';

  if (nonEuCity) {
    const place = nonEuCity.country || nonEuCity.name;
    extras.push({
      kind: 'esim',
      badge: tx.esimNonEuBadge,
      title: tx.airaloNonEuTitle(place),
      description: tx.airaloNonEuDesc(place),
      ctaLabel: tx.airaloNonEuCta,
      partner: 'Airalo',
      city: nonEuCity.name,
      url: airaloUrl,
    });
    extras.push({
      kind: 'esim',
      badge: tx.yesimBadge,
      promoCode: 'YESIMX',
      title: tx.yesimNonEuTitle(place),
      description: tx.yesimNonEuDesc,
      ctaLabel: tx.yesimCta,
      partner: 'Yesim',
      city: nonEuCity.name,
      url: yesimUrl,
    });
  } else if (hasFlight) {
    extras.push({
      kind: 'esim',
      badge: tx.yesimBadge,
      promoCode: 'YESIMX',
      title: tx.yesimEuTitle,
      description: tx.yesimEuDesc(mainCity?.name || tx.tripWord),
      ctaLabel: tx.yesimCta,
      partner: 'Yesim',
      city: mainCity?.name,
      url: yesimUrl,
    });
    extras.push({
      kind: 'esim',
      badge: tx.airaloGlobalBadge,
      title: tx.airaloEuTitle(mainCity?.country || mainCity?.name || tx.europeWord),
      description: tx.airaloEuDesc,
      ctaLabel: tx.airaloEuCta,
      partner: 'Airalo',
      city: mainCity?.name,
      url: airaloUrl,
    });
  }

  // 4. Transfer privado aeroporto/estação ↔ alojamento (GetTransfer oficial)
  const hasSecondaryAirport = args.transports.some(
    (t) =>
      SECONDARY_AIRPORTS.test(t.from) ||
      SECONDARY_AIRPORTS.test(t.to) ||
      Boolean(t.segments?.some((s) => SECONDARY_AIRPORTS.test(s.from) || SECONDARY_AIRPORTS.test(s.to)))
  );
  const hasLateArrival = args.transports.some(
    (t) => t.mode === 'aviao' && (t.arriveTime >= '21:00' || t.arriveTime < '06:30')
  );
  const transferUrl = getEnv('AFFILIATE_TRANSFER_URL')?.trim() || 'https://gettransfer.tpx.gr/QRI3qL23';

  if (mainCity) {
    extras.push({
      kind: 'transfer',
      badge: hasSecondaryAirport
        ? tx.trSecBadge
        : hasLateArrival
          ? tx.trNightBadge
          : hasFlight
            ? tx.trFlightBadge
            : tx.trStdBadge,
      title: hasFlight ? tx.trFlightTitle(mainCity.name) : tx.trStdTitle(mainCity.name),
      description: hasSecondaryAirport
        ? tx.trSecDesc
        : hasLateArrival
          ? tx.trNightDesc
          : tx.trStdDesc(mainCity.name),
      ctaLabel: tx.trCta,
      partner: 'GetTransfer',
      city: mainCity.name,
      url: transferUrl,
    });
  }

  return extras;
}

/** Constrói URL de tracking absoluto (usado no PDF para medir cliques mesmo fora do site). */
export function buildAbsoluteTrackedUrl(args: {
  url: string;
  partner: string;
  category: string;
  city?: string;
}): string {
  const p = new URLSearchParams({
    u: args.url,
    p: args.partner,
    c: args.category,
  });
  if (args.city) p.set('city', args.city);
  return `https://fairtryp.com/go?${p.toString()}`;
}
