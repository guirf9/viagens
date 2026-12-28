import type { BrowserPool } from './browser.js';
import { assertNotBlocked, BlockedError, handleStandardCookieBannerIfPresent } from './browser.js';
import { addDaysIso, buildGoogleFlightsTfsUrl, parseMoneyString, to24hTime } from './tfs.js';
import type { FlightOffer, FlightSearchParams } from './types.js';

interface RawDomFlight {
  ariaLabel: string;
  text: string;
  airline: string;
  departRaw: string;
  arriveRaw: string;
  durationRaw: string;
  stopsRaw: string;
  airportsRaw: string;
  priceRaw: string;
  dayShift: number;
}

function parseDurationMinutes(raw: string): number | null {
  const s = raw.replace(/\u202f|\u00a0/g, ' ').trim();
  const hm = s.match(/(?:(\d+)\s*(?:hr|h))\s*(?:(\d+)\s*(?:min|m))?/i);
  if (hm) {
    const h = Number(hm[1] || 0);
    const m = Number(hm[2] || 0);
    return h * 60 + m;
  }
  const mOnly = s.match(/(\d+)\s*(?:min|m)\b/i);
  if (mOnly) return Number(mOnly[1]);
  return null;
}

function formatDurationLabel(mins: number | null, fallback = '—'): string {
  if (!mins || mins <= 0) return fallback || '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h${m > 0 ? ` ${String(m).padStart(2, '0')}m` : ''}` : `${m}m`;
}

function pad2(n: number | null | undefined): string {
  return String(Math.max(0, Number(n) || 0)).padStart(2, '0');
}

function formatDateTuple(tuple: unknown, fallback: string): string {
  if (Array.isArray(tuple) && tuple.length >= 3) {
    const y = Number(tuple[0]);
    const m = Number(tuple[1]);
    const d = Number(tuple[2]);
    if (y >= 2020 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }
  return fallback;
}

function formatTimeTuple(tuple: unknown): string | null {
  if (!Array.isArray(tuple)) return null;
  const h = tuple[0] == null ? 0 : Number(tuple[0]);
  const m = tuple[1] == null ? 0 : Number(tuple[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return `${pad2(h)}:${pad2(m)}`;
}

/**
 * Parser estruturado do script `AF_initDataCallback({key: 'ds:1', ...})` do Google Flights.
 * Ultra-rápido (~0.7s via HTTP direto, sem precisar sequer de abrir Chromium!) e extrai todos os voos, escalas,
 * companhias aéreas, aeroportos e preços exatos.
 */
function parseDs1FlightsHtml(html: string, params: FlightSearchParams, googleUrl: string): FlightOffer[] {
  const m = html.match(/AF_initDataCallback\(\{key:\s*'ds:1'[\s\S]*?data:([\s\S]*?),\s*sideChannel:/);
  if (!m?.[1]) return [];
  const rawData = m[1].trim();
  if (!rawData.startsWith('[') || rawData.includes('errorHasStatus: true')) return [];

  let payload: unknown[];
  try {
    payload = JSON.parse(rawData) as unknown[];
  } catch {
    return [];
  }

  // Mapeia códigos IATA de companhias aéreas (ex.: "TP" -> "TAP Air Portugal", "FR" -> "Ryanair")
  const airlineNameByCode = new Map<string, string>();
  const metaAirlines = (payload[7] as unknown[] | undefined)?.[1] as unknown[] | undefined;
  const rawAirlineTable = Array.isArray(metaAirlines?.[1]) ? (metaAirlines![1] as unknown[]) : [];
  for (const row of rawAirlineTable) {
    if (Array.isArray(row) && typeof row[0] === 'string' && typeof row[1] === 'string') {
      airlineNameByCode.set(row[0].toUpperCase(), row[1].trim());
    }
  }

  // Google separa "Best flights" (payload[2][0]) e "Other flights" (payload[3][0])
  const entries: unknown[] = [];
  for (const idx of [2, 3]) {
    const section = payload[idx];
    if (Array.isArray(section) && Array.isArray(section[0])) {
      entries.push(...section[0]);
    }
  }

  const offers: FlightOffer[] = [];
  const seen = new Set<string>();

  for (const entry of entries) {
    if (!Array.isArray(entry)) continue;
    const flight = entry[0];
    const fareGroup = entry[1];
    if (!Array.isArray(flight) || !Array.isArray(fareGroup)) continue;

    const fare = Array.isArray(fareGroup[0]) ? fareGroup[0] : [];
    const price = typeof fare[1] === 'number' && fare[1] > 0 ? fare[1] : null;
    if (!price) continue;

    const legs = Array.isArray(flight[2]) ? (flight[2] as unknown[]) : [];
    if (legs.length === 0) continue;

    const firstLeg = legs[0] as unknown[];
    const lastLeg = legs[legs.length - 1] as unknown[];
    if (!Array.isArray(firstLeg) || !Array.isArray(lastLeg)) continue;

    const originAirport = typeof firstLeg[3] === 'string' ? firstLeg[3] : params.origin.toUpperCase();
    const destinationAirport = typeof lastLeg[6] === 'string' ? lastLeg[6] : params.destination.toUpperCase();
    const departureDate = formatDateTuple(firstLeg[20], params.departureDate);
    const arrivalDate = formatDateTuple(lastLeg[21], departureDate);
    const departureTime = formatTimeTuple(firstLeg[8]);
    const arrivalTime = formatTimeTuple(lastLeg[10]);
    if (!departureTime || !arrivalTime) continue;

    // Companhia(s) aérea(s)
    const rawAirCodes = Array.isArray(flight[1]) ? (flight[1] as unknown[]) : [];
    const airlineNames = Array.from(
      new Set(
        rawAirCodes
          .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
          .map((c) => airlineNameByCode.get(c.toUpperCase()) || c.trim())
      )
    );
    const legAirName = typeof firstLeg[22] === 'string' ? firstLeg[22].trim() : '';
    const airline = airlineNames.join(' + ') || legAirName || 'Airline';

    // Duração total (soma das etapas + escalas se houver)
    const totalDurRaw = typeof flight[9] === 'number' && flight[9] > 0 ? flight[9] : null;
    const sumLegMin = legs.reduce<number>(
      (acc, l) => acc + (Array.isArray(l) && typeof l[11] === 'number' ? l[11] : 0),
      0
    );
    const durationMinutes = totalDurRaw || (sumLegMin > 0 ? sumLegMin : null);
    const durationLabel = formatDurationLabel(durationMinutes);

    const stops = Math.max(0, legs.length - 1);
    const stopsLabel = stops === 0 ? 'Direct' : stops === 1 ? '1 stop' : `${stops} stops`;

    let layoverSummary: string | undefined;
    if (stops >= 1) {
      const hubs = legs
        .slice(0, -1)
        .map((l) => (Array.isArray(l) && typeof l[6] === 'string' ? l[6] : ''))
        .filter(Boolean);
      if (hubs.length > 0) {
        layoverSummary = `Layover in ${hubs.join(', ')}`;
      }
    }

    const dedupeKey = `${airline.toLowerCase()}|${originAirport}|${destinationAirport}|${departureDate}|${departureTime}|${arrivalTime}|${stops}|${price}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    offers.push({
      airline,
      originAirport,
      destinationAirport,
      departureDate,
      departureTime,
      arrivalDate,
      arrivalTime,
      durationMinutes,
      durationLabel,
      stops,
      stopsLabel,
      layoverSummary,
      priceTotal: Math.round(price * 100) / 100,
      currency: params.currency.toUpperCase(),
      isRoundTrip: Boolean(params.returnDate),
      googleFlightsUrl: googleUrl,
    });
  }

  return offers;
}

function parseRawFlightCard(raw: RawDomFlight, params: FlightSearchParams, googleUrl: string): FlightOffer | null {
  const combined = `${raw.ariaLabel}\n${raw.text}`.replace(/\u202f|\u00a0/g, ' ');

  let price = parseMoneyString(raw.priceRaw);
  if (!price) {
    const mPrice =
      raw.ariaLabel.match(/From\s+([\d.,]+)\s*(?:euros?|EUR|USD|\$|£|GBP)/i) ||
      combined.match(/(?:€|EUR)\s*([\d.,]+)|([\d.,]+)\s*(?:€|EUR)/i);
    if (mPrice) price = parseMoneyString(mPrice[1] || mPrice[2]);
  }
  if (!price || price <= 0) return null;

  let depTime = raw.departRaw ? to24hTime(raw.departRaw) : null;
  let arrTime = raw.arriveRaw ? to24hTime(raw.arriveRaw) : null;
  if (!depTime || !arrTime) {
    const timeMatches = Array.from(combined.matchAll(/\b(\d{1,2}:\d{2}\s*(?:AM|PM)?)\b/gi))
      .map((m) => to24hTime(m[1]))
      .filter((x): x is string => Boolean(x));
    if (!depTime && timeMatches[0]) depTime = timeMatches[0];
    if (!arrTime && timeMatches[1]) arrTime = timeMatches[1];
  }
  if (!depTime || !arrTime) return null;

  let airline = raw.airline.replace(/\s+/g, ' ').trim();
  if (!airline) {
    const mAir = raw.ariaLabel.match(/flight with ([^.]+?)\./i);
    if (mAir) airline = mAir[1].trim();
  }
  airline = (airline || 'Airline')
    .replace(/Separate tickets booked together/gi, '')
    .replace(/Operated by .*/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  const iataMatches = Array.from(
    (raw.airportsRaw || raw.text).matchAll(/\b([A-Z]{3})\b/g),
    (m) => m[1]
  ).filter((c) => !['EUR', 'USD', 'GBP', 'CHF', 'BRL', 'CO2', 'AVG', 'MIN'].includes(c));
  const originAirport = iataMatches[0] || params.origin.toUpperCase();
  const destinationAirport = iataMatches[1] || params.destination.toUpperCase();

  const durRaw =
    raw.durationRaw ||
    raw.ariaLabel.match(/Total duration\s+([^.]+)/i)?.[1] ||
    raw.text.match(/\b\d+\s*hr(?:\s*\d+\s*min)?\b/i)?.[0] ||
    '';
  const durationMinutes = parseDurationMinutes(durRaw);
  const durationLabel = formatDurationLabel(durationMinutes, durRaw.trim());

  let stops = 0;
  const stopsSource = `${raw.stopsRaw} ${raw.ariaLabel}`;
  if (/\bnonstop\b|\bdirect\b|\bdireto\b/i.test(stopsSource)) {
    stops = 0;
  } else {
    const mStops = stopsSource.match(/\b(\d+)\s*stops?\b/i);
    if (mStops) stops = Number(mStops[1]);
  }
  const stopsLabel = stops === 0 ? 'Direct' : stops === 1 ? '1 stop' : `${stops} stops`;
  const layoverMatch = raw.ariaLabel.match(/Layover[^.]+\./i);
  const layoverSummary = layoverMatch ? layoverMatch[0].trim() : undefined;

  let dayShift = raw.dayShift;
  if (!dayShift) {
    const mPlus = raw.text.match(/\+(\d)\b/);
    if (mPlus) dayShift = Number(mPlus[1]);
    else if (arrTime < depTime) dayShift = 1;
  }
  const arrivalDate = dayShift > 0 ? addDaysIso(params.departureDate, dayShift) : params.departureDate;

  return {
    airline,
    originAirport,
    destinationAirport,
    departureDate: params.departureDate,
    departureTime: depTime,
    arrivalDate,
    arrivalTime: arrTime,
    durationMinutes,
    durationLabel,
    stops,
    stopsLabel,
    layoverSummary,
    priceTotal: Math.round(price * 100) / 100,
    currency: params.currency.toUpperCase(),
    isRoundTrip: Boolean(params.returnDate),
    googleFlightsUrl: googleUrl,
  };
}

export async function scrapeGoogleFlights(
  pool: BrowserPool,
  params: FlightSearchParams
): Promise<{ flights: FlightOffer[]; googleFlightsUrl: string }> {
  const googleFlightsUrl = buildGoogleFlightsTfsUrl(params);
  const limit = Math.max(1, Math.min(25, params.maxResults || 10));

  // Via 1 (Ultra-rápida ~0.8s): fetch HTTP direto ao HTML SSR com payload estruturado `ds:1`
  try {
    const res = await fetch(googleFlightsUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
        Cookie: 'CONSENT=PENDING+987; SOCS=CAESHAgBEhJnd3NfMjAyNDA4MTUtMF9SQzIaAmVuIAEaBgiA_LyaBg',
      },
      signal: AbortSignal.timeout(12000),
    });

    if (res.status === 429 || /\/(?:sorry|sgsync)\b/i.test(res.url)) {
      throw new BlockedError('Google returned a rate-limit or verification page (/sorry or /sgsync).');
    }

    if (res.ok) {
      const html = await res.text();
      if (
        /unusual traffic from your computer network|\/sorry\/index/i.test(html.slice(0, 4000)) ||
        /<title>\s*Verifying/i.test(html.slice(0, 2000))
      ) {
        throw new BlockedError('Google requested human verification (CAPTCHA / rate-limit).');
      }
      const fastOffers = parseDs1FlightsHtml(html, params, googleFlightsUrl);
      if (fastOffers.length > 0) {
        fastOffers.sort((a, b) => a.priceTotal - b.priceTotal);
        return { flights: fastOffers.slice(0, limit), googleFlightsUrl };
      }
      console.warn(
        `[flightsScraper] HTTP ds:1 empty (${params.origin}->${params.destination} ${params.departureDate}): status=${res.status}, url=${res.url.slice(0, 90)}, len=${html.length}`
      );
    }
  } catch (err) {
    if (err instanceof BlockedError) throw err;
    // Continua para o fallback Playwright abaixo se o fetch HTTP não trouxer ds:1
  }

  // Via 2 (Fallback Playwright): renderiza a página e extrai `ds:1` + cartões DOM `li.pIav2d`
  const { html, rawCards, pageMeta } = await pool.withPage({ locale: 'en-US', blockImages: true }, async (page) => {
    await page.goto(googleFlightsUrl, { waitUntil: 'domcontentloaded', timeout: 22000 });
    await handleStandardCookieBannerIfPresent(page);
    await assertNotBlocked(page);

    await page
      .waitForSelector('li.pIav2d, ul.Rk10dc > li', { timeout: 14000 })
      .catch(() => {});

    await assertNotBlocked(page);
    await page.waitForTimeout(800);

    const pageHtml = await page.content();
    const pageTitle = await page.title().catch(() => '');
    const finalUrl = page.url();
    const cards = await page.evaluate((): RawDomFlight[] => {
      const items = Array.from(document.querySelectorAll('li.pIav2d, ul.Rk10dc > li'));
      const out: RawDomFlight[] = [];

      for (const li of items) {
        const text = (li as HTMLElement).innerText || '';
        if (!text.trim() || text.length < 15) continue;

        const ariaNode = li.querySelector('[aria-label*="flight"], [aria-label*="Leaves"], [aria-label*="euros"], [aria-label*="EUR"]');
        const ariaLabel = ariaNode?.getAttribute('aria-label') || li.getAttribute('aria-label') || '';

        const airlineEl = li.querySelector('.sSHqwe.tPgKwe.ogfYpf span, .Ir0Voe .sSHqwe, .h1fkLb span');
        const airline = (airlineEl as HTMLElement | null)?.innerText?.trim() || '';

        const timeEls = Array.from(li.querySelectorAll('span[aria-label*="Departure time"], span[aria-label*="Arrival time"], .wtdjmc, .XWcVob'))
          .map((e) => (e as HTMLElement).innerText?.trim() || '')
          .filter((t) => /\d{1,2}:\d{2}/.test(t));

        const durEl = li.querySelector('.gvkrdb, [aria-label*="Total duration"]');
        const durationRaw = (durEl as HTMLElement | null)?.innerText?.trim() || '';

        const stopsEl = li.querySelector('.EfT7Ae span, .ogfYpf .JWEOgd');
        const stopsRaw = (stopsEl as HTMLElement | null)?.innerText?.trim() || '';

        const airportEl = li.querySelector('.Ak5kof, .G2WY5c, .c8rWCd');
        const airportsRaw = (airportEl as HTMLElement | null)?.innerText?.trim() || '';

        const priceEl = li.querySelector('.YMlIz.FpEdX span, .U3gSDe .YMlIz, [aria-label*="euros"], [aria-label*="EUR"]');
        const priceRaw = (priceEl as HTMLElement | null)?.innerText?.trim() || '';

        const supEl = li.querySelector('.bOzv6, sup');
        const supTxt = (supEl as HTMLElement | null)?.innerText?.trim() || '';
        const dayShiftMatch = supTxt.match(/\+(\d)/);
        const dayShift = dayShiftMatch ? Number(dayShiftMatch[1]) : 0;

        out.push({
          ariaLabel,
          text,
          airline,
          departRaw: timeEls[0] || '',
          arriveRaw: timeEls[1] || '',
          durationRaw,
          stopsRaw,
          airportsRaw,
          priceRaw,
          dayShift,
        });
      }
      return out;
    });

    return { html: pageHtml, rawCards: cards, pageMeta: { title: pageTitle, url: finalUrl } };
  });

  const ds1Offers = parseDs1FlightsHtml(html, params, googleFlightsUrl);
  if (ds1Offers.length > 0) {
    ds1Offers.sort((a, b) => a.priceTotal - b.priceTotal);
    return { flights: ds1Offers.slice(0, limit), googleFlightsUrl };
  }

  const seen = new Set<string>();
  const flights: FlightOffer[] = [];
  for (const raw of rawCards) {
    const offer = parseRawFlightCard(raw, params, googleFlightsUrl);
    if (!offer) continue;
    const dedupeKey = `${offer.airline.toLowerCase()}|${offer.originAirport}|${offer.destinationAirport}|${offer.departureTime}|${offer.arrivalTime}|${offer.stops}|${offer.priceTotal}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    flights.push(offer);
  }

  if (flights.length === 0) {
    console.warn(
      `[flightsScraper] Playwright empty (${params.origin}->${params.destination} ${params.departureDate}): title="${pageMeta.title}", url="${pageMeta.url.slice(0, 90)}", rawCards=${rawCards.length}`
    );
  }

  flights.sort((a, b) => a.priceTotal - b.priceTotal);
  return { flights: flights.slice(0, limit), googleFlightsUrl };
}
