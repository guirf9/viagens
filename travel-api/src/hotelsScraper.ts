import type { BrowserPool } from './browser.js';
import { assertNotBlocked, handleStandardCookieBannerIfPresent } from './browser.js';
import { diffDaysIso, parseMoneyString } from './tfs.js';
import type { HotelOffer, HotelSearchParams, LodgingTier } from './types.js';

interface RawDomHotel {
  name: string;
  priceText: string;
  ratingText: string;
  reviewsText: string;
  starsText: string;
  typeText: string;
  imageUrl: string;
  href: string;
  fullText: string;
}

interface EmbeddedHotelMeta {
  name: string;
  lat?: number;
  lon?: number;
  imageUrl?: string;
  stars?: number;
  rating?: number;
  reviews?: number;
}

function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function buildGoogleHotelsSearchUrl(params: HotelSearchParams): string {
  const loc = params.country ? `${params.city}, ${params.country}` : params.city;
  const q = `Hotels in ${loc} ${params.checkIn} to ${params.checkOut}`;
  const sp = new URLSearchParams({
    q,
    hl: 'en',
    gl: 'us',
    curr: (params.currency || 'EUR').toUpperCase(),
  });
  return `https://www.google.com/travel/search?${sp.toString()}`;
}

function classifyKind(name: string, typeText: string): HotelOffer['kind'] {
  const src = `${name} ${typeText}`.toLowerCase();
  if (/hostel|albergue|ostello|auberge de jeunesse|backpack|dorm\b/.test(src)) return 'hostel';
  if (/resort\b/.test(src)) return 'resort';
  if (/apartment|apartamento|aparthotel|vacation rental|holiday home|suite\b/.test(src)) return 'apartment';
  if (/b&b|bed & breakfast|guest ?house|affittacamere|pousada|pens[aã]o/.test(src)) return 'bnb';
  return 'hotel';
}

const LUXURY_RE =
  /ritz|four seasons|mandarin|peninsula|sofitel|intercontinental|marriott|hilton|hyatt|fairmont|waldorf|st\.?\s*regis|shangri|palace\b|grand hotel|luxury|corinthia|belmond|westin|radisson collection|nh collection|meli[aá]|sheraton|kempinski|rosewood|six senses|conrad|park hyatt|pullman|5-star/i;

function selectByTier(hotels: HotelOffer[], tier: LodgingTier, maxResults: number): HotelOffer[] {
  const sortedAsc = [...hotels].sort((a, b) => a.priceTotal - b.priceTotal);
  if (tier === 'budget' || sortedAsc.length <= maxResults) {
    return sortedAsc.slice(0, maxResults);
  }

  const nonHostels = sortedAsc.filter((h) => h.kind !== 'hostel');
  const pool = nonHostels.length >= maxResults ? nonHostels : sortedAsc;
  const prices = pool.map((h) => h.pricePerNight).sort((a, b) => a - b);
  const pAt = (r: number) => prices[Math.min(prices.length - 1, Math.floor((prices.length - 1) * r))] || 0;

  if (tier === 'midrange') {
    const low = Math.max(55, pAt(0.2));
    const high = Math.max(220, pAt(0.8));
    return pool
      .map((h) => {
        let s = 0;
        if (h.stars === 3 || h.stars === 4) s += 90;
        else if (h.stars === 5) s -= 25;
        if (LUXURY_RE.test(h.name)) s -= 30;
        if (h.pricePerNight >= low && h.pricePerNight <= high) s += 70;
        if ((h.rating ?? 0) >= 8.0) s += 35;
        return { h, s };
      })
      .sort((a, b) => b.s - a.s || a.h.priceTotal - b.h.priceTotal)
      .slice(0, maxResults)
      .map((x) => x.h)
      .sort((a, b) => a.priceTotal - b.priceTotal);
  }

  // luxury
  const highFloor = Math.max(140, pAt(0.55));
  return pool
    .map((h) => {
      let s = 0;
      if (h.stars === 5) s += 150;
      else if (h.stars === 4) s += 90;
      if (LUXURY_RE.test(h.name)) s += 110;
      if (h.pricePerNight >= highFloor) s += 80;
      if ((h.rating ?? 0) >= 8.6) s += 65;
      return { h, s };
    })
    .sort((a, b) => b.s - a.s || b.h.priceTotal - a.h.priceTotal)
    .slice(0, maxResults)
    .map((x) => x.h)
    .sort((a, b) => a.priceTotal - b.priceTotal);
}

/**
 * Extrai metadados GPS (lat/lon) e imagens do payload estruturado `AF_initDataCallback` embutido na página do Google Hotels.
 */
function extractEmbeddedHotelMeta(scripts: string[]): EmbeddedHotelMeta[] {
  const metas: EmbeddedHotelMeta[] = [];
  const seen = new Set<string>();

  const extractLatLon = (arr: unknown): [number, number] | null => {
    if (!Array.isArray(arr)) return null;
    const checkPair = (a: unknown, b: unknown): [number, number] | null => {
      if (
        typeof a === 'number' &&
        typeof b === 'number' &&
        !Number.isInteger(a) &&
        !Number.isInteger(b) &&
        Math.abs(a) <= 90 &&
        Math.abs(b) <= 180 &&
        (Math.abs(a) > 0.5 || Math.abs(b) > 0.5)
      ) {
        return [a, b];
      }
      return null;
    };
    if (arr.length >= 4 && arr[0] === null && arr[1] === null) {
      const p = checkPair(arr[2], arr[3]);
      if (p) return p;
    }
    if (arr.length >= 2 && arr.length <= 4) {
      const p = checkPair(arr[0], arr[1]);
      if (p) return p;
    }
    return null;
  };

  const walk = (node: unknown, depth = 0): void => {
    if (depth > 16 || !Array.isArray(node)) return;

    if (node.length >= 6 && node.length <= 70) {
      let name: string | null = null;
      let lat: number | undefined;
      let lon: number | undefined;
      let imageUrl: string | undefined;
      let rating: number | undefined;
      let reviews: number | undefined;
      let stars: number | undefined;

      for (const item of node) {
        if (
          !name &&
          typeof item === 'string' &&
          item.length >= 3 &&
          item.length <= 95 &&
          !/^https?:|^\/|^0x[0-9a-f]+:/i.test(item) &&
          /[A-Za-zÀ-ÿ]{3,}/.test(item)
        ) {
          name = item.trim();
        } else if (lat == null && Array.isArray(item)) {
          const directPair = extractLatLon(item);
          if (directPair) {
            [lat, lon] = directPair;
          } else {
            for (const sub of item.slice(0, 10)) {
              const nestedPair = extractLatLon(sub);
              if (nestedPair && lat == null) {
                [lat, lon] = nestedPair;
              }
              if (
                !imageUrl &&
                typeof sub === 'string' &&
                /^https:\/\/(lh\d\.googleusercontent\.com|encrypted-tbn\d\.gstatic\.com)/i.test(sub)
              ) {
                imageUrl = sub;
              }
              if (
                !imageUrl &&
                Array.isArray(sub) &&
                typeof sub[0] === 'string' &&
                /^https:\/\/lh\d\.googleusercontent\.com/i.test(sub[0])
              ) {
                imageUrl = sub[0];
              }
              if (
                rating == null &&
                typeof sub === 'number' &&
                sub >= 1.5 &&
                sub <= 5.0 &&
                !Number.isInteger(sub)
              ) {
                rating = sub;
              }
            }
          }
        } else if (
          !imageUrl &&
          typeof item === 'string' &&
          /^https:\/\/(lh\d\.googleusercontent\.com|encrypted-tbn\d\.gstatic\.com|images\.trvl-media\.com)/i.test(item)
        ) {
          imageUrl = item;
        }
      }

      if (name && lat != null && lon != null) {
        const key = normalizeName(name);
        if (key && !seen.has(key)) {
          seen.add(key);
          metas.push({ name, lat, lon, imageUrl, stars, rating, reviews });
        }
      }
    }

    for (const child of node) {
      if (Array.isArray(child)) walk(child, depth + 1);
    }
  };

  for (const script of scripts) {
    // Suporta tanto scripts AF_initDataCallback iniciais como respostas batchexecute XHR (ex.: após ordenação por menor preço)
    const afMatch = script.match(/data:(\[[\s\S]+\])\s*,\s*sideChannel/);
    if (afMatch) {
      try {
        walk(JSON.parse(afMatch[1]) as unknown, 0);
      } catch {
        // ignore
      }
      continue;
    }
    // Resposta batchexecute: linhas JSON começadas por `[[` contendo strings escapadas JSON
    for (const line of script.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('[[')) continue;
      try {
        const outer = JSON.parse(trimmed) as unknown[];
        walk(outer, 0);
        if (Array.isArray(outer)) {
          for (const row of outer) {
            if (Array.isArray(row) && typeof row[2] === 'string' && row[2].startsWith('[')) {
              try {
                walk(JSON.parse(row[2]) as unknown, 0);
              } catch {
                // ignore
              }
            }
          }
        }
      } catch {
        // ignore
      }
    }
  }

  return metas;
}

export async function scrapeGoogleHotels(
  pool: BrowserPool,
  params: HotelSearchParams
): Promise<{ hotels: HotelOffer[]; nights: number; googleHotelsUrl: string }> {
  const nights = Math.max(1, diffDaysIso(params.checkIn, params.checkOut));
  const googleHotelsUrl = buildGoogleHotelsSearchUrl(params);

  const { domHotels, scripts } = await pool.withPage({ locale: 'en-US', blockImages: true }, async (page) => {
    const xhrPayloads: string[] = [];
    page.on('response', async (resp) => {
      try {
        const u = resp.url();
        if (u.includes('/_/TravelFrontendUi/data/batchexecute') && resp.status() === 200) {
          const txt = await resp.text();
          if (txt.length > 1500) xhrPayloads.push(txt);
        }
      } catch {
        // ignore closed responses
      }
    });

    await page.goto(googleHotelsUrl, { waitUntil: 'domcontentloaded', timeout: 22000 });
    await handleStandardCookieBannerIfPresent(page);
    await assertNotBlocked(page);

    await page
      .waitForFunction(
        () =>
          document.querySelectorAll('h2').length >= 4 &&
          /(?:€|EUR|\$|£)\s*\d|\d\s*(?:€|EUR)/.test(document.body?.innerText || ''),
        { timeout: 14000 }
      )
      .catch(() => {});
    await assertNotBlocked(page);
    await page.waitForTimeout(1000);

    // Aplica ordenação visível conforme a gama escolhida (Económico -> Lowest price; Premium -> Highest rating)
    const trySort = async (optionText: string) => {
      const sortBtn = page
        .locator('button[aria-label*="Sort"], button:has-text("Sort by"), [role="button"]:has-text("Relevance")')
        .first();
      if ((await sortBtn.count()) > 0 && (await sortBtn.isVisible().catch(() => false))) {
        await sortBtn.click({ timeout: 2500 }).catch(() => {});
        await page.waitForTimeout(450);
        const opt = page.locator(`[role="menuitem"]:has-text("${optionText}"), [role="option"]:has-text("${optionText}"), li:has-text("${optionText}")`).first();
        if ((await opt.count()) > 0 && (await opt.isVisible().catch(() => false))) {
          await opt.click({ timeout: 2500 }).catch(() => {});
          await page.waitForTimeout(1700);
        }
      }
    };

    if (params.tier === 'budget') {
      await trySort('Lowest price');
    } else if (params.tier === 'luxury') {
      await trySort('Highest rating');
    }

    await assertNotBlocked(page);

    const extracted = await page.evaluate(() => {
      const scriptsOut: string[] = [];
      for (const s of Array.from(document.querySelectorAll('script'))) {
        const txt = s.textContent || '';
        if (txt.includes('AF_initDataCallback') && txt.length > 2000) {
          scriptsOut.push(txt);
        }
      }

      const cardsOut: RawDomHotel[] = [];
      // Seleciona cartões orgânicos de alojamento no Google Travel Hotels (contêm h2 + foto + preço + avaliação)
      const headings = Array.from(document.querySelectorAll('h2'));
      const seenCards = new Set<Element>();

      for (const h2 of headings) {
        const name = (h2 as HTMLElement).innerText?.trim() || '';
        if (!name || name.length < 3 || name.length > 95) continue;
        if (
          /^(sponsored|filters|sort by|google|map|prices|about|explore|all filters|hotels|places to stay|vacation rentals)/i.test(
            name
          )
        ) {
          continue;
        }

        // Sobe até ao cartão completo que inclui a imagem (lh3/gstatic) E o preço (evita parar no sub-bloco interno)
        let card: Element | null = h2.parentElement;
        let bestCard: Element | null = null;
        for (let step = 0; step < 8 && card; step++) {
          const txt = (card as HTMLElement).innerText || '';
          const h2Count = card.querySelectorAll('h2').length;
          if (h2Count > 1) break;
          const hasPrice = /(?:€|EUR|\$|£)\s*\d|\d\s*(?:€|EUR)/.test(txt);
          const hasImg = Boolean(card.querySelector('img[src^="http"]'));
          if (hasPrice && txt.length < 2200) {
            bestCard = card;
            if (hasImg) break;
          }
          card = card.parentElement;
        }
        const finalCard = bestCard;
        if (!finalCard || seenCards.has(finalCard)) continue;
        const fullText = (finalCard as HTMLElement).innerText || '';
        if (!/(?:€|EUR|\$|£)\s*\d|\d\s*(?:€|EUR)/.test(fullText) || fullText.length > 2400) continue;
        seenCards.add(finalCard);

        const linkEl =
          finalCard.querySelector('a[href*="/travel/search"], a[href*="/entity/"], a[href*="hotel"]') ||
          h2.closest('a');
        const href = linkEl?.getAttribute('href') || '';

        const imgEl = finalCard.querySelector('img[src^="http"]');
        const imageUrl = imgEl?.getAttribute('src') || '';

        const priceMatches = Array.from(fullText.matchAll(/(?:€|EUR)\s*([\d.,]+)|([\d.,]+)\s*(?:€|EUR)/gi));
        const priceText = priceMatches[0]?.[0] || '';

        const ratingMatch = fullText.match(/\b([1-4]\.\d|5\.0)\b/);
        const reviewsMatch = fullText.match(/\(([\d.,]+K?)\)/i);
        const starsMatch = fullText.match(/\b([1-5])-star\b/i);

        cardsOut.push({
          name,
          priceText,
          ratingText: ratingMatch?.[1] || '',
          reviewsText: reviewsMatch?.[1] || '',
          starsText: starsMatch?.[1] || '',
          typeText: fullText.slice(0, 320),
          imageUrl,
          href,
          fullText,
        });
      }

      return { domHotels: cardsOut, scripts: scriptsOut };
    });

    return { domHotels: extracted.domHotels, scripts: [...extracted.scripts, ...xhrPayloads] };
  });

  const embeddedMetas = extractEmbeddedHotelMeta(scripts);
  const metaByName = new Map<string, EmbeddedHotelMeta>();
  for (const m of embeddedMetas) {
    metaByName.set(normalizeName(m.name), m);
  }

  const seenNames = new Set<string>();
  const hotels: HotelOffer[] = [];

  for (const raw of domHotels) {
    const norm = normalizeName(raw.name);
    if (!norm || seenNames.has(norm)) continue;

    // Extrai todos os preços do cartão e distingue preço/noite vs preço total
    const allPrices = Array.from(raw.fullText.matchAll(/(?:€|EUR)\s*([\d.,]+)|([\d.,]+)\s*(?:€|EUR)/gi))
      .map((m) => parseMoneyString(m[1] || m[2]))
      .filter((n): n is number => n != null && n >= 8 && n <= 25000);
    if (allPrices.length === 0) continue;

    let pricePerNight = Math.round(allPrices[0]);
    let priceTotal = Math.round(pricePerNight * nights);

    if (/total/i.test(raw.fullText) && allPrices.length >= 2) {
      const sortedP = [...allPrices].sort((a, b) => a - b);
      pricePerNight = Math.round(sortedP[0]);
      const candidateTotal = Math.round(sortedP[sortedP.length - 1]);
      if (candidateTotal >= pricePerNight * nights * 0.75) {
        priceTotal = candidateTotal;
      }
    } else if (nights >= 2 && /total/i.test(raw.fullText) && !/per night|\/night/i.test(raw.fullText)) {
      priceTotal = Math.round(allPrices[0]);
      pricePerNight = Math.max(1, Math.round(priceTotal / nights));
    }

    // Associa metadados GPS e foto do payload embutido
    let meta = metaByName.get(norm);
    if (!meta) {
      for (const [k, v] of metaByName.entries()) {
        if (k.includes(norm) || norm.includes(k)) {
          meta = v;
          break;
        }
      }
    }

    const rawRating = raw.ratingText ? Number(raw.ratingText) : meta?.rating;
    const rating10 =
      typeof rawRating === 'number' && Number.isFinite(rawRating) && rawRating > 0
        ? Math.round((rawRating <= 5 ? rawRating * 2 : rawRating) * 10) / 10
        : null;

    let reviewsCount: number | null = null;
    if (raw.reviewsText) {
      const rv = raw.reviewsText.toUpperCase();
      if (rv.endsWith('K')) {
        reviewsCount = Math.round(Number(rv.slice(0, -1).replace(',', '.')) * 1000);
      } else {
        const parsedRev = parseMoneyString(rv);
        if (parsedRev) reviewsCount = Math.round(parsedRev);
      }
    }

    const stars = raw.starsText ? Number(raw.starsText) : meta?.stars ?? null;
    const kind = classifyKind(raw.name, raw.typeText);
    const hotelUrl = raw.href
      ? raw.href.startsWith('http')
        ? raw.href
        : `https://www.google.com${raw.href}`
      : undefined;

    seenNames.add(norm);
    hotels.push({
      name: raw.name,
      kind,
      stars: stars && stars >= 1 && stars <= 5 ? stars : null,
      rating: rating10,
      reviewsCount,
      pricePerNight,
      priceTotal,
      currency: params.currency.toUpperCase(),
      checkInTime: kind === 'hostel' ? '14:00' : '15:00',
      checkOutTime: '11:00',
      imageUrl: raw.imageUrl || meta?.imageUrl || undefined,
      lat: meta?.lat,
      lon: meta?.lon,
      providerName: 'Google Hotels',
      hotelUrl,
      googleHotelsUrl:
        hotelUrl ||
        `https://www.google.com/travel/search?q=${encodeURIComponent(`${raw.name} ${params.city} ${params.checkIn} to ${params.checkOut}`)}&hl=en&curr=${params.currency.toUpperCase()}`,
    });
  }

  const selected = selectByTier(hotels, params.tier, Math.max(1, Math.min(20, params.maxResults || 10)));
  return { hotels: selected, nights, googleHotelsUrl };
}
