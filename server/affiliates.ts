import type { GuideExtra, TransportOption } from '../src/types/trip.js';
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
 * Gera recomendações contextuais relevantes para a viagem escolhida (sem spam — apenas o que faz sentido nesta rota).
 */
export function buildContextualExtras(args: {
  cities: Array<{ name: string; countryCode?: string; country?: string }>;
  transports: TransportOption[];
}): GuideExtra[] {
  const extras: GuideExtra[] = [];
  const mainCity = args.cities[0];

  // 1. Bilhetes sem filas e experiências (GetYourGuide com partner_id oficial + Klook) para as cidades visitadas
  const gygId = getEnv('AFFILIATE_GETYOURGUIDE_ID')?.trim() || 'WXOYHKZ';
  const klookUrl = getEnv('AFFILIATE_KLOOK_URL')?.trim() || 'https://klook.tpx.gr/JjGeEqWZ';
  const nonEuCity = args.cities.find((c) => c.countryCode && !EU_EEA_ROAMING_CODES.has(c.countryCode.toUpperCase()));

  for (const city of args.cities.slice(0, 2)) {
    const gygUrl = `https://www.getyourguide.com/s/?q=${encodeURIComponent(city.name)}&searchSource=3&partner_id=${encodeURIComponent(gygId)}&travel_agent=1&cmp=share_to_earn`;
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

  if (mainCity) {
    extras.push({
      kind: 'atividades',
      badge: nonEuCity ? 'Passes & bilhetes móveis' : 'Passes & experiências',
      title: `Passes turísticos e atrações em ${mainCity.name}`,
      description: nonEuCity
        ? `Reserve bilhetes móveis instantâneos, passes de cidade, comboios turísticos e parques temáticos em ${mainCity.name} na Klook.`
        : `Compare também passes de cidade, bilhetes instantâneos no telemóvel e excursões em ${mainCity.name} na Klook.`,
      ctaLabel: 'Explorar na Klook',
      partner: 'Klook',
      city: mainCity.name,
      url: klookUrl,
    });
  }

  // 2. Seguro de viagem / Proteção de escala separada (Heymondo / personalizado via env)
  const hasSelfTransfer = args.transports.some((t) => Boolean(t.segments && t.segments.length >= 2));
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

  // 3. eSIM de dados móveis (Airalo + Yesim com 20% desconto YESIMX)
  // Mostrado em destinos fora do roaming UE/EEE, ou em viagens internacionais de avião (ex.: viajantes de fora da UE a visitar a Europa)
  const hasFlight = args.transports.some((t) => t.mode === 'aviao');
  const airaloUrl = getEnv('AFFILIATE_AIRALO_URL')?.trim() || 'https://airalo.tpx.gr/PXBW2MAh';
  const yesimUrl = getEnv('AFFILIATE_YESIM_URL')?.trim() || 'https://yesim.tpx.gr/yhsfRt7o';

  if (nonEuCity) {
    extras.push({
      kind: 'esim',
      badge: 'Fora do roaming UE',
      title: `Airalo eSIM em ${nonEuCity.country || nonEuCity.name}`,
      description: `Evite tarifas caras de roaming em ${nonEuCity.country || nonEuCity.name}: instale o eSIM em 2 minutos antes de embarcar e aterre já com internet.`,
      ctaLabel: 'Ver planos Airalo eSIM',
      partner: 'Airalo',
      city: nonEuCity.name,
      url: airaloUrl,
    });
    extras.push({
      kind: 'esim',
      badge: '20% OFF · Código YESIMX',
      promoCode: 'YESIMX',
      title: `Yesim eSIM em ${nonEuCity.country || nonEuCity.name} (-20%)`,
      description: `Obtenha 20% de desconto na primeira compra com o código promocional YESIMX. Dados móveis ilimitados ou por pacote sem trocar de cartão SIM.`,
      ctaLabel: 'Ativar 20% na Yesim',
      partner: 'Yesim',
      city: nonEuCity.name,
      url: yesimUrl,
    });
  } else if (hasFlight) {
    extras.push({
      kind: 'esim',
      badge: '20% OFF · Código YESIMX',
      promoCode: 'YESIMX',
      title: `eSIM para viagem (Yesim -20% / Airalo)`,
      description: `Viaja de fora da UE ou precisa de dados extra em ${mainCity?.name || 'viagem'}? Use o código YESIMX na Yesim para 20% de desconto na 1.ª compra.`,
      ctaLabel: 'Ativar 20% na Yesim',
      partner: 'Yesim',
      city: mainCity?.name,
      url: yesimUrl,
    });
    extras.push({
      kind: 'esim',
      badge: 'eSIM global',
      title: `Airalo eSIM (${mainCity?.country || mainCity?.name || 'Europa'})`,
      description: `Compare também os planos eSIM da Airalo com ativação imediata no telemóvel em mais de 200 destinos.`,
      ctaLabel: 'Ver planos Airalo',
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
        ? 'Aeroporto secundário'
        : hasLateArrival
          ? 'Chegada noturna'
          : hasFlight
            ? 'Aeroporto ↔ Hotel'
            : 'Transfer privado',
      title: hasFlight
        ? `Transfer aeroporto → alojamento em ${mainCity.name}`
        : `Transfer privado em ${mainCity.name}`,
      description: hasSecondaryAirport
        ? 'O seu voo usa um aeroporto secundário mais afastado do centro. Compare propostas de motoristas com preço fixo na GetTransfer.'
        : hasLateArrival
          ? 'Chegada em horário noturno: reserve transfer privado do aeroporto até ao hotel com preço fechado antes de viajar.'
          : `Compare transferes privados do aeroporto ou estação até ao alojamento em ${mainCity.name} com preço fixo na GetTransfer.`,
      ctaLabel: 'Comparar transfers na GetTransfer',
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
