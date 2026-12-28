import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { BlockedError, BrowserPool } from './browser.js';
import { TravelCache } from './cache.js';
import { scrapeGoogleFlights } from './flightsScraper.js';
import { scrapeGoogleHotels } from './hotelsScraper.js';
import { diffDaysIso } from './tfs.js';
import type {
  CabinClass,
  FlightSearchParams,
  FlightSearchResponse,
  HotelSearchParams,
  HotelSearchResponse,
  LodgingTier,
} from './types.js';

const PORT = Number(process.env.PORT) || 4010;
const API_KEY = (process.env.API_KEY || '').trim();
const MAX_CONCURRENT_PAGES = Math.max(1, Number(process.env.MAX_CONCURRENT_PAGES) || 2);
const FLIGHT_CACHE_TTL_SEC = Math.max(60, Number(process.env.FLIGHT_CACHE_TTL_SEC) || 6 * 60 * 60);
const HOTEL_CACHE_TTL_SEC = Math.max(60, Number(process.env.HOTEL_CACHE_TTL_SEC) || 12 * 60 * 60);
const CACHE_FILE = process.env.CACHE_FILE || './cache/store.json';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const IATA_RE = /^[A-Z]{3}$/;

const pool = new BrowserPool(MAX_CONCURRENT_PAGES);
const cache = new TravelCache({ maxEntries: 800, filePath: CACHE_FILE });
const startedAt = Date.now();
const stats = {
  flightRequests: 0,
  flightCacheHits: 0,
  hotelRequests: 0,
  hotelCacheHits: 0,
  blockedCount: 0,
};

function requireApiKey(req: Request, res: Response, next: NextFunction): void {
  if (!API_KEY) {
    next();
    return;
  }
  const provided =
    (req.header('x-api-key') || '').trim() ||
    (req.header('authorization') || '').replace(/^Bearer\s+/i, '').trim() ||
    (typeof req.query.api_key === 'string' ? req.query.api_key.trim() : '');
  if (provided !== API_KEY) {
    res.status(401).json({ ok: false, error: 'Unauthorized: invalid or missing X-API-Key.' });
    return;
  }
  next();
}

function parseIntClamped(raw: unknown, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function parseFlightParams(src: Record<string, unknown>): FlightSearchParams | { error: string } {
  const origin = String(src.origin || src.from || '').trim().toUpperCase();
  const destination = String(src.destination || src.to || '').trim().toUpperCase();
  const departureDate = String(src.departureDate || src.dep || '').trim();
  const returnDateRaw = String(src.returnDate || src.ret || '').trim();
  const returnDate = returnDateRaw || undefined;

  if (!IATA_RE.test(origin)) return { error: 'Invalid origin: expected 3-letter IATA airport code (e.g. LIS).' };
  if (!IATA_RE.test(destination)) return { error: 'Invalid destination: expected 3-letter IATA airport code (e.g. MAD).' };
  if (origin === destination) return { error: 'Origin and destination must differ.' };
  if (!ISO_DATE_RE.test(departureDate)) return { error: 'Invalid departureDate: expected YYYY-MM-DD.' };
  if (returnDate && !ISO_DATE_RE.test(returnDate)) return { error: 'Invalid returnDate: expected YYYY-MM-DD.' };
  if (returnDate && diffDaysIso(departureDate, returnDate) < 0) {
    return { error: 'returnDate must be on or after departureDate.' };
  }

  const rawCabin = String(src.cabin || 'economy').toLowerCase();
  const cabin: CabinClass =
    rawCabin === 'premium' || rawCabin === 'business' || rawCabin === 'first' ? rawCabin : 'economy';

  return {
    origin,
    destination,
    departureDate,
    returnDate,
    adults: parseIntClamped(src.adults, 1, 1, 9),
    children: parseIntClamped(src.children, 0, 0, 8),
    infantsInSeat: parseIntClamped(src.infantsInSeat, 0, 0, 4),
    infantsOnLap: parseIntClamped(src.infantsOnLap, 0, 0, 4),
    cabin,
    currency: String(src.currency || 'EUR').trim().toUpperCase().slice(0, 3) || 'EUR',
    lang: String(src.lang || 'pt').trim().toLowerCase().slice(0, 2) || 'pt',
    maxResults: parseIntClamped(src.maxResults, 10, 1, 25),
  };
}

function parseHotelParams(src: Record<string, unknown>): HotelSearchParams | { error: string } {
  const city = String(src.city || src.location || '').trim();
  const country = String(src.country || '').trim() || undefined;
  const checkIn = String(src.checkIn || src.checkin || '').trim();
  const checkOut = String(src.checkOut || src.checkout || '').trim();

  if (city.length < 2) return { error: 'Invalid city name.' };
  if (!ISO_DATE_RE.test(checkIn)) return { error: 'Invalid checkIn: expected YYYY-MM-DD.' };
  if (!ISO_DATE_RE.test(checkOut)) return { error: 'Invalid checkOut: expected YYYY-MM-DD.' };
  if (diffDaysIso(checkIn, checkOut) < 1) return { error: 'checkOut must be at least 1 night after checkIn.' };

  const rawTier = String(src.tier || 'budget').toLowerCase();
  const tier: LodgingTier = rawTier === 'midrange' || rawTier === 'luxury' ? rawTier : 'budget';

  let childrenAges: number[] = [];
  if (Array.isArray(src.childrenAges)) {
    childrenAges = src.childrenAges
      .map((a) => Number(a))
      .filter((a) => Number.isFinite(a) && a >= 2 && a <= 17)
      .map((a) => Math.round(a));
  } else if (typeof src.childrenAges === 'string' && src.childrenAges.trim()) {
    childrenAges = src.childrenAges
      .split(',')
      .map((a) => Number(a.trim()))
      .filter((a) => Number.isFinite(a) && a >= 2 && a <= 17)
      .map((a) => Math.round(a));
  }

  return {
    city,
    country,
    checkIn,
    checkOut,
    adults: parseIntClamped(src.adults, 2, 1, 16),
    childrenAges,
    tier,
    currency: String(src.currency || 'EUR').trim().toUpperCase().slice(0, 3) || 'EUR',
    lang: String(src.lang || 'pt').trim().toLowerCase().slice(0, 2) || 'pt',
    maxResults: parseIntClamped(src.maxResults, 10, 1, 20),
  };
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'fairtryp-travel-api',
    browserReady: pool.isReady(),
    authRequired: Boolean(API_KEY),
    maxConcurrentPages: MAX_CONCURRENT_PAGES,
    cacheEntries: cache.size(),
    uptimeSec: Math.round((Date.now() - startedAt) / 1000),
    stats,
  });
});

async function handleFlights(req: Request, res: Response): Promise<void> {
  const src = req.method === 'POST' ? (req.body as Record<string, unknown>) || {} : (req.query as Record<string, unknown>);
  const parsed = parseFlightParams(src);
  if ('error' in parsed) {
    res.status(400).json({ ok: false, error: parsed.error });
    return;
  }

  stats.flightRequests++;
  const cacheKey = `fl:v1|${parsed.origin}|${parsed.destination}|${parsed.departureDate}|${parsed.returnDate || 'ow'}|${parsed.adults}|${parsed.children}|${parsed.infantsInSeat}|${parsed.infantsOnLap}|${parsed.cabin}|${parsed.currency}`;
  const hit = cache.get<FlightSearchResponse>(cacheKey);
  if (hit) {
    stats.flightCacheHits++;
    res.json({ ...hit, cached: true });
    return;
  }

  try {
    const response = await cache.coalesce<FlightSearchResponse>(cacheKey, async () => {
      const { flights, googleFlightsUrl } = await scrapeGoogleFlights(pool, parsed);
      const payload: FlightSearchResponse = {
        ok: true,
        cached: false,
        source: 'google_flights_live',
        query: parsed,
        googleFlightsUrl,
        fetchedAt: new Date().toISOString(),
        flights,
      };
      if (flights.length > 0) {
        cache.set(cacheKey, payload, FLIGHT_CACHE_TTL_SEC);
      }
      return payload;
    });
    res.json(response);
  } catch (err) {
    if (err instanceof BlockedError) {
      stats.blockedCount++;
      res.status(429).json({ ok: false, code: err.code, error: err.message });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Unexpected error fetching flights.';
    res.status(500).json({ ok: false, error: msg });
  }
}

async function handleHotels(req: Request, res: Response): Promise<void> {
  const src = req.method === 'POST' ? (req.body as Record<string, unknown>) || {} : (req.query as Record<string, unknown>);
  const parsed = parseHotelParams(src);
  if ('error' in parsed) {
    res.status(400).json({ ok: false, error: parsed.error });
    return;
  }

  stats.hotelRequests++;
  const cacheKey = `ht:v1|${parsed.city.toLowerCase()}|${(parsed.country || '').toLowerCase()}|${parsed.checkIn}|${parsed.checkOut}|${parsed.adults}|${parsed.childrenAges.join(',')}|${parsed.tier}|${parsed.currency}`;
  const hit = cache.get<HotelSearchResponse>(cacheKey);
  if (hit) {
    stats.hotelCacheHits++;
    res.json({ ...hit, cached: true });
    return;
  }

  try {
    const response = await cache.coalesce<HotelSearchResponse>(cacheKey, async () => {
      const { hotels, nights, googleHotelsUrl } = await scrapeGoogleHotels(pool, parsed);
      const payload: HotelSearchResponse = {
        ok: true,
        cached: false,
        source: 'google_hotels_live',
        query: parsed,
        nights,
        googleHotelsUrl,
        fetchedAt: new Date().toISOString(),
        hotels,
      };
      if (hotels.length > 0) {
        cache.set(cacheKey, payload, HOTEL_CACHE_TTL_SEC);
      }
      return payload;
    });
    res.json(response);
  } catch (err) {
    if (err instanceof BlockedError) {
      stats.blockedCount++;
      res.status(429).json({ ok: false, code: err.code, error: err.message });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Unexpected error fetching hotels.';
    res.status(500).json({ ok: false, error: msg });
  }
}

app.get('/v1/flights', requireApiKey, (req, res) => void handleFlights(req, res));
app.post('/v1/flights', requireApiKey, (req, res) => void handleFlights(req, res));
app.get('/v1/hotels', requireApiKey, (req, res) => void handleHotels(req, res));
app.post('/v1/hotels', requireApiKey, (req, res) => void handleHotels(req, res));

async function bootstrap(): Promise<void> {
  await cache.loadFromDisk();
  const server = app.listen(PORT, () => {
    console.log(
      `[fairtryp-travel-api] listening on http://0.0.0.0:${PORT} (auth=${API_KEY ? 'enabled' : 'open'}, concurrency=${MAX_CONCURRENT_PAGES}, cached=${cache.size()})`
    );
  });

  const shutdown = async () => {
    console.log('[fairtryp-travel-api] shutting down...');
    server.close();
    await cache.flushToDisk();
    await pool.close();
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());
}

void bootstrap();
