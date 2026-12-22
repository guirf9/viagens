import { geocodeCity, haversineKm, normalizeText } from './geo.js';

const UA = { 'User-Agent': 'RotaIA-TravelPlanner/1.0 (https://localhost)' };

export interface RealAttraction {
  name: string;
  description: string;
  category?: string;
  distanceKm?: number;
  wikiUrl?: string;
}

export interface CityIntel {
  cityName: string;
  overview: string;
  gettingAround: string;
  foodAndDrink: string;
  attractions: RealAttraction[];
  sources: Array<{ title: string; url: string }>;
}

const NOISE_TITLE_RE =
  /^(distrito d|concelho d|munic[íi]pio d|freguesia|uni[ãa]o das freguesias|banco de |caixa geral|arquivo distrital|c[âa]mara municipal|est[áa]dio |clube |desportivo |escola |instituto polit|universidade|hospital |estação ferroviária|aeroporto|linha d|lista de |categoria:|eleiç|batalha de )/i;

const TOURIST_KEYWORDS_RE =
  /(castelo|museu|igreja|catedral|sé |mosteiro|convento|palácio|palacio|praça|praca|torre|ponte|miradouro|jardim|parque|moinho|santuário|santuario|capela|teatro|fonte|basílica|basilica|forte|fortaleza|aqueduto|mercado|praia|lagoa|gruta|ruínas|ruinas|templo|galeria|monumento|arco|porta|muralha|centro histórico|baixa|ribeira|alfama|belém|trastevere)/i;

function extractSection(text: string, headerRegex: RegExp): string {
  const lines = text.split('\n');
  let capturing = false;
  const out: string[] = [];
  for (const line of lines) {
    const isHeader = /^==+\s*.+?\s*==+$/.test(line.trim());
    if (isHeader) {
      if (capturing) break;
      if (headerRegex.test(line)) {
        capturing = true;
      }
      continue;
    }
    if (capturing) {
      const cleaned = line.trim();
      if (cleaned) out.push(cleaned);
      if (out.join(' ').length > 520) break;
    }
  }
  return out.join(' ').slice(0, 560).trim();
}

function classifyAttraction(title: string, extract: string): string {
  const full = `${title} ${extract}`.toLowerCase();
  if (/castelo|forte|fortaleza|muralha|torre/.test(full)) return 'Património Histórico';
  if (/museu|galeria|teatro|moinho/.test(full)) return 'Cultura & Museus';
  if (/igreja|sé |catedral|mosteiro|convento|capela|santuário|basílica/.test(full)) return 'Património Religioso';
  if (/parque|jardim|praia|miradouro|rio|lagoa|gruta/.test(full)) return 'Natureza & Miradouros';
  if (/praça|mercado|fonte|ponte/.test(full)) return 'Centro Histórico';
  return 'Ponto de Interesse';
}

export async function fetchCityIntel(city: string): Promise<CityIntel> {
  const trimmed = city.trim();
  const geo = await geocodeCity(trimmed);
  const sources: Array<{ title: string; url: string }> = [];

  let overview = '';
  let gettingAround = '';
  let foodAndDrink = '';
  const attractions: RealAttraction[] = [];

  // 1. Wikipedia PT summary for the city itself
  try {
    const sumRes = await fetch(
      `https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(trimmed)}`,
      { headers: UA, signal: AbortSignal.timeout(7000) }
    );
    if (sumRes.ok) {
      const sumJson = (await sumRes.json()) as {
        title?: string;
        extract?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      if (sumJson.extract) {
        overview = sumJson.extract.trim();
        if (sumJson.content_urls?.desktop?.page) {
          sources.push({
            title: `Wikipédia — ${sumJson.title || trimmed}`,
            url: sumJson.content_urls.desktop.page,
          });
        }
      }
    }
  } catch {
    // ignore
  }

  // 2. Wikivoyage PT practical travel sections (Circule, Coma, Veja)
  try {
    const wvRes = await fetch(
      `https://pt.wikivoyage.org/w/api.php?action=query&titles=${encodeURIComponent(trimmed)}&prop=extracts&explaintext=1&redirects=1&format=json`,
      { headers: UA, signal: AbortSignal.timeout(7000) }
    );
    if (wvRes.ok) {
      const wvJson = (await wvRes.json()) as {
        query?: { pages?: Record<string, { title?: string; missing?: boolean; extract?: string }> };
      };
      const page = Object.values(wvJson.query?.pages || {})[0];
      if (page && !page.missing && page.extract) {
        gettingAround = extractSection(page.extract, /circul|transport|locomov/i);
        foodAndDrink = extractSection(page.extract, /com[ae]|gastronom|restaur/i);
        sources.push({
          title: `Wikivoyage — ${page.title || trimmed}`,
          url: `https://pt.wikivoyage.org/wiki/${encodeURIComponent(page.title || trimmed)}`,
        });
      }
    }
  } catch {
    // ignore
  }

  // 3. Wikipedia PT Geosearch around the city coordinates for REAL monuments & landmarks with rich descriptions
  if (geo) {
    try {
      const geoUrl =
        `https://pt.wikipedia.org/w/api.php?action=query&generator=geosearch` +
        `&ggscoord=${geo.lat}|${geo.lon}&ggsradius=10000&ggslimit=30` +
        `&prop=extracts|coordinates|info&inprop=url&exintro=1&explaintext=1&exsentences=3&format=json`;
      const gRes = await fetch(geoUrl, { headers: UA, signal: AbortSignal.timeout(8000) });
      if (gRes.ok) {
        const gJson = (await gRes.json()) as {
          query?: {
            pages?: Record<
              string,
              {
                title?: string;
                extract?: string;
                fullurl?: string;
                coordinates?: Array<{ lat: number; lon: number }>;
              }
            >;
          };
        };

        const normCity = normalizeText(trimmed);
        const candidates = Object.values(gJson.query?.pages || [])
          .filter((p) => {
            const title = (p.title || '').trim();
            if (!title || !p.extract || p.extract.length < 40) return false;
            if (normalizeText(title) === normCity) return false;
            if (NOISE_TITLE_RE.test(title)) return false;
            if (title.includes(',')) return false; // parish unions like "Leiria, Pousos, Barreira e Cortes"
            return true;
          })
          .map((p) => {
            const title = p.title!.trim();
            const cleanTitle = title.replace(/\s*\([^)]*\)$/, '');
            const coord = p.coordinates?.[0];
            const dist = coord ? Math.round(haversineKm(geo.lat, geo.lon, coord.lat, coord.lon) * 10) / 10 : undefined;
            const isPriority = TOURIST_KEYWORDS_RE.test(title) ? 1 : 0;
            return {
              name: cleanTitle,
              description: p.extract!.replace(/\s+/g, ' ').trim(),
              category: classifyAttraction(title, p.extract!),
              distanceKm: dist,
              wikiUrl: p.fullurl,
              score: isPriority * 100 - (dist ?? 5) * 3 + Math.min(p.extract!.length, 300) / 30,
            };
          })
          .sort((a, b) => b.score - a.score);

        const seen = new Set<string>();
        for (const c of candidates) {
          const k = normalizeText(c.name);
          if (seen.has(k)) continue;
          seen.add(k);
          attractions.push({
            name: c.name,
            description: c.description,
            category: c.category,
            distanceKm: c.distanceKm,
            wikiUrl: c.wikiUrl,
          });
          if (attractions.length >= 12) break;
        }
      }
    } catch {
      // ignore
    }
  }

  return {
    cityName: geo?.name || trimmed,
    overview:
      overview ||
      `${trimmed} é o destino selecionado para esta viagem. Consulte os horários e os pontos de interesse abaixo para organizar cada dia.`,
    gettingAround,
    foodAndDrink,
    attractions,
    sources,
  };
}
