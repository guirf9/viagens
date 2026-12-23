import type { GuideExtra, TransportOption } from '../src/types/trip.js';
import { getEnv } from './env.js';

/**
 * Domínios explicitamente permitidos no redirecionador /go para impedir qualquer abuso de open-redirect.
 */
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
  'tiqets.com',
  'civitatis.com',
  'airalo.com',
  'holafly.com',
  'heymondo.pt',
  'heymondo.com',
  'iatiseguros.pt',
  'safetywing.com',
  'discovercars.com',
  'welcomepickups.com',
  'kiwi.com',
  'tp.media',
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
  const gygPartnerId = getEnv('AFFILIATE_GETYOURGUIDE_ID')?.trim();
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
    parsed.searchParams.set('utm_medium', 'online_publisher');
    parsed.searchParams.set('cmp', 'fairtryp');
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
 * Gera recomendações contextuais relevantes para a viagem escolhida (sem spam — apenas o que faz sentido nesta rota).
 */
export function buildContextualExtras(args: {
  cities: Array<{ name: string; countryCode?: string; country?: string }>;
  transports: TransportOption[];
}): GuideExtra[] {
  const extras: GuideExtra[] = [];
  const mainCity = args.cities[0];

  // 1. Bilhetes sem filas e experiências (GetYourGuide) para cada cidade visitada (máx. 2 cartões)
  for (const city of args.cities.slice(0, 2)) {
    const gygUrl = `https://www.getyourguide.com/s/?q=${encodeURIComponent(city.name)}&searchSource=3`;
    extras.push({
      kind: 'atividades',
      badge: 'Sem filas',
      title: `Bilhetes e tours em ${city.name}`,
      description: `Compare entradas prioritárias em museus, monumentos e visitas guiadas em ${city.name} com cancelamento gratuito até 24h.`,
      ctaLabel: `Ver atividades em ${city.name}`,
      partner: 'GetYourGuide',
      city: city.name,
      url: gygUrl,
    });
  }

  // 2. Seguro de viagem / Proteção de escala separada (Heymondo / personalizado via env)
  const hasSelfTransfer = args.transports.some((t) => Boolean(t.segments && t.segments.length >= 2));
  const nonEuCity = args.cities.find((c) => c.countryCode && !EU_EEA_ROAMING_CODES.has(c.countryCode.toUpperCase()));
  const insuranceUrl = getEnv('AFFILIATE_INSURANCE_URL')?.trim() || 'https://heymondo.pt/';

  if (hasSelfTransfer) {
    extras.push({
      kind: 'seguro',
      badge: 'Recomendado · 2 voos separados',
      title: 'Seguro de viagem e proteção de escala',
      description:
        'A sua viagem inclui ligação self-transfer (2 bilhetes separados). Proteja-se contra atrasos, perda de ligação, bagagem e despesas médicas.',
      ctaLabel: 'Simular seguro de viagem',
      partner: 'Heymondo',
      city: mainCity?.name,
      url: insuranceUrl,
    });
  } else if (nonEuCity) {
    extras.push({
      kind: 'seguro',
      badge: 'Fora da UE',
      title: `Seguro de saúde e cancelamento (${nonEuCity.country || nonEuCity.name})`,
      description: `O Cartão Europeu de Seguro de Doença não cobre despesas médicas em ${nonEuCity.country || nonEuCity.name}. Viaje protegido desde poucos euros/dia.`,
      ctaLabel: 'Ver seguro de viagem',
      partner: 'Heymondo',
      city: nonEuCity.name,
      url: insuranceUrl,
    });
  } else {
    extras.push({
      kind: 'seguro',
      title: 'Seguro de viagem e cancelamento',
      description:
        'Proteção para cancelamento de voos, atrasos, bagagem extraviada e assistência médica 24h durante toda a viagem.',
      ctaLabel: 'Simular seguro',
      partner: 'Heymondo',
      city: mainCity?.name,
      url: insuranceUrl,
    });
  }

  // 3. eSIM de dados móveis (Airalo) — mostrado automaticamente quando há destino fora do roaming UE/EEE!
  if (nonEuCity) {
    const airaloUrl = `https://www.airalo.com/`;
    extras.push({
      kind: 'esim',
      badge: 'Fora do roaming UE',
      title: `eSIM de internet em ${nonEuCity.country || nonEuCity.name}`,
      description: `Evite tarifas caras de roaming em ${nonEuCity.country || nonEuCity.name}: instale um eSIM em 2 minutos antes de embarcar e aterre já com dados móveis.`,
      ctaLabel: 'Ver planos eSIM (Airalo)',
      partner: 'Airalo',
      city: nonEuCity.name,
      url: airaloUrl,
    });
  }

  // 4. Transfer aeroporto / Aluguer de carro (DiscoverCars / Welcome Pickups) quando há voo em aeroporto secundário, chegada noturna ou ilha/costa
  const hasFlight = args.transports.some((t) => t.mode === 'aviao');
  const hasSecondaryAirport = args.transports.some(
    (t) =>
      SECONDARY_AIRPORTS.test(t.from) ||
      SECONDARY_AIRPORTS.test(t.to) ||
      Boolean(t.segments?.some((s) => SECONDARY_AIRPORTS.test(s.from) || SECONDARY_AIRPORTS.test(s.to)))
  );
  const hasLateArrival = args.transports.some(
    (t) => t.mode === 'aviao' && (t.arriveTime >= '21:00' || t.arriveTime < '06:30')
  );
  const transferUrl = getEnv('AFFILIATE_TRANSFER_URL')?.trim() || 'https://www.discovercars.com/pt';

  if (hasFlight && (hasSecondaryAirport || hasLateArrival || mainCity)) {
    extras.push({
      kind: 'transfer',
      badge: hasSecondaryAirport ? 'Aeroporto secundário' : hasLateArrival ? 'Chegada noturna' : undefined,
      title: `Transfer ou carro em ${mainCity?.name || 'destino'}`,
      description: hasSecondaryAirport
        ? 'O seu voo usa um aeroporto secundário mais afastado do centro. Compare aluguer de carro ou transfer direto para o alojamento.'
        : hasLateArrival
          ? 'Chegada em horário noturno: garanta transporte do aeroporto até ao hotel sem surpresas.'
          : `Compare aluguer de carros sem taxas escondidas para explorar os arredores de ${mainCity?.name || 'destino'}.`,
      ctaLabel: 'Comparar carros e transfers',
      partner: 'DiscoverCars',
      city: mainCity?.name,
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
