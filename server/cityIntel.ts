import { geocodeCity, haversineKm, normalizeText } from './geo.js';

const UA = { 'User-Agent': 'RotaIA/1.0 (https://github.com/rotaia; contact@rotaia.local)' };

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

const intelCache = new Map<string, CityIntel>();

const NOISE_TITLE_RE =
  /^(distrito d|concelho d|munic[íi]pio d|freguesia|uni[ãa]o das freguesias|par[óo]quia d|banco de |caixa geral|arquivo distrital|c[âa]mara municipal|est[áa]dio |clube |desportivo |escola |instituto |universidade|hospital |estação |aeroporto|linha d|lista de |categoria:|eleiç|batalha de |história de |demografia d|geografia d|economia d|política d|transporte|turismo em |gastronomia d|embaixada |ministério |assembleia |tribunal |hotel |edifício d|sede d|voo |acidente |atentado |incêndio |assassinato |terremoto |sismo |massacre |arquidiocese |diocese |consulado )/i;

const NOISE_EXTRACT_RE =
  /(é uma freguesia portuguesa|é uma paróquia de andorra|é um município|é uma comuna |é um distrito |é uma estação |é um clube de futebol|é um banco |é um edifício bancário|é um hotel |foi um palácio destruído|foi destruído|não existe mais|foi um voo |acidente aéreo|caiu |despenhou-se|é uma arquidiocese|é uma diocese)/i;

const TOURIST_KEYWORDS_RE =
  /(castelo|coliseu|torre|museu|igreja|catedral|sé |mosteiro|convento|palácio|palacio|praça|praca|ponte|miradouro|jardim|parque|moinho|santuário|santuario|capela|teatro|fonte|fontana|basílica|basilica|panteão|panteao|forte|fortaleza|aqueduto|mercado|praia|lago|lagoa|gruta|ruínas|ruinas|templo|galeria|monumento|arco|muralha|caldea|casa de la vall|abadia|ópera|big ben|louvre|notre-dame|sagrada família|alhambra|acrópole|vaticano|forum|fórum|westminster|buckingham|trafalgar|piccadilly)/i;

function extractSection(text: string, headerRegex: RegExp): string {
  const lines = text.split('\n');
  let capturing = false;
  const out: string[] = [];
  for (const line of lines) {
    const isHeader = /^==+\s*.+?\s*==+$/.test(line.trim());
    if (isHeader) {
      if (capturing) break;
      if (headerRegex.test(line)) capturing = true;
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
  if (/castelo|forte|fortaleza|muralha|torre|coliseu|panteão|palácio|palacio|casa de la vall|fórum|forum|ruínas/.test(full)) {
    return 'Património Histórico';
  }
  if (/museu|galeria|teatro|moinho|ópera|louvre/.test(full)) return 'Cultura & Museus';
  if (/igreja|sé |catedral|mosteiro|convento|capela|santuário|basílica|abadia/.test(full)) {
    return 'Património Religioso';
  }
  if (/parque|jardim|praia|miradouro|rio|lago|lagoa|gruta|term|caldea/.test(full)) {
    return 'Natureza & Lazer';
  }
  if (/praça|mercado|fonte|fontana|ponte/.test(full)) return 'Centro Histórico';
  return 'Ponto de Interesse';
}

interface GeoHit {
  pageid: number;
  title: string;
  lat: number;
  lon: number;
  dist: number;
}

interface ExtractPage {
  pageid?: number;
  title?: string;
  extract?: string;
  fullurl?: string;
  coordinates?: Array<{ lat: number; lon: number }>;
}

export async function fetchCityIntel(city: string): Promise<CityIntel> {
  const trimmed = city.replace(/[~!@#$%^&*+=<>?]/g, '').trim();
  const cacheKey = normalizeText(trimmed);
  if (intelCache.has(cacheKey)) return intelCache.get(cacheKey)!;

  const geo = await geocodeCity(trimmed);
  const canonicalName = geo?.name || trimmed;
  const sources: Array<{ title: string; url: string }> = [];

  let overview = '';
  let gettingAround = '';
  let foodAndDrink = '';

  // 1. Resumo da cidade (Wikipédia PT) + Wikivoyage PT + Geosearch geográfico rigoroso (só IDs/títulos, sem truncagem de extratos!)
  const [sumJson, wvJson, geoListJson, titleSearchJson] = await Promise.all([
    fetch(`https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(canonicalName)}`, {
      headers: UA,
      signal: AbortSignal.timeout(9000),
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null) as Promise<{
      title?: string;
      extract?: string;
      content_urls?: { desktop?: { page?: string } };
    } | null>,

    fetch(
      `https://pt.wikivoyage.org/w/api.php?action=query&titles=${encodeURIComponent(canonicalName)}&prop=extracts&explaintext=1&redirects=1&format=json`,
      { headers: UA, signal: AbortSignal.timeout(9000) }
    )
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null) as Promise<{
      query?: { pages?: Record<string, { title?: string; missing?: boolean; extract?: string }> };
    } | null>,

    geo
      ? fetch(
          `https://pt.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${geo.lat}|${geo.lon}&gsradius=10000&gslimit=50&format=json`,
          { headers: UA, signal: AbortSignal.timeout(9000) }
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null) as Promise<{ query?: { geosearch?: GeoHit[] } } | null>
      : Promise.resolve(null),

    // Pesquisa estrita com `intitle:` para garantir monumentos icónicos da cidade (ex: Castelo de Leiria, Torre de Londres, Catedral de Notre-Dame de Paris)
    fetch(
      `https://pt.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`intitle:"${canonicalName}"`)}&srlimit=15&format=json`,
      { headers: UA, signal: AbortSignal.timeout(9000) }
    )
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null) as Promise<{ query?: { search?: Array<{ pageid: number; title: string }> } } | null>,
  ]);

  if (sumJson?.extract) {
    overview = sumJson.extract.trim();
    if (sumJson.content_urls?.desktop?.page) {
      sources.push({
        title: `Wikipédia — ${sumJson.title || canonicalName}`,
        url: sumJson.content_urls.desktop.page,
      });
    }
  }

  const wvPage = Object.values(wvJson?.query?.pages || {})[0];
  if (wvPage && !wvPage.missing && wvPage.extract) {
    gettingAround = extractSection(wvPage.extract, /circul|transport|locomov/i);
    foodAndDrink = extractSection(wvPage.extract, /com[ae]|gastronom|restaur/i);
    sources.push({
      title: `Wikivoyage — ${wvPage.title || canonicalName}`,
      url: `https://pt.wikivoyage.org/wiki/${encodeURIComponent(wvPage.title || canonicalName)}`,
    });
  }

  // 2. Seleciona os melhores candidatos (estritamente dentro da cidade via geosearch ou com nome da cidade no título)
  const normCity = normalizeText(canonicalName);
  const candidateMap = new Map<number, { pageid: number; title: string; distKm?: number; score: number }>();

  for (const hit of geoListJson?.query?.geosearch || []) {
    const title = hit.title.trim();
    if (normalizeText(title) === normCity) continue;
    if (NOISE_TITLE_RE.test(title) || title.includes(',')) continue;
    const distKm = Math.round((hit.dist / 1000) * 10) / 10;
    const isTourist = TOURIST_KEYWORDS_RE.test(title) ? 1 : 0;
    candidateMap.set(hit.pageid, {
      pageid: hit.pageid,
      title,
      distKm,
      score: isTourist * 120 - distKm * 3,
    });
  }

  for (const hit of titleSearchJson?.query?.search || []) {
    const title = hit.title.trim();
    if (normalizeText(title) === normCity) continue;
    if (NOISE_TITLE_RE.test(title) || title.includes(',')) continue;
    if (!TOURIST_KEYWORDS_RE.test(title)) continue;
    const existing = candidateMap.get(hit.pageid);
    if (existing) {
      existing.score += 60;
    } else {
      candidateMap.set(hit.pageid, {
        pageid: hit.pageid,
        title,
        score: 140,
      });
    }
  }

  const topCandidates = Array.from(candidateMap.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 18);

  // 3. Vai buscar os extratos completos (até 18 pageids <= limite 20 da MediaWiki, 0 truncagens!)
  const attractions: RealAttraction[] = [];
  if (topCandidates.length > 0) {
    const ids = topCandidates.map((c) => c.pageid).join('|');
    const extJson = (await fetch(
      `https://pt.wikipedia.org/w/api.php?action=query&pageids=${ids}&prop=extracts|coordinates|info&inprop=url&exintro=1&explaintext=1&exsentences=3&exlimit=20&format=json`,
      { headers: UA, signal: AbortSignal.timeout(9000) }
    )
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)) as { query?: { pages?: Record<string, ExtractPage> } } | null;

    const pagesById = extJson?.query?.pages || {};
    const seenNames = new Set<string>();

    for (const cand of topCandidates) {
      const page = pagesById[String(cand.pageid)];
      const extract = (page?.extract || '').replace(/\s+/g, ' ').trim();
      if (extract.length < 40) continue;
      if (NOISE_EXTRACT_RE.test(extract)) continue;

      const coord = page?.coordinates?.[0];
      const distKm =
        cand.distKm ??
        (geo && coord
          ? Math.round(haversineKm(geo.lat, geo.lon, coord.lat, coord.lon) * 10) / 10
          : undefined);

      // Segurança geográfica: se tiver coordenadas e estiver a > 25 km da cidade, rejeita
      if (distKm != null && distKm > 25) continue;

      const cleanName = cand.title.replace(/\s*\([^)]*\)$/, '');
      const normName = normalizeText(cleanName);
      if (seenNames.has(normName)) continue;
      seenNames.add(normName);

      attractions.push({
        name: cleanName,
        description: extract,
        category: classifyAttraction(cand.title, extract),
        distanceKm: distKm,
        wikiUrl: page?.fullurl,
      });
      if (attractions.length >= 12) break;
    }
  }

  // 4. Se a Wikipédia PT tiver poucos artigos (< 6) na área (ex: destinos internacionais como Nova Iorque, Dubai, Marraquexe, Cidade do Cabo, Andorra), complementa com geosearch da Wikipédia EN
  if (attractions.length < 6 && geo) {
    const enGeo = (await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${geo.lat}|${geo.lon}&gsradius=10000&gslimit=40&format=json`,
      { headers: UA, signal: AbortSignal.timeout(9000) }
    )
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)) as { query?: { geosearch?: GeoHit[] } } | null;

    const enTouristRe =
      /(castle|church|cathedral|museum|palace|tower|bridge|square|park|garden|monastery|chapel|sanctuary|lake|valley|spa|caldea|casa de la vall|fort|fortress|theatre|theater|basilica|temple|monument|viewpoint|beach|mountain|ski|resort|burj|statue|memorial|observatory|island|harbour|harbor|bay|souk|medina|mosque|shrine|plaza|opera|aquarium|zoo|botanical|hall|library|building|market|waterfront)/i;
    const enNoiseRe = /^(list of |parish|municipality|stadium|fc |bank |embassy|school|university|hospital|station|airport|district|flight |crash |archdiocese|diocese|murder |shooting |attack )/i;

    const enCands = (enGeo?.query?.geosearch || [])
      .filter((h) => !enNoiseRe.test(h.title) && normalizeText(h.title) !== normCity)
      .map((h) => ({
        pageid: h.pageid,
        title: h.title,
        distKm: Math.round((h.dist / 1000) * 10) / 10,
        score: (enTouristRe.test(h.title) ? 120 : 20) - (h.dist / 1000) * 2,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 16);

    if (enCands.length > 0) {
      const enIds = enCands.map((c) => c.pageid).join('|');
      const enExt = (await fetch(
        `https://en.wikipedia.org/w/api.php?action=query&pageids=${enIds}&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exsentences=2&exlimit=20&format=json`,
        { headers: UA, signal: AbortSignal.timeout(9000) }
      )
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)) as { query?: { pages?: Record<string, ExtractPage> } } | null;

      const enPages = enExt?.query?.pages || {};
      const seenNames = new Set(attractions.map((a) => normalizeText(a.name)));

      for (const c of enCands) {
        const p = enPages[String(c.pageid)];
        const extract = (p?.extract || '').replace(/\s+/g, ' ').trim();
        if (extract.length < 40) continue;
        if (/is one of the parishes of andorra|is a town in|is a village in|was a scheduled.*flight|crashed|archdiocese/i.test(extract)) continue;
        const cleanName = c.title.replace(/\s*\([^)]*\)$/, '');
        const normName = normalizeText(cleanName);
        if (seenNames.has(normName)) continue;
        seenNames.add(normName);

        attractions.push({
          name: cleanName,
          description: extract,
          category: classifyAttraction(c.title, extract),
          distanceKm: c.distKm,
          wikiUrl: p?.fullurl,
        });
        if (attractions.length >= 10) break;
      }
    }
  }

  const result: CityIntel = {
    cityName: canonicalName,
    overview:
      overview ||
      `${canonicalName} é o destino selecionado para esta viagem. Consulte os horários e os pontos de interesse abaixo para organizar cada dia.`,
    gettingAround,
    foodAndDrink,
    attractions,
    sources,
  };

  if (attractions.length > 0) {
    intelCache.set(cacheKey, result);
  }
  return result;
}
