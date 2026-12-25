import type { AppLanguage } from '../src/types/trip.js';

export interface GeoPlace {
  name: string;
  countryCode: string;
  country: string;
  admin1?: string;
  lat: number;
  lon: number;
}

const UA = { 'User-Agent': 'FairTryp/1.0 (https://fairtryp.com)' };

const LISBON_BY_LANG: Record<AppLanguage, string> = {
  pt: 'Lisboa',
  en: 'Lisbon',
  es: 'Lisboa',
  fr: 'Lisbonne',
  de: 'Lissabon',
};

const PT_BASE_CITIES: Record<string, GeoPlace> = {
  lisboa: { name: 'Lisboa', countryCode: 'PT', country: 'Portugal', lat: 38.7167, lon: -9.1333 },
  lisbon: { name: 'Lisboa', countryCode: 'PT', country: 'Portugal', lat: 38.7167, lon: -9.1333 },
  lisbonne: { name: 'Lisboa', countryCode: 'PT', country: 'Portugal', lat: 38.7167, lon: -9.1333 },
  lissabon: { name: 'Lisboa', countryCode: 'PT', country: 'Portugal', lat: 38.7167, lon: -9.1333 },
  porto: { name: 'Porto', countryCode: 'PT', country: 'Portugal', lat: 41.1496, lon: -8.611 },
  faro: { name: 'Faro', countryCode: 'PT', country: 'Portugal', lat: 37.0194, lon: -7.9322 },
  funchal: { name: 'Funchal', countryCode: 'PT', country: 'Portugal', lat: 32.6669, lon: -16.9241 },
  'ponta delgada': { name: 'Ponta Delgada', countryCode: 'PT', country: 'Portugal', lat: 37.7333, lon: -25.6667 },
  leiria: { name: 'Leiria', countryCode: 'PT', country: 'Portugal', lat: 39.7436, lon: -8.807 },
  coimbra: { name: 'Coimbra', countryCode: 'PT', country: 'Portugal', lat: 40.2056, lon: -8.4196 },
  braga: { name: 'Braga', countryCode: 'PT', country: 'Portugal', lat: 41.5503, lon: -8.42 },
};

const geoCache = new Map<string, GeoPlace | null>();

/** Exónimos PT-PT que por vezes falham na geocodificação se não forem normalizados para o nome internacional */
const GEO_ALIASES: Record<string, string> = {
  marraquexe: 'Marrakech',
  marraqueche: 'Marrakech',
  'nova iorque': 'New York',
  banguecoque: 'Bangkok',
  'cidade do cabo': 'Cape Town',
  'cidade do mexico': 'Mexico City',
  pequim: 'Beijing',
  xangai: 'Shanghai',
  singapura: 'Singapore',
  seul: 'Seoul',
  toquio: 'Tokyo',
  quioto: 'Kyoto',
  moscovo: 'Moscow',
  istambul: 'Istanbul',
  atenas: 'Athens',
  florenca: 'Florence',
  veneza: 'Venice',
  napoles: 'Naples',
  milao: 'Milan',
  genebra: 'Geneva',
  zurique: 'Zurich',
  bruxelas: 'Brussels',
  amesterdao: 'Amsterdam',
  munique: 'Munich',
  bordeus: 'Bordeaux',
  sevilha: 'Seville',
  estocolmo: 'Stockholm',
  copenhaga: 'Copenhagen',
  helsinquia: 'Helsinki',
  varsovia: 'Warsaw',
  cracovia: 'Krakow',
  'sao francisco': 'San Francisco',
  'cabo verde': 'Praia, Cape Verde',
  sal: 'Santa Maria, Cape Verde',
};

export function normalizeText(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function geocodeCity(city: string, lang: AppLanguage = 'pt'): Promise<GeoPlace | null> {
  const key = normalizeText(city);
  if (!key) return null;
  const basePt = PT_BASE_CITIES[key];
  if (basePt) {
    return basePt.name === 'Lisboa'
      ? { ...basePt, name: LISBON_BY_LANG[lang] || 'Lisboa' }
      : basePt;
  }
  const cacheKey = `${lang}|${key}`;
  if (geoCache.has(cacheKey)) return geoCache.get(cacheKey) ?? null;

  const cleanQuery = GEO_ALIASES[key] || city.replace(/[~!@#$%^&*+=<>?]/g, '').trim();

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleanQuery)}&count=8&language=${lang}&format=json`;
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      results?: Array<{
        name: string;
        country_code?: string;
        country?: string;
        admin1?: string;
        feature_code?: string;
        latitude: number;
        longitude: number;
        population?: number;
      }>;
    };
    const results = json.results || [];
    if (results.length === 0) {
      geoCache.set(cacheKey, null);
      return null;
    }

    const EU_CODES = new Set([
      'PT', 'ES', 'AD', 'FR', 'IT', 'GB', 'DE', 'NL', 'BE', 'AT', 'CZ', 'HU', 'GR', 'IE',
      'CH', 'PL', 'MT', 'HR', 'NO', 'SE', 'DK', 'FI', 'IS', 'SI', 'SK', 'MC', 'LU',
    ]);

    const maxPop = Math.max(...results.map((r) => r.population || 0));

    // Prioriza megacidades/capitais pela população real (evita que uma aldeia PT como "São Paulo" vença São Paulo no Brasil!)
    const scored = [...results].sort((a, b) => {
      const score = (r: (typeof results)[number]) => {
        let s = 0;
        const cc = (r.country_code || '').toUpperCase();
        const pop = r.population || 0;
        const isExact = normalizeText(r.name) === key || normalizeText(r.name) === normalizeText(cleanQuery);
        if (isExact) s += 160;
        if (r.feature_code?.startsWith('PCL') || r.feature_code === 'PPLC') s += 260;
        if (r.feature_code === 'PPLA') s += 120;
        if (cc === 'AD' && key === 'andorra') s += 600;
        // Só dá bónus de Portugal se não houver uma cidade muito maior (>100k e >5x maior) noutro país
        if (cc === 'PT' && isExact && !(maxPop >= 100000 && maxPop > pop * 5)) {
          s += 320;
        } else if (EU_CODES.has(cc) && isExact && !(maxPop >= 500000 && maxPop > pop * 5)) {
          s += 90;
        }
        s += Math.log10(Math.max(10, pop)) * 65;
        return s;
      };
      return score(b) - score(a);
    });
    const pick = scored[0];

    const place: GeoPlace = {
      name: pick.name,
      countryCode: (pick.country_code || '').toUpperCase(),
      country: pick.country || '',
      admin1: pick.admin1,
      lat: pick.latitude,
      lon: pick.longitude,
    };
    geoCache.set(cacheKey, place);
    return place;
  } catch {
    return null;
  }
}
