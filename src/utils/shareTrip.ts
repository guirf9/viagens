import type { AppLanguage, TripQuery, TripStop, TripType } from '../types/trip';
import { addDays, diffDays, todayStr } from './dates';
import { normalizeChildAges } from './travelers';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_LANGS: AppLanguage[] = ['pt', 'en', 'es', 'fr', 'de'];

function getBaseShareOrigin(): string {
  if (typeof window !== 'undefined' && /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(window.location.origin)) {
    return window.location.origin;
  }
  return 'https://fairtryp.com';
}

/**
 * Constrói um URL curto e legível com a viagem pré-preenchida para partilhar no WhatsApp, redes sociais ou QR Code.
 */
export function buildShareUrl(query: TripQuery, lang?: AppLanguage, forceProdOrigin = false): string {
  const origin = forceProdOrigin ? 'https://fairtryp.com' : getBaseShareOrigin();
  const params = new URLSearchParams();

  if (query.tripType !== 'roundtrip') {
    params.set('trip', query.tripType);
  }
  if (query.origin.trim()) {
    params.set('from', query.origin.trim());
  }

  if (query.tripType === 'multicity') {
    const encodedStops = query.stops
      .filter((s) => s.city.trim())
      .map((s) => `${s.city.trim()}:${Math.max(1, Math.min(25, s.nights || 2))}`)
      .join(',');
    if (encodedStops) params.set('stops', encodedStops);
  } else if (query.destination.trim()) {
    params.set('to', query.destination.trim());
  }

  if (query.dateMode === 'flexible') {
    params.set('dm', 'flex');
    if (query.flexibleMonth) params.set('month', query.flexibleMonth);
    if (
      query.tripType === 'roundtrip' &&
      query.flexibleReturnMonth &&
      query.flexibleReturnMonth !== query.flexibleMonth
    ) {
      params.set('retMonth', query.flexibleReturnMonth);
    }
    if (query.tripType === 'roundtrip') {
      params.set('nights', String(Math.max(0, Number.isFinite(query.flexibleNights) ? query.flexibleNights : 4)));
    } else if (query.tripType === 'oneway') {
      params.set('nights', String(Math.max(0, query.stayNights ?? 3)));
    }
  } else {
    if (query.departureDate && ISO_DATE_RE.test(query.departureDate)) {
      params.set('dep', query.departureDate);
    }
    if (query.tripType === 'roundtrip' && query.returnDate && ISO_DATE_RE.test(query.returnDate)) {
      params.set('ret', query.returnDate);
    } else if (query.tripType === 'oneway') {
      params.set('nights', String(Math.max(0, query.stayNights ?? 3)));
    }
  }

  if (query.adults !== 2) {
    params.set('adults', String(Math.max(1, Math.min(10, query.adults || 2))));
  }
  if (query.children > 0) {
    params.set('children', String(Math.max(0, Math.min(10, query.children))));
    const ages = normalizeChildAges(query.children, query.childAges);
    if (ages.length > 0) params.set('ages', ages.join(','));
  }
  if (lang && lang !== 'pt') {
    params.set('lang', lang);
  }

  const qs = params.toString();
  return qs ? `${origin}/?${qs}` : `${origin}/`;
}

/**
 * Lê os parâmetros partilhados na URL (?from=...&to=...&dep=...&ret=...) e preenche o formulário com datas válidas no futuro.
 */
export function parseSharedTripFromUrl(
  search: string,
  fallback: TripQuery
): { query: TripQuery; isShared: boolean; sharedLang?: AppLanguage } {
  const params = new URLSearchParams(search);
  const rawLang = params.get('lang')?.toLowerCase() as AppLanguage | undefined;
  const sharedLang = rawLang && VALID_LANGS.includes(rawLang) ? rawLang : undefined;

  const from = params.get('from')?.trim();
  const to = params.get('to')?.trim();
  const stopsParam = params.get('stops')?.trim();

  if (!from && !to && !stopsParam) {
    return { query: fallback, isShared: false, sharedLang };
  }

  const rawTrip = params.get('trip')?.toLowerCase();
  let tripType: TripType =
    rawTrip === 'oneway' || rawTrip === 'multicity' || rawTrip === 'roundtrip'
      ? rawTrip
      : stopsParam
        ? 'multicity'
        : 'roundtrip';

  let stops: TripStop[] = fallback.stops;
  if (stopsParam) {
    const parsedStops = stopsParam
      .split(',')
      .map((chunk, idx): TripStop | null => {
        const [rawCity, rawNights] = chunk.split(':');
        const city = (rawCity || '').trim();
        if (!city) return null;
        const nights = Math.max(1, Math.min(25, Number(rawNights) || 3));
        return { id: `shared-stop-${idx}-${city.slice(0, 6)}`, city, nights };
      })
      .filter((s): s is TripStop => s !== null)
      .slice(0, 6);

    if (parsedStops.length >= 2) {
      stops = parsedStops;
      tripType = 'multicity';
    }
  }

  const tomorrow = addDays(todayStr(), 1);
  const dm = params.get('dm') === 'flex' ? 'flexible' : 'specific';
  const rawDep = params.get('dep')?.trim();
  const rawRet = params.get('ret')?.trim();
  const rawNightsParam = params.get('nights');
  const rawNights = rawNightsParam != null ? Number(rawNightsParam) : NaN;
  const validNights = Number.isFinite(rawNights) && rawNights >= 0 && rawNights <= 60 ? Math.round(rawNights) : null;

  let departureDate = fallback.departureDate;
  let returnDate = fallback.returnDate;

  if (rawDep && ISO_DATE_RE.test(rawDep)) {
    const span =
      rawRet && ISO_DATE_RE.test(rawRet) && rawRet > rawDep
        ? Math.min(30, diffDays(rawDep, rawRet))
        : validNights || 4;
    if (rawDep >= tomorrow) {
      departureDate = rawDep;
      returnDate = rawRet && ISO_DATE_RE.test(rawRet) && rawRet > rawDep ? rawRet : addDays(rawDep, span);
    } else {
      // Se o link partilhado tinha datas já passadas, mantém a duração mas move para o futuro
      departureDate = fallback.departureDate;
      returnDate = addDays(departureDate, span);
    }
  } else if (tripType === 'multicity') {
    const totalNights = stops.reduce((s, st) => s + st.nights, 0);
    returnDate = addDays(departureDate, totalNights);
  }

  const rawAdults = Number(params.get('adults'));
  const rawChildren = Number(params.get('children'));
  const adults = Number.isFinite(rawAdults) && rawAdults >= 1 && rawAdults <= 10 ? Math.round(rawAdults) : fallback.adults;
  const children = Number.isFinite(rawChildren) && rawChildren >= 0 && rawChildren <= 10 ? Math.round(rawChildren) : fallback.children;
  const rawAgesParam = params.get('ages')?.trim();
  const parsedAges = rawAgesParam
    ? rawAgesParam
        .split(',')
        .map((x) => Number(x.trim()))
        .filter((n) => Number.isFinite(n) && n >= 0 && n <= 17)
    : undefined;
  const childAges = children > 0 ? normalizeChildAges(children, parsedAges ?? fallback.childAges) : [];

  const query: TripQuery = {
    ...fallback,
    tripType,
    origin: from || fallback.origin,
    destination: tripType === 'multicity' ? stops[0]?.city || '' : to || fallback.destination,
    stops,
    dateMode: dm,
    departureDate,
    returnDate,
    flexibleMonth: params.get('month')?.trim() || fallback.flexibleMonth,
    flexibleReturnMonth: params.get('retMonth')?.trim() || params.get('month')?.trim() || fallback.flexibleReturnMonth,
    flexibleNights: tripType === 'roundtrip' && validNights !== null ? validNights : fallback.flexibleNights,
    stayNights: tripType === 'oneway' && validNights !== null ? validNights : fallback.stayNights,
    adults,
    children,
    childAges,
    lang: sharedLang || fallback.lang,
  };

  return { query, isShared: Boolean(from && (to || stopsParam)), sharedLang };
}

/** Texto apelativo pronto a enviar por WhatsApp ou partilha nativa. */
export function buildShareMessage(args: {
  routeLabel: string;
  priceLabel?: string | null;
  url: string;
  lang: AppLanguage;
}): string {
  const { routeLabel, priceLabel, url, lang } = args;
  const priceBit = priceLabel ? ` (${priceLabel})` : '';
  switch (lang) {
    case 'en':
      return `Check out this trip I found on FairTryp (zero fees): ${routeLabel}${priceBit} — live transport, stays on map & PDF guide: ${url}`;
    case 'es':
      return `Mira este viaje que encontré en FairTryp (sin tasas): ${routeLabel}${priceBit} — transportes reales, alojamientos en el mapa y guía PDF: ${url}`;
    case 'fr':
      return `Regarde ce voyage trouvé sur FairTryp (zéro frais) : ${routeLabel}${priceBit} — transports en direct, hébergements sur carte et guide PDF : ${url}`;
    case 'de':
      return `Schau dir diese Reise auf FairTryp an (ohne Gebühren): ${routeLabel}${priceBit} — Live-Verbindungen, Unterkünfte auf Karte & PDF-Guide: ${url}`;
    default:
      return `Olha esta viagem que encontrei no FairTryp (sem taxas): ${routeLabel}${priceBit} — transportes reais, alojamentos no mapa e guia PDF: ${url}`;
  }
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
