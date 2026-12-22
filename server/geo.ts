export interface GeoPlace {
  name: string;
  countryCode: string;
  country: string;
  admin1?: string;
  lat: number;
  lon: number;
}

const UA = { 'User-Agent': 'RotaIA-TravelPlanner/1.0 (https://localhost)' };

const geoCache = new Map<string, GeoPlace | null>();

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

export async function geocodeCity(city: string): Promise<GeoPlace | null> {
  const key = normalizeText(city);
  if (!key) return null;
  if (geoCache.has(key)) return geoCache.get(key) ?? null;

  try {
    const cleanQuery = city.replace(/[~!@#$%^&*+=<>?]/g, '').trim();
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleanQuery)}&count=5&language=pt&format=json`;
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
      geoCache.set(key, null);
      return null;
    }

    const EU_CODES = new Set([
      'PT', 'ES', 'AD', 'FR', 'IT', 'GB', 'DE', 'NL', 'BE', 'AT', 'CZ', 'HU', 'GR', 'IE',
      'CH', 'PL', 'MT', 'HR', 'NO', 'SE', 'DK', 'FI', 'IS', 'SI', 'SK', 'MC', 'LU',
    ]);

    // Ordena priorizando Portugal exacto, depois capitais/países europeus e maior população (evita aldeias homónimas como Andorra em Teruel, ES)
    const scored = [...results].sort((a, b) => {
      const score = (r: (typeof results)[number]) => {
        let s = 0;
        const cc = (r.country_code || '').toUpperCase();
        const isExact = normalizeText(r.name) === key;
        if (cc === 'PT' && isExact) s += 500;
        if (EU_CODES.has(cc) && isExact) s += 200;
        if (r.feature_code?.startsWith('PCL') || r.feature_code === 'PPLC') s += 300;
        if (cc === 'AD' && key === 'andorra') s += 600;
        s += Math.min(200, Math.log10(Math.max(10, r.population || 10)) * 30);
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
    geoCache.set(key, place);
    return place;
  } catch {
    return null;
  }
}
