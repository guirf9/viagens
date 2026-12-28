import type { AppLanguage, LodgingOption, LodgingTier, SourceLink, TripQuery } from '../src/types/trip.js';
import { classifyQueryTravelers } from '../src/utils/travelers.js';
import { getCachedJson, setCachedJson } from './cache.js';
import { getEnv } from './env.js';
import { googleHl, safeLang, serverT } from './i18n.js';
import { lodgingLink } from './links.js';
import { isProviderInCooldown, markProviderCooldown } from './serpapi.js';

const GOOGLE_HOTELS_TTL = 12 * 60 * 60; // 12 horas na Cloudflare D1
const googleHotelsMemCache = new Map<string, { options: LodgingOption[]; sources: SourceLink[] }>();

/**
 * Constrói o link direto para comparar uma propriedade específica (ou cidade) no Google Hotels
 * com datas exatas, nº de hóspedes, moeda EUR e idioma do utilizador.
 */
export function buildGoogleHotelsUrl(args: {
  name?: string;
  city: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children?: number;
  lang?: AppLanguage;
}): string {
  const hl = googleHl(args.lang);
  const qParts = [
    args.name ? `${args.name} ${args.city}` : `Hotels in ${args.city}`,
    args.checkIn,
    'to',
    args.checkOut,
  ];
  const params = new URLSearchParams({
    q: qParts.join(' '),
    hl,
    curr: 'EUR',
  });
  return `https://www.google.com/travel/search?${params.toString()}`;
}

export function searchApiConfigured(): boolean {
  return Boolean(getEnv('SEARCHAPI_KEY')?.trim());
}

export function dataForSeoConfigured(): boolean {
  return Boolean(getEnv('DATAFORSEO_LOGIN')?.trim() && getEnv('DATAFORSEO_PASSWORD')?.trim());
}

interface GoogleHotelProp {
  name?: string;
  type?: string;
  extracted_hotel_class?: number;
  hotel_class?: string;
  overall_rating?: number;
  rating?: number;
  reviews?: number;
  check_in_time?: string;
  check_out_time?: string;
  link?: string;
  gps_coordinates?: { latitude?: number; longitude?: number };
  images?: Array<{ thumbnail?: string; original_image?: string; original?: string }>;
  rate_per_night?: {
    extracted_lowest?: number;
    extracted_before_taxes_fees?: number;
  };
  total_rate?: {
    extracted_lowest?: number;
    extracted_before_taxes_fees?: number;
  };
  price_per_night?: { extracted_price?: number };
  total_price?: { extracted_price?: number };
  prices?: Array<{
    source?: string;
    rate_per_night?: { extracted_lowest?: number };
    price_per_night?: { extracted_price?: number };
    total_price?: { extracted_price?: number };
    link?: string;
  }>;
}

function extractPrices(p: GoogleHotelProp, nights: number): { total: number; perNight: number } | null {
  const rawTotal =
    p.total_rate?.extracted_lowest ||
    p.total_price?.extracted_price ||
    p.total_rate?.extracted_before_taxes_fees ||
    0;
  const rawNight =
    p.rate_per_night?.extracted_lowest ||
    p.price_per_night?.extracted_price ||
    p.rate_per_night?.extracted_before_taxes_fees ||
    0;

  if (rawTotal > 0) {
    const normalizedTotal =
      nights >= 2 && rawNight > 0 && rawTotal < rawNight * nights * 0.75
        ? rawNight * nights
        : rawTotal;
    return {
      total: Math.round(normalizedTotal),
      perNight: Math.round(rawNight > 0 ? rawNight : normalizedTotal / Math.max(1, nights)),
    };
  }
  if (rawNight > 0) {
    return {
      total: Math.round(rawNight * Math.max(1, nights)),
      perNight: Math.round(rawNight),
    };
  }
  const bestOta = (p.prices || [])
    .map((x) => x.total_price?.extracted_price || (x.rate_per_night?.extracted_lowest || x.price_per_night?.extracted_price || 0) * nights)
    .filter((v) => v > 0)
    .sort((a, b) => a - b)[0];
  if (bestOta && bestOta > 0) {
    return {
      total: Math.round(bestOta),
      perNight: Math.round(bestOta / Math.max(1, nights)),
    };
  }
  return null;
}

function mapGoogleHotelProperties(args: {
  props: GoogleHotelProp[];
  sourcePrefix: string;
  query: TripQuery;
  city: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  lang: AppLanguage;
}): LodgingOption[] {
  const st = serverT(args.lang);
  const tb = classifyQueryTravelers(args.query);
  const childrenCount = tb.childAges.length;
  const rooms = tb.rooms;

  const enriched = args.props
    .map((p) => {
      if (!p.name) return null;
      const prices = extractPrices(p, args.nights);
      if (!prices) return null;
      return { p, prices };
    })
    .filter((x): x is { p: GoogleHotelProp; prices: { total: number; perNight: number } } => x !== null)
    .sort((a, b) => a.prices.total - b.prices.total)
    .slice(0, 14);

  return enriched.map(({ p, prices }, idx) => {
    const otaList = (p.prices || [])
      .map((x) => ({
        source: x.source || '',
        night: Math.round(x.rate_per_night?.extracted_lowest || x.price_per_night?.extracted_price || 0),
        link: x.link,
      }))
      .filter((x) => x.source && x.night > 0)
      .sort((a, b) => a.night - b.night);

    const bestSource = otaList[0]?.source || 'Google Hotels';
    const compared = otaList
      .slice(0, 4)
      .map((x) => `${x.source}: ${x.night}€${st.perNightShort}`)
      .join(' · ');

    const checkInTime = p.check_in_time?.match(/\d{2}:\d{2}/)?.[0] || '15:00';
    const checkOutTime = p.check_out_time?.match(/\d{2}:\d{2}/)?.[0] || '11:00';
    const imageUrl = p.images?.[0]?.thumbnail || p.images?.[0]?.original_image || p.images?.[0]?.original;
    const lat = p.gps_coordinates?.latitude;
    const lon = p.gps_coordinates?.longitude;

    const rawRating = p.overall_rating ?? p.rating;
    const rating10 =
      typeof rawRating === 'number' && rawRating > 0
        ? Math.round((rawRating <= 5 ? rawRating * 2 : rawRating) * 10) / 10
        : null;

    const isVacationRental = /vacation|rental|apartment/i.test(p.type || '');
    const isHostel = /hostel|albergue|ostello/i.test(`${p.type || ''} ${p.name}`);
    const kind = isHostel
      ? st.accommTypes.hostel
      : isVacationRental
        ? st.accommTypes.vacationRental
        : st.accommTypes.hotel;

    const bookingSearchUrl = lodgingLink({
      name: p.name!,
      city: args.city,
      checkIn: args.checkIn,
      checkOut: args.checkOut,
      query: args.query,
    });
    const googleHotelsUrl = buildGoogleHotelsUrl({
      name: p.name!,
      city: args.city,
      checkIn: args.checkIn,
      checkOut: args.checkOut,
      adults: args.query.adults,
      children: childrenCount,
      lang: args.lang,
    });

    const infantCribNote =
      tb.infants > 0
        ? ` + ${tb.infants} ${tb.infants === 1 ? 'bebé' : 'bebés'} (<2 anos, berço habitualmente grátis).`
        : '';

    return {
      id: `${args.sourcePrefix}-${args.city}-${idx}`,
      city: args.city,
      name: p.name!,
      kind,
      stars: p.extracted_hotel_class || null,
      area: `${args.city}${p.reviews ? ` (${st.reviewsWord(p.reviews)})` : ''}`,
      pricePerNight: prices.perNight,
      priceTotal: prices.total,
      checkInTime,
      checkOutTime,
      rating: rating10,
      approximate: false,
      availableConfirmed: true,
      roomsCount: rooms,
      providerName: bestSource,
      imageUrl,
      lat,
      lon,
      directHotelUrl: p.link || undefined,
      googleHotelsUrl,
      notes: compared
        ? `${st.confirmedAvailable} (Google Hotels). ${st.comparedPrefix}: ${compared}.${infantCribNote}`
        : `${st.confirmedVia(`${bestSource} / Google Hotels`)}${infantCribNote}`,
      bookingUrl: otaList[0]?.link || bookingSearchUrl,
    };
  });
}

/**
 * Pesquisa Google Hotels LIVE via SearchApi.io (100 pesquisas grátis sem cartão, `engine=google_hotels`, `sort_by=lowest_price`)
 * com fallback automático para `vacation_rentals=true` e cache persistente de 12h na Cloudflare D1.
 */
export async function fetchSearchApiGoogleHotels(args: {
  query: TripQuery;
  city: string;
  country?: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  tier?: LodgingTier;
}): Promise<{ options: LodgingOption[]; sources: SourceLink[] }> {
  const apiKey = getEnv('SEARCHAPI_KEY')?.trim();
  if (!apiKey) return { options: [], sources: [] };
  if (await isProviderInCooldown('searchapi')) return { options: [], sources: [] };

  const tier: LodgingTier = args.tier || 'budget';
  const lang = safeLang(args.query.lang);
  const st = serverT(lang);
  const city = args.city.trim();
  const tb = classifyQueryTravelers(args.query);
  const hotelAges = tb.hotelChildrenAges; // apenas crianças >= 2 anos (bebés <2 dormem em berço; Google Hotels rejeita idade 0 com HTTP 400!)
  const childrenCount = tb.childAges.length;
  const cacheKey = `ghotels:searchapi:v5|${tier}|${city.toLowerCase()}|${args.checkIn}|${args.checkOut}|${tb.rawAdults}|${hotelAges.join(',') || 'none'}|inf${tb.infants}|${lang}`;

  const cached =
    googleHotelsMemCache.get(cacheKey) ||
    (await getCachedJson<{ options: LodgingOption[]; sources: SourceLink[] }>(cacheKey));
  if (cached) {
    googleHotelsMemCache.set(cacheKey, cached);
    return cached;
  }

  const runQuery = async (vacationRentals: boolean): Promise<{ props: GoogleHotelProp[]; quotaError: boolean }> => {
    const qText = args.country ? `Hotels in ${city}, ${args.country}` : `Hotels in ${city}`;
    const params = new URLSearchParams({
      engine: 'google_hotels',
      q: qText,
      check_in_date: args.checkIn,
      check_out_date: args.checkOut,
      adults: String(tb.rawAdults),
      currency: 'EUR',
      hl: lang,
      api_key: apiKey,
    });
    if (tier === 'budget') {
      params.set('sort_by', 'lowest_price');
    } else if (tier === 'midrange') {
      params.set('hotel_class', '3,4');
    } else if (tier === 'luxury') {
      params.set('hotel_class', '4,5');
      params.set('sort_by', 'highest_rating');
    }
    if (hotelAges.length > 0) {
      params.set('children', String(hotelAges.length));
      params.set('children_ages', hotelAges.join(','));
    }
    if (vacationRentals) params.set('vacation_rentals', 'true');

    const res = await fetch(`https://www.searchapi.io/api/v1/search?${params.toString()}`, {
      signal: AbortSignal.timeout(15000),
    });
    if (res.status === 429 || res.status === 402 || res.status === 403) {
      markProviderCooldown('searchapi', 3 * 60 * 60);
      return { props: [], quotaError: true };
    }
    if (!res.ok) return { props: [], quotaError: false };
    const data = (await res.json()) as { error?: string; properties?: GoogleHotelProp[]; ads?: GoogleHotelProp[] };
    if (data.error && /used all|quota|limit|upgrade/i.test(data.error)) {
      markProviderCooldown('searchapi', 3 * 60 * 60);
      return { props: [], quotaError: true };
    }
    return { props: [...(data.properties || []), ...(data.ads || [])], quotaError: false };
  };

  try {
    const first = await runQuery(false);
    if (first.quotaError) return { options: [], sources: [] };
    let options = mapGoogleHotelProperties({
      props: first.props,
      sourcePrefix: 'gh-sa',
      query: args.query,
      city,
      checkIn: args.checkIn,
      checkOut: args.checkOut,
      nights: args.nights,
      lang,
    });

    if (options.length < 3) {
      const vr = await runQuery(true);
      if (vr.quotaError) return { options, sources: [] };
      const vrOpts = mapGoogleHotelProperties({
        props: vr.props,
        sourcePrefix: 'gh-sa-vr',
        query: args.query,
        city,
        checkIn: args.checkIn,
        checkOut: args.checkOut,
        nights: args.nights,
        lang,
      });
      options = [...options, ...vrOpts].sort((a, b) => (a.priceTotal ?? Infinity) - (b.priceTotal ?? Infinity)).slice(0, 10);
    }

    const sources: SourceLink[] =
      options.length > 0
        ? [
            {
              title: st.googleHotelsSource(city),
              url: buildGoogleHotelsUrl({
                city,
                checkIn: args.checkIn,
                checkOut: args.checkOut,
                adults: args.query.adults,
                children: childrenCount,
                lang,
              }),
            },
          ]
        : [];

    const result = { options, sources };
    if (options.length > 0) {
      googleHotelsMemCache.set(cacheKey, result);
      setCachedJson(cacheKey, result, GOOGLE_HOTELS_TTL);
    }
    return result;
  } catch {
    return { options: [], sources: [] };
  }
}

interface DataForSeoHotelItem {
  title?: string;
  hotel_identifier?: string;
  stars?: number;
  url?: string;
  price?: { price?: number; displayed_price?: string };
  prices?: { price?: number; displayed_price?: string };
  overview_images?: string[];
  hotel_images?: string[];
  location?: { latitude?: number; longitude?: number };
  rating?: { value?: number; votes_count?: number };
}

/**
 * Pesquisa Google Hotels LIVE via DataForSEO Business Data API (`hotel_searches/live`, pay-as-you-go ~$0,004/pesquisa)
 * com `sort_by: 'lowest_price'` e cache persistente de 12h na Cloudflare D1.
 */
export async function fetchDataForSeoGoogleHotels(args: {
  query: TripQuery;
  city: string;
  country?: string;
  lat?: number;
  lon?: number;
  checkIn: string;
  checkOut: string;
  nights: number;
  tier?: LodgingTier;
}): Promise<{ options: LodgingOption[]; sources: SourceLink[] }> {
  const login = getEnv('DATAFORSEO_LOGIN')?.trim();
  const password = getEnv('DATAFORSEO_PASSWORD')?.trim();
  if (!login || !password) return { options: [], sources: [] };

  const tier: LodgingTier = args.tier || 'budget';
  const lang = safeLang(args.query.lang);
  const st = serverT(lang);
  const city = args.city.trim();
  const tb = classifyQueryTravelers(args.query);
  const hotelAges = tb.hotelChildrenAges;
  const childrenCount = tb.childAges.length;
  const rooms = tb.rooms;
  const cacheKey = `ghotels:dfs:v4|${tier}|${city.toLowerCase()}|${args.checkIn}|${args.checkOut}|${tb.rawAdults}|${hotelAges.join(',') || 'none'}|inf${tb.infants}|${lang}`;

  const cached =
    googleHotelsMemCache.get(cacheKey) ||
    (await getCachedJson<{ options: LodgingOption[]; sources: SourceLink[] }>(cacheKey));
  if (cached) {
    googleHotelsMemCache.set(cacheKey, cached);
    return cached;
  }

  const keyword = args.country ? `Hotels in ${city}, ${args.country}` : `Hotels in ${city}`;
  const taskBody: Record<string, unknown> = {
    keyword,
    language_code: lang,
    currency: 'EUR',
    check_in: args.checkIn,
    check_out: args.checkOut,
    adults: tb.rawAdults,
    sort_by: tier === 'budget' ? 'lowest_price' : tier === 'luxury' ? 'highest_rating' : 'relevance',
    depth: 24,
  };
  if (tier === 'midrange') taskBody.stars = [3, 4];
  else if (tier === 'luxury') taskBody.stars = [4, 5];
  if (typeof args.lat === 'number' && typeof args.lon === 'number') {
    taskBody.location_coordinate = `${args.lat.toFixed(4)},${args.lon.toFixed(4)},11z`;
  } else {
    taskBody.location_code = 2620; // Portugal (global Google Hotels query with city in keyword)
  }
  if (hotelAges.length > 0) {
    taskBody.children = hotelAges;
  }

  try {
    const auth = btoa(`${login}:${password}`);
    const res = await fetch('https://api.dataforseo.com/v3/business_data/google/hotel_searches/live', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([taskBody]),
      signal: AbortSignal.timeout(18000),
    });
    if (!res.ok) return { options: [], sources: [] };
    const data = (await res.json()) as {
      tasks?: Array<{
        result?: Array<{ items?: DataForSeoHotelItem[] }>;
      }>;
    };
    const items = data.tasks?.[0]?.result?.[0]?.items || [];

    const options: LodgingOption[] = items
      .map((item) => {
        const name = item.title?.trim();
        const rawNight = item.prices?.price ?? item.price?.price ?? 0;
        if (!name || typeof rawNight !== 'number' || rawNight <= 0) return null;
        const perNight = Math.round(rawNight);
        const total = Math.round(perNight * Math.max(1, args.nights));
        const rawRating = item.rating?.value;
        const rating10 =
          typeof rawRating === 'number' && rawRating > 0
            ? Math.round((rawRating <= 5 ? rawRating * 2 : rawRating) * 10) / 10
            : null;
        const isHostel = /hostel|albergue|ostello/i.test(name);
        const bookingSearchUrl = lodgingLink({
          name,
          city,
          checkIn: args.checkIn,
          checkOut: args.checkOut,
          query: args.query,
        });
        const googleHotelsUrl = buildGoogleHotelsUrl({
          name,
          city,
          checkIn: args.checkIn,
          checkOut: args.checkOut,
          adults: args.query.adults,
          children: childrenCount,
          lang,
        });
        const imageUrl = item.overview_images?.[0] || item.hotel_images?.[0];
        return {
          name,
          perNight,
          total,
          rating10,
          reviews: item.rating?.votes_count,
          stars: typeof item.stars === 'number' && item.stars > 0 ? item.stars : null,
          kind: isHostel ? st.accommTypes.hostel : st.accommTypes.hotel,
          lat: item.location?.latitude,
          lon: item.location?.longitude,
          imageUrl,
          directHotelUrl: item.url || undefined,
          googleHotelsUrl,
          bookingSearchUrl,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.total - b.total)
      .slice(0, 10)
      .map((h, idx) => ({
        id: `gh-dfs-${city}-${idx}`,
        city,
        name: h.name,
        kind: h.kind,
        stars: h.stars,
        area: `${city}${h.reviews ? ` (${st.reviewsWord(h.reviews)})` : ''}`,
        pricePerNight: h.perNight,
        priceTotal: h.total,
        checkInTime: h.kind === st.accommTypes.hostel ? '14:00' : '15:00',
        checkOutTime: '11:00',
        rating: h.rating10,
        approximate: false,
        availableConfirmed: true,
        roomsCount: rooms,
        providerName: 'Google Hotels',
        imageUrl: h.imageUrl,
        lat: h.lat,
        lon: h.lon,
        directHotelUrl: h.directHotelUrl,
        googleHotelsUrl: h.googleHotelsUrl,
        notes: st.confirmedVia('Google Hotels'),
        bookingUrl: h.googleHotelsUrl || h.bookingSearchUrl,
      }));

    const sources: SourceLink[] =
      options.length > 0
        ? [
            {
              title: st.googleHotelsSource(city),
              url: buildGoogleHotelsUrl({
                city,
                checkIn: args.checkIn,
                checkOut: args.checkOut,
                adults: args.query.adults,
                children: childrenCount,
                lang,
              }),
            },
          ]
        : [];

    const result = { options, sources };
    if (options.length > 0) {
      googleHotelsMemCache.set(cacheKey, result);
      setCachedJson(cacheKey, result, GOOGLE_HOTELS_TTL);
    }
    return result;
  } catch {
    return { options: [], sources: [] };
  }
}
