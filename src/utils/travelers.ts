import type { TripQuery } from '../types/trip';

export const DEFAULT_CHILD_AGE = 8;
export const RYANAIR_INFANT_FEE_EUR = 25;

/**
 * Normaliza o array de idades das crianças para ter exatamente `children` elementos (inteiros 0..17).
 * Mantém compatibilidade total com viagens antigas que não tinham `childAges`.
 */
export function normalizeChildAges(children: number, rawAges?: number[]): number[] {
  const count = Math.max(0, Math.min(10, Math.round(children || 0)));
  if (count === 0) return [];
  const src = Array.isArray(rawAges) ? rawAges : [];
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const raw = src[i];
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      out.push(Math.max(0, Math.min(17, Math.round(raw))));
    } else {
      out.push(DEFAULT_CHILD_AGE);
    }
  }
  return out;
}

export interface TravelerBreakdown {
  /** Adultos declarados (18+) */
  rawAdults: number;
  /** Lista normalizada de idades das crianças (0..17) */
  childAges: number[];
  /** Total de passageiros (incluindo bebés) */
  totalGuests: number;
  /** Passageiros com lugar próprio (adultos + crianças >= 2 anos) */
  seatedPax: number;
  /** Bebés ao colo (0–1 anos) */
  infants: number;
  /** Crianças (2–11 anos) */
  kids2to11: number;
  /** Jovens (12–15 anos) */
  teens12to15: number;
  /** Jovens (16–17 anos) */
  youth16to17: number;

  /** Google Voos (SearchApi, HasData, SerpApi): 12+ = adulto, 2–11 = criança, 0–1 = bebé ao colo */
  gfAdults: number;
  gfChildren: number;
  gfInfantsOnLap: number;
  gfInfantsInSeat: number;

  /** Ryanair: 16+ = adult, 12–15 = teens, 2–11 = children, 0–1 = infants (taxa fixa ~25€/voo) */
  ryrAdults: number;
  ryrTeens: number;
  ryrChildren: number;
  ryrInfants: number;
  ryrSeatedPax: number;

  /** easyJet: 16+ = ap, 2–15 = cp, 0–1 = ip */
  ejAdults: number;
  ejChildren: number;
  ejInfants: number;

  /** Transavia: 12+ = adultCount, 2–11 = childCount, 0–1 = infantCount */
  tvAdults: number;
  tvChildren: number;
  tvInfants: number;

  /** FlixBus: 15+ = adult, 2–14 = children (lugar próprio); 0–1 = bebé ao colo GRÁTIS (não paga bilhete) */
  flixAdults: number;
  flixChildren: number;
  flixInfants: number;
  flixPaidPax: number;

  /** Comboios / Autocarros regionais (CP, Rede Expressos, RegioJet): <4 anos viajam grátis */
  transitPaidPax: number;
  transitFreeKids: number;

  /** Alojamentos: bebés <2 dormem em berço (não exigem cama/quarto extra); hotelChildrenAges contém apenas idades 2..17 */
  bedGuests: number;
  hotelChildrenAges: number[];
  rooms: number;
  airbnbAdults: number;
  airbnbChildren: number;
  airbnbInfants: number;

  /** Chave determinística para cache D1 (ex.: "1,8,14" ou "none") */
  agesKey: string;
}

/**
 * Classifica o grupo de viajantes segundo as faixas etárias reais de cada operadora aérea, rodoviária e hoteleira.
 */
export function classifyTravelers(
  adults: number,
  children: number,
  childAges?: number[]
): TravelerBreakdown {
  const rawAdults = Math.max(1, Math.min(10, Math.round(adults || 1)));
  const ages = normalizeChildAges(children, childAges);
  const totalGuests = rawAdults + ages.length;

  const infants = ages.filter((a) => a < 2).length;
  const kids2to11 = ages.filter((a) => a >= 2 && a <= 11).length;
  const teens12to15 = ages.filter((a) => a >= 12 && a <= 15).length;
  const youth16to17 = ages.filter((a) => a >= 16).length;
  const seatedPax = rawAdults + kids2to11 + teens12to15 + youth16to17;

  // Google Flights: 12+ conta como adulto; máximo 1 bebé ao colo por adulto (excesso vai para lugar próprio)
  const gfAdults = rawAdults + teens12to15 + youth16to17;
  const gfInfantsOnLap = Math.min(infants, gfAdults);
  const gfInfantsInSeat = Math.max(0, infants - gfInfantsOnLap);
  const gfChildren = kids2to11;

  // Ryanair: 16+ = adult, 12–15 = teens, 2–11 = children, 0–1 = infants
  const ryrAdults = rawAdults + youth16to17;
  const ryrTeens = teens12to15;
  const ryrChildren = kids2to11;
  const ryrInfants = infants;
  const ryrSeatedPax = ryrAdults + ryrTeens + ryrChildren;

  // easyJet: 16+ = adult, 2–15 = child, 0–1 = infant
  const ejAdults = rawAdults + youth16to17;
  const ejChildren = kids2to11 + teens12to15;
  const ejInfants = infants;

  // Transavia: 12+ = adult, 2–11 = child, 0–1 = infant
  const tvAdults = rawAdults + teens12to15 + youth16to17;
  const tvChildren = kids2to11;
  const tvInfants = infants;

  // FlixBus: 15+ = adult, 2–14 = children (lugar próprio); bebés <2 viajam grátis ao colo (política oficial FlixBus)
  const flixInfants = infants;
  const flixChildren = ages.filter((a) => a >= 2 && a <= 14).length;
  const flixAdults = rawAdults + ages.filter((a) => a >= 15).length;
  const flixPaidPax = Math.max(1, flixAdults + flixChildren);

  // Comboios / Autocarros (CP, Rede Expressos, RegioJet): crianças <4 anos viajam grátis
  const transitFreeKids = ages.filter((a) => a < 4).length;
  const transitPaidPax = Math.max(1, rawAdults + ages.filter((a) => a >= 4).length);

  // Alojamentos: bebés (<2) dormem em berço (não contam como cama/hóspede pago nem forçam quarto extra)
  const hotelChildrenAges = ages.filter((a) => a >= 2);
  const bedGuests = rawAdults + hotelChildrenAges.length;
  const rooms = Math.max(1, Math.ceil(bedGuests / 2));

  // Airbnb: 13+ = adults, 2–12 = children, 0–1 = infants
  const airbnbAdults = rawAdults + ages.filter((a) => a >= 13).length;
  const airbnbChildren = ages.filter((a) => a >= 2 && a <= 12).length;
  const airbnbInfants = infants;

  const agesKey = ages.length > 0 ? ages.join(',') : 'none';

  return {
    rawAdults,
    childAges: ages,
    totalGuests,
    seatedPax,
    infants,
    kids2to11,
    teens12to15,
    youth16to17,
    gfAdults,
    gfChildren,
    gfInfantsOnLap,
    gfInfantsInSeat,
    ryrAdults,
    ryrTeens,
    ryrChildren,
    ryrInfants,
    ryrSeatedPax,
    ejAdults,
    ejChildren,
    ejInfants,
    tvAdults,
    tvChildren,
    tvInfants,
    flixAdults,
    flixChildren,
    flixInfants,
    flixPaidPax,
    transitPaidPax,
    transitFreeKids,
    bedGuests,
    hotelChildrenAges,
    rooms,
    airbnbAdults,
    airbnbChildren,
    airbnbInfants,
    agesKey,
  };
}

/** Descrição canónica em PT do grupo (traduzida automaticamente pelo localizeDynamicText). */
export function formatGroupCountPt(tb: TravelerBreakdown): string {
  if (tb.infants <= 0) {
    return `${tb.totalGuests} ${tb.totalGuests === 1 ? 'pessoa' : 'pessoas'}`;
  }
  const seatedLabel = `${tb.seatedPax} ${tb.seatedPax === 1 ? 'lugar' : 'lugares'}`;
  const infantLabel = `${tb.infants} ${tb.infants === 1 ? 'bebé ao colo' : 'bebés ao colo'}`;
  return `${seatedLabel} + ${infantLabel}`;
}

export function classifyQueryTravelers(query: Pick<TripQuery, 'adults' | 'children' | 'childAges'>): TravelerBreakdown {
  return classifyTravelers(query.adults, query.children, query.childAges);
}

/**
 * Calcula o total real Ryanair para o grupo tendo em conta lugares ocupados (2+ anos)
 * e taxa fixa de bebé ao colo (<2 anos = 25€/segmento).
 */
export function computeRyanairGroupPrice(
  unitSeatFare: number,
  tb: TravelerBreakdown,
  segmentsCount = 1
): number {
  return Math.round((unitSeatFare * tb.ryrSeatedPax + tb.ryrInfants * RYANAIR_INFANT_FEE_EUR * segmentsCount) * 100) / 100;
}

/**
 * Calcula o total estimado de grupo para tarifas unitárias de companhias aéreas (ex.: Travelpayouts),
 * aplicando ~10% para bebés ao colo (<2 anos) ou 25€ por segmento quando é grupo Ryanair.
 */
export function computeAirlineUnitGroupPrice(
  unitFare: number,
  tb: TravelerBreakdown,
  isRyanairGroup = false,
  segmentsCount = 1
): number {
  const infantTotal = isRyanairGroup
    ? tb.ryrInfants * RYANAIR_INFANT_FEE_EUR * segmentsCount
    : tb.infants * Math.round(unitFare * 0.1 * 100) / 100;
  return Math.round((unitFare * tb.ryrSeatedPax + infantTotal) * 100) / 100;
}
