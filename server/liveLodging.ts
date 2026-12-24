import { addDays, diffDays } from '../src/utils/dates.js';
import type { LodgingCityGroup, LodgingOption, SourceLink, TripQuery } from '../src/types/trip.js';
import { getCachedJson, setCachedJson } from './cache.js';
import { geocodeCity, normalizeText } from './geo.js';
import { lodgingLink } from './links.js';
import { fetchSerpApiHotels, serpApiConfigured } from './serpapi.js';

const XOTELO_TTL = 6 * 60 * 60; // 6 horas na Cloudflare D1
const xoteloMemCache = new Map<string, LodgingOption[]>();

const UA = { 'User-Agent': 'FairTryp/1.0 (https://fairtryp.com)' };

const TRIPADVISOR_LOCATION_KEYS: Record<string, string> = {
  // Portugal
  leiria: 'g230085',
  lisboa: 'g189158',
  lisbon: 'g189158',
  porto: 'g189180',
  coimbra: 'g189143',
  braga: 'g189171',
  guimaraes: 'g189174',
  aveiro: 'g189140',
  evora: 'g189106',
  faro: 'g189116',
  algarve: 'g189116',
  lagos: 'g189117',
  albufeira: 'g189112',
  portimao: 'g189120',
  sagres: 'g189121',
  funchal: 'g189167',
  madeira: 'g189167',
  'ponta delgada': 'g189135',
  acores: 'g189135',
  viseu: 'g189149',
  setubal: 'g189163',
  sintra: 'g189164',
  cascais: 'g189154',
  estoril: 'g189156',
  nazare: 'g315902',
  fatima: 'g189157',
  tomar: 'g312717',
  'viana do castelo': 'g189185',
  braganca: 'g189172',
  covilha: 'g189145',
  guarda: 'g230084',
  'figueira da foz': 'g189146',
  chaves: 'g315901',
  mafra: 'g189159',
  ericeira: 'g189159',
  // Europa
  andorra: 'g190391',
  'andorra la vella': 'g190392',
  'andorra-a-velha': 'g190392',
  madrid: 'g187514',
  barcelona: 'g187497',
  sevilha: 'g187443',
  seville: 'g187443',
  valencia: 'g187529',
  malaga: 'g187438',
  bilbau: 'g187454',
  bilbao: 'g187454',
  palma: 'g187463',
  maiorca: 'g187462',
  ibiza: 'g187460',
  tenerife: 'g187479',
  'gran canaria': 'g187471',
  paris: 'g187147',
  nice: 'g187234',
  lyon: 'g187265',
  bordeus: 'g187079',
  bordeaux: 'g187079',
  roma: 'g187791',
  rome: 'g187791',
  florenca: 'g187895',
  florence: 'g187895',
  veneza: 'g187870',
  venice: 'g187870',
  milao: 'g187849',
  milan: 'g187849',
  napoles: 'g187785',
  naples: 'g187785',
  bolonha: 'g187801',
  londres: 'g186338',
  london: 'g186338',
  edimburgo: 'g186525',
  manchester: 'g187069',
  amesterdao: 'g188590',
  amsterdam: 'g188590',
  bruxelas: 'g188644',
  bruges: 'g188671',
  berlim: 'g187323',
  berlin: 'g187323',
  munique: 'g187309',
  munich: 'g187309',
  frankfurt: 'g187337',
  zurique: 'g188113',
  zurich: 'g188113',
  genebra: 'g188057',
  geneva: 'g188057',
  praga: 'g274707',
  prague: 'g274707',
  viena: 'g190454',
  vienna: 'g190454',
  budapeste: 'g274887',
  budapest: 'g274887',
  cracovia: 'g274772',
  varsovia: 'g274856',
  atenas: 'g189400',
  athens: 'g189400',
  dublin: 'g186605',
  oslo: 'g190479',
  estocolmo: 'g189852',
  copenhaga: 'g189541',
  marraquexe: 'g293734',
  marrakech: 'g293734',
  malta: 'g190311',
  istambul: 'g293974',
  istanbul: 'g293974',
  // Intercontinental
  'nova iorque': 'g60763',
  'new york': 'g60763',
  miami: 'g34438',
  'los angeles': 'g32655',
  'sao francisco': 'g60713',
  'san francisco': 'g60713',
  boston: 'g60745',
  orlando: 'g34515',
  'las vegas': 'g45963',
  toronto: 'g155019',
  'cidade do mexico': 'g150800',
  'mexico city': 'g150800',
  cancun: 'g150807',
  'rio de janeiro': 'g303506',
  'sao paulo': 'g303631',
  salvador: 'g303272',
  fortaleza: 'g303293',
  recife: 'g304560',
  'buenos aires': 'g312741',
  lima: 'g294316',
  bogota: 'g294074',
  santiago: 'g294305',
  dubai: 'g295424',
  doha: 'g294009',
  cairo: 'g294201',
  'cidade do cabo': 'g312659',
  'cape town': 'g312659',
  sal: 'g482848',
  'cabo verde': 'g482848',
  praia: 'g293775',
  luanda: 'g293763',
  maputo: 'g293819',
  toquio: 'g298184',
  tokyo: 'g298184',
  quioto: 'g298564',
  kyoto: 'g298564',
  banguecoque: 'g293916',
  bangkok: 'g293916',
  singapura: 'g294265',
  singapore: 'g294265',
  seul: 'g294197',
  seoul: 'g294197',
  'hong kong': 'g294217',
  bali: 'g294226',
  pequim: 'g294212',
  beijing: 'g294212',
  xangai: 'g308272',
  shanghai: 'g308272',
  sydney: 'g255060',
};

const dynamicKeyCache = new Map<string, string | null>();

async function fetchWikidataTripAdvisorId(qid: string): Promise<string | null> {
  const wdRes = await fetch(`https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`, {
    headers: UA,
    signal: AbortSignal.timeout(6000),
  });
  if (!wdRes.ok) return null;
  const wdJson = (await wdRes.json()) as {
    entities?: Record<
      string,
      {
        claims?: {
          P3134?: Array<{ mainsnak?: { datavalue?: { value?: string } } }>;
          P36?: Array<{ mainsnak?: { datavalue?: { value?: { id?: string } } } }>;
        };
      }
    >;
  };
  const claims = wdJson.entities?.[qid]?.claims;
  const taId = claims?.P3134?.[0]?.mainsnak?.datavalue?.value;
  if (taId && /^\d+$/.test(taId)) return `g${taId}`;

  const capitalId = claims?.P36?.[0]?.mainsnak?.datavalue?.value?.id;
  if (capitalId && capitalId !== qid) {
    const capRes = await fetch(`https://www.wikidata.org/wiki/Special:EntityData/${capitalId}.json`, {
      headers: UA,
      signal: AbortSignal.timeout(6000),
    });
    if (capRes.ok) {
      const capJson = (await capRes.json()) as {
        entities?: Record<
          string,
          { claims?: { P3134?: Array<{ mainsnak?: { datavalue?: { value?: string } } }> } }
        >;
      };
      const capTaId = capJson.entities?.[capitalId]?.claims?.P3134?.[0]?.mainsnak?.datavalue?.value;
      if (capTaId && /^\d+$/.test(capTaId)) return `g${capTaId}`;
    }
  }
  return null;
}

async function resolveTripAdvisorKey(city: string): Promise<string | null> {
  const norm = normalizeText(city);
  for (const [k, code] of Object.entries(TRIPADVISOR_LOCATION_KEYS)) {
    if (norm === k || norm.includes(k)) return code;
  }
  if (dynamicKeyCache.has(norm)) return dynamicKeyCache.get(norm) ?? null;

  for (const lang of ['pt', 'en']) {
    try {
      const wpRes = await fetch(
        `https://${lang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(city.trim())}&prop=pageprops&ppprop=wikibase_item&redirects=1&format=json`,
        { headers: UA, signal: AbortSignal.timeout(6000) }
      );
      if (!wpRes.ok) continue;
      const wpJson = (await wpRes.json()) as {
        query?: { pages?: Record<string, { pageprops?: { wikibase_item?: string } }> };
      };
      const qid = Object.values(wpJson.query?.pages || {})[0]?.pageprops?.wikibase_item;
      if (!qid) continue;

      const key = await fetchWikidataTripAdvisorId(qid);
      if (key) {
        dynamicKeyCache.set(norm, key);
        return key;
      }
    } catch {
      // continue
    }
  }

  dynamicKeyCache.set(norm, null);
  return null;
}

interface XoteloHotel {
  name: string;
  key: string;
  accommodation_type?: string;
  url?: string;
  image?: string;
  geo?: { latitude?: number; longitude?: number };
  review_summary?: { rating?: number; count?: number };
}

interface XoteloRate {
  code: string;
  name: string;
  rate: number;
  tax?: number | null;
}

function translateAccommType(type?: string): string {
  const t = (type || '').toLowerCase();
  if (t.includes('hostel')) return 'Hostel';
  if (t.includes('b&b') || t.includes('bed')) return 'Alojamento Local / B&B';
  if (t.includes('guest')) return 'Guest House';
  if (t.includes('apart')) return 'Aparthotel / Apartamento';
  if (t.includes('boutique')) return 'Hotel Boutique';
  if (t.includes('resort')) return 'Resort';
  return 'Hotel';
}

export function buildPlatformLinks(args: {
  city: string;
  checkIn: string;
  checkOut: string;
  query: TripQuery;
}): SourceLink[] {
  const { city, checkIn, checkOut, query } = args;
  const adults = Math.max(1, query.adults);
  const children = Math.max(0, query.children);
  const totalGuests = adults + children;

  const airbnbParams = new URLSearchParams({
    checkin: checkIn,
    checkout: checkOut,
    adults: String(adults),
  });
  if (children > 0) airbnbParams.set('children', String(children));

  const hostelParams = new URLSearchParams({
    q: city,
    dateFrom: checkIn,
    dateTo: checkOut,
    guests: String(totalGuests),
  });

  const vrboParams = new URLSearchParams({
    destination: city,
    startDate: checkIn,
    endDate: checkOut,
    adults: String(adults),
    sort: 'PRICE_LOW_TO_HIGH',
  });
  if (children > 0) vrboParams.set('children', String(children));

  return [
    {
      title: 'Booking.com (menor preço)',
      url: lodgingLink({ name: '', city, checkIn, checkOut, query, searchByPrice: true }),
    },
    {
      title: 'Airbnb (alojamento local)',
      url: `https://www.airbnb.pt/s/${encodeURIComponent(city)}/homes?${airbnbParams.toString()}`,
    },
    {
      title: 'Hostelworld (hostels baratos)',
      url: `https://www.hostelworld.com/pwa/s?${hostelParams.toString()}`,
    },
    {
      title: 'Vrbo (apartamentos e casas)',
      url: `https://www.vrbo.com/pt-pt/search?${vrboParams.toString()}`,
    },
    {
      title: 'Google Hotels (comparar todas)',
      url: `https://www.google.com/travel/hotels/${encodeURIComponent(city)}?hl=pt-PT&curr=EUR`,
    },
  ];
}

export interface LiveCityLodgingBundle {
  group: LodgingCityGroup;
  sources: SourceLink[];
  roomsCount: number;
  livePricesFound: boolean;
}

export async function searchLiveCityLodging(args: {
  query: TripQuery;
  city: string;
  checkIn: string;
  checkOut: string;
  nights: number;
}): Promise<LiveCityLodgingBundle> {
  const { query, checkIn, checkOut, nights } = args;
  const city = args.city.trim();
  const adults = Math.max(1, query.adults);
  const children = Math.max(0, query.children);
  const totalGuests = adults + children;
  const rooms = Math.max(1, Math.ceil(totalGuests / 2));

  const extraPlatforms = buildPlatformLinks({ city, checkIn, checkOut, query });
  const sources: SourceLink[] = [];

  const [cityGeo, serpResult, locationKey] = await Promise.all([
    geocodeCity(city),
    serpApiConfigured()
      ? fetchSerpApiHotels({ query, city, checkIn, checkOut, nights })
      : Promise.resolve({ options: [], sources: [] }),
    resolveTripAdvisorKey(city),
  ]);

  let xoteloOptions: LodgingOption[] = [];
  if (locationKey) {
    const xoteloCacheKey = `xotelo|${locationKey}|${checkIn}|${checkOut}|${adults}|${rooms}`;
    const cachedXotelo =
      xoteloMemCache.get(xoteloCacheKey) || (await getCachedJson<LodgingOption[]>(xoteloCacheKey));
    if (cachedXotelo) {
      xoteloMemCache.set(xoteloCacheKey, cachedXotelo);
      xoteloOptions = cachedXotelo;
    } else {
      try {
        const listUrl = `https://data.xotelo.com/api/list?location_key=${locationKey}&offset=0&limit=24&sort=best_value`;
        const listRes = await fetch(listUrl, { headers: UA, signal: AbortSignal.timeout(7000) });
        if (listRes.ok) {
          const listJson = (await listRes.json()) as { result?: { list?: XoteloHotel[] } };
          const candidates = (listJson.result?.list || []).slice(0, 22);

          const chunks: Array<{ ci: string; co: string; n: number }> = [];
          let cursor = checkIn;
          while (cursor < checkOut) {
            const rem = diffDays(cursor, checkOut);
            const span = Math.min(27, rem);
            const next = addDays(cursor, span);
            chunks.push({ ci: cursor, co: next, n: span });
            cursor = next;
          }

          const priced = await Promise.all(
            candidates.map(async (h): Promise<LodgingOption | null> => {
              try {
                const chunkResults = await Promise.all(
                  chunks.map(async (ch) => {
                    const rateUrl =
                      `https://data.xotelo.com/api/rates?hotel_key=${encodeURIComponent(h.key)}` +
                      `&chk_in=${ch.ci}&chk_out=${ch.co}&currency=EUR&adults=${adults}&rooms=${rooms}`;
                    const rRes = await fetch(rateUrl, { headers: UA, signal: AbortSignal.timeout(6500) });
                    if (!rRes.ok) return null;
                    const rJson = (await rRes.json()) as { result?: { rates?: XoteloRate[] } };
                    const validRates = (rJson.result?.rates || [])
                      .filter((r) => typeof r.rate === 'number' && r.rate > 0)
                      .sort((a, b) => a.rate - b.rate);
                    if (validRates.length === 0) return null;
                    return { best: validRates[0], validRates, nights: ch.n };
                  })
                );

                if (chunkResults.some((c) => c === null)) return null;
                const okChunks = chunkResults as Array<{
                  best: XoteloRate;
                  validRates: XoteloRate[];
                  nights: number;
                }>;

                const groupPriceTotal = okChunks.reduce(
                  (sum, c) => sum + Math.round(c.best.rate) * rooms * c.nights,
                  0
                );
                const groupPricePerNight = Math.round(groupPriceTotal / Math.max(1, nights));
                const roomNightRate = Math.round(groupPricePerNight / rooms);
                const best = okChunks[0].best;
                const validRates = okChunks[0].validRates;

                const rating10 =
                  typeof h.review_summary?.rating === 'number' && h.review_summary.rating > 0
                    ? Math.round(h.review_summary.rating * 2 * 10) / 10
                    : null;

                const bookingUrl = lodgingLink({ name: h.name, city, checkIn, checkOut, query });
                const comparedSummary = validRates
                  .slice(0, 4)
                  .map((r) => `${r.name}: ${Math.round(r.rate * rooms)}€/noite`)
                  .join(' · ');

                const roomBreakdown =
                  rooms > 1
                    ? `${roomNightRate}€/quarto × ${rooms} quartos = ${groupPricePerNight}€/noite (${totalGuests} hóspedes)`
                    : `${groupPricePerNight}€/noite (1 quarto · ${totalGuests} ${totalGuests === 1 ? 'hóspede' : 'hóspedes'})`;

                const longStayNote =
                  chunks.length > 1
                    ? ` Estadia longa (${nights} noites) verificada em ${chunks.length} blocos consecutivos.`
                    : '';

                const reviewsNote = h.review_summary?.count
                  ? ` (${h.review_summary.count} avaliações)`
                  : '';

                return {
                  id: `xotelo-${city}-${h.key}`,
                  city,
                  name: h.name,
                  kind: translateAccommType(h.accommodation_type),
                  stars: null,
                  area: `${city}${reviewsNote}`,
                  pricePerNight: groupPricePerNight,
                  priceTotal: groupPriceTotal,
                  checkInTime: h.accommodation_type?.toLowerCase().includes('hostel') ? '14:00' : '15:00',
                  checkOutTime: '11:00',
                  rating: rating10,
                  approximate: false,
                  availableConfirmed: true,
                  roomsCount: rooms,
                  providerName: best.name,
                  imageUrl: h.image || undefined,
                  lat: h.geo?.latitude,
                  lon: h.geo?.longitude,
                  directHotelUrl: h.url || undefined,
                  notes: `Disponível confirmado: ${roomBreakdown}.${longStayNote} Comparado: ${comparedSummary}.`,
                  bookingUrl,
                };
              } catch {
                return null;
              }
            })
          );

          xoteloOptions = priced.filter((x): x is LodgingOption => x !== null);
          if (xoteloOptions.length > 0) {
            xoteloMemCache.set(xoteloCacheKey, xoteloOptions);
            setCachedJson(xoteloCacheKey, xoteloOptions, XOTELO_TTL);
          }
        }
      } catch {
        xoteloOptions = [];
      }
    }
  }

  sources.push(...serpResult.sources);
  if (xoteloOptions.length > 0) {
    sources.push({
      title: `Booking.com — ${city} (${totalGuests} hóspedes, menor preço)`,
      url: lodgingLink({ name: '', city, checkIn, checkOut, query, searchByPrice: true }),
    });
  }

  // Funde Google Hotels + Xotelo preservando fotos, coordenadas GPS e menor preço!
  const byName = new Map<string, LodgingOption>();
  for (const opt of [...serpResult.options, ...xoteloOptions]) {
    const key = normalizeText(opt.name);
    const existing = byName.get(key);
    if (!existing) {
      byName.set(key, opt);
    } else if ((opt.priceTotal ?? Infinity) < (existing.priceTotal ?? Infinity)) {
      byName.set(key, {
        ...opt,
        imageUrl: opt.imageUrl || existing.imageUrl,
        lat: opt.lat ?? existing.lat,
        lon: opt.lon ?? existing.lon,
        directHotelUrl: opt.directHotelUrl || existing.directHotelUrl,
      });
    } else {
      byName.set(key, {
        ...existing,
        imageUrl: existing.imageUrl || opt.imageUrl,
        lat: existing.lat ?? opt.lat,
        lon: existing.lon ?? opt.lon,
        directHotelUrl: existing.directHotelUrl || opt.directHotelUrl,
      });
    }
  }

  const top6 = Array.from(byName.values())
    .sort((a, b) => (a.priceTotal ?? Infinity) - (b.priceTotal ?? Infinity))
    .slice(0, 6);

  const coords = top6.filter((h) => typeof h.lat === 'number' && typeof h.lon === 'number');
  const centerLat =
    coords.length > 0
      ? coords.reduce((s, h) => s + h.lat!, 0) / coords.length
      : cityGeo?.lat;
  const centerLon =
    coords.length > 0
      ? coords.reduce((s, h) => s + h.lon!, 0) / coords.length
      : cityGeo?.lon;

  return {
    group: {
      city,
      checkIn,
      checkOut,
      nights,
      centerLat,
      centerLon,
      options: top6,
      extraPlatforms,
    },
    sources,
    roomsCount: rooms,
    livePricesFound: top6.length > 0,
  };
}
