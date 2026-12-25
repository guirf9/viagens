import type { AppLanguage } from '../src/types/trip.js';
import { geocodeCity, haversineKm, normalizeText } from './geo.js';

const UA = { 'User-Agent': 'FairTryp/1.0 (https://fairtryp.com)' };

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
  /^(distrito d|concelho d|munic[íi]pio d|freguesia|uni[ãa]o das freguesias|par[óo]quia d|banco de |caixa geral|arquivo distrital|c[âa]mara municipal|est[áa]dio |clube |desportivo |escola |instituto |universidade|hospital |estação |aeroporto|linha d|lista de |categoria:|eleiç|batalha de |história de |demografia d|geografia d|economia d|política d|transporte|turismo em |gastronomia d|embaixada |ministério |assembleia |tribunal |hotel |edifício d|sede d|voo |acidente |atentado |incêndio |assassinato |terremoto |sismo |massacre |arquidiocese |diocese |consulado |list of |parish|municipality|stadium|fc |bank |embassy|school|university|hospital|station|airport|district|flight |crash |archdiocese|murder |shooting |attack |liste d|arrondissement|commune d|mairie |gare d|aéroport|liste der |bezirk |bahnhof |flughafen |universität|krankenhaus)/i;

const NOISE_EXTRACT_RE =
  /(é uma freguesia portuguesa|é uma paróquia de andorra|é um município|é uma comuna |é um distrito |é uma estação |é um clube de futebol|é um banco |é um edifício bancário|é um hotel |foi um palácio destruído|foi destruído|não existe mais|foi um voo |acidente aéreo|caiu |despenhou-se|é uma arquidiocese|é uma diocese|is one of the parishes|is a town in|is a village in|was a scheduled.*flight|crashed|archdiocese|es una parroquia|es un municipio|est une commune|ist eine gemeinde)/i;

const TOURIST_KEYWORDS_RE =
  /(castelo|coliseu|torre|museu|igreja|catedral|sé |mosteiro|convento|palácio|palacio|praça|praca|ponte|miradouro|jardim|parque|moinho|santuário|santuario|capela|teatro|fonte|fontana|basílica|basilica|panteão|panteao|forte|fortaleza|aqueduto|mercado|praia|lago|lagoa|gruta|ruínas|ruinas|templo|galeria|monumento|arco|muralha|caldea|casa de la vall|abadia|ópera|big ben|louvre|notre-dame|sagrada família|alhambra|acrópole|vaticano|forum|fórum|westminster|buckingham|trafalgar|piccadilly|castle|church|cathedral|museum|palace|tower|bridge|square|park|garden|monastery|chapel|sanctuary|lake|valley|fort|fortress|theatre|theater|temple|monument|viewpoint|beach|statue|memorial|observatory|mosque|shrine|plaza|opera|aquarium|botanical|market|château|chateau|église|eglise|musée|musee|tour |pont |place |jardin|parc |abbaye|schloss|burg|kirche|dom |kathedrale|brücke|platz|garten|denkmal|rathaus|iglesia|museo|puente|plaza|jardín|parque|castillo)/i;

const WV_GET_AROUND_RE: Record<AppLanguage, RegExp> = {
  pt: /circul|transport|locomov/i,
  en: /get around|getting around|by public transit|transport/i,
  es: /circul|desplaz|transporte|moverse/i,
  fr: /circul|se déplacer|transport/i,
  de: /mobilität|verkehr|unterwegs|nahverkehr/i,
};

const WV_FOOD_RE: Record<AppLanguage, RegExp> = {
  pt: /com[ae]|gastronom|restaur/i,
  en: /\beat\b|food|dining|restaurant|cuisine/i,
  es: /comer|gastronom|restaur/i,
  fr: /manger|gastronom|restaur/i,
  de: /küche|essen|gastronom|restaur/i,
};

const CATEGORY_LABELS: Record<
  AppLanguage,
  {
    historic: string;
    culture: string;
    religious: string;
    nature: string;
    center: string;
    poi: string;
  }
> = {
  pt: {
    historic: 'Património Histórico',
    culture: 'Cultura & Museus',
    religious: 'Património Religioso',
    nature: 'Natureza & Lazer',
    center: 'Centro Histórico',
    poi: 'Ponto de Interesse',
  },
  en: {
    historic: 'Historical Heritage',
    culture: 'Culture & Museums',
    religious: 'Religious Heritage',
    nature: 'Nature & Leisure',
    center: 'Historic Center',
    poi: 'Point of Interest',
  },
  es: {
    historic: 'Patrimonio Histórico',
    culture: 'Cultura y Museos',
    religious: 'Patrimonio Religioso',
    nature: 'Naturaleza y Ocio',
    center: 'Centro Histórico',
    poi: 'Punto de Interés',
  },
  fr: {
    historic: 'Patrimoine Historique',
    culture: 'Culture & Musées',
    religious: 'Patrimoine Religieux',
    nature: 'Nature & Loisirs',
    center: 'Centre Historique',
    poi: "Point d'Intérêt",
  },
  de: {
    historic: 'Historisches Erbe',
    culture: 'Kultur & Museen',
    religious: 'Religiöses Erbe',
    nature: 'Natur & Freizeit',
    center: 'Historisches Zentrum',
    poi: 'Sehenswürdigkeit',
  },
};

function classifyAttraction(title: string, extract: string, lang: AppLanguage = 'pt'): string {
  const labels = CATEGORY_LABELS[lang] || CATEGORY_LABELS.pt;
  const full = `${title} ${extract}`.toLowerCase();
  if (/castelo|castle|château|schloss|burg|castillo|forte|fortaleza|fortress|muralha|torre|tower|coliseu|colosseum|panteão|pantheon|palácio|palacio|palace|palais|casa de la vall|fórum|forum|ruínas|ruins|monument|denkmal/.test(full)) {
    return labels.historic;
  }
  if (/museu|museum|musée|museo|galeria|gallery|teatro|theatre|theater|moinho|ópera|opera|louvre/.test(full)) {
    return labels.culture;
  }
  if (/igreja|church|église|iglesia|kirche|sé |catedral|cathedral|kathedrale|dom |mosteiro|monastery|convento|capela|chapel|santuário|sanctuary|basílica|basilica|abadia|abbey|abbaye|mosque|temple/.test(full)) {
    return labels.religious;
  }
  if (/parque|park|parc|jardim|garden|jardin|garten|praia|beach|miradouro|viewpoint|rio|river|lago|lake|lagoa|gruta|term|caldea|botanical/.test(full)) {
    return labels.nature;
  }
  if (/praça|praca|square|place |plaza|platz|mercado|market|fonte|fontana|fountain|ponte|bridge|pont |brücke|puente/.test(full)) {
    return labels.center;
  }
  return labels.poi;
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

const FALLBACK_OVERVIEW: Record<AppLanguage, (city: string) => string> = {
  pt: (c) => `${c} é o destino selecionado para esta viagem. Consulte os horários e os pontos de interesse abaixo para organizar cada dia.`,
  en: (c) => `${c} is the selected destination for this trip. Check the schedule and points of interest below to plan each day.`,
  es: (c) => `${c} es el destino seleccionado para este viaje. Consulta los horarios y puntos de interés a continuación para organizar cada día.`,
  fr: (c) => `${c} est la destination choisie pour ce voyage. Consultez les horaires et les points d'intérêt ci-dessous pour organiser chaque journée.`,
  de: (c) => `${c} ist das gewählte Reiseziel. Nutzen Sie die Zeiten und Sehenswürdigkeiten unten, um jeden Tag optimal zu planen.`,
};

export async function fetchCityIntel(city: string, lang: AppLanguage = 'pt'): Promise<CityIntel> {
  const safeLang: AppLanguage = ['pt', 'en', 'es', 'fr', 'de'].includes(lang) ? lang : 'pt';
  const trimmed = city.replace(/[~!@#$%^&*+=<>?]/g, '').trim();
  const cacheKey = `${safeLang}:${normalizeText(trimmed)}`;
  if (intelCache.has(cacheKey)) return intelCache.get(cacheKey)!;

  const geo = await geocodeCity(trimmed, safeLang);
  const canonicalName = geo?.name || trimmed;
  const sources: Array<{ title: string; url: string }> = [];

  let overview = '';
  let gettingAround = '';
  let foodAndDrink = '';

  const wikiHost = `${safeLang}.wikipedia.org`;
  const wvHost = `${safeLang}.wikivoyage.org`;

  // 1. Resumo da cidade + Wikivoyage + Geosearch no idioma escolhido (PT/EN/ES/FR/DE)
  const [sumJson, wvJson, geoListJson, titleSearchJson] = await Promise.all([
    fetch(`https://${wikiHost}/api/rest_v1/page/summary/${encodeURIComponent(canonicalName)}`, {
      headers: UA,
      signal: AbortSignal.timeout(8000),
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null) as Promise<{
      title?: string;
      extract?: string;
      content_urls?: { desktop?: { page?: string } };
    } | null>,

    fetch(
      `https://${wvHost}/w/api.php?action=query&titles=${encodeURIComponent(canonicalName)}&prop=extracts&explaintext=1&redirects=1&format=json`,
      { headers: UA, signal: AbortSignal.timeout(8000) }
    )
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null) as Promise<{
      query?: { pages?: Record<string, { title?: string; missing?: boolean; extract?: string }> };
    } | null>,

    geo
      ? fetch(
          `https://${wikiHost}/w/api.php?action=query&list=geosearch&gscoord=${geo.lat}|${geo.lon}&gsradius=10000&gslimit=50&format=json`,
          { headers: UA, signal: AbortSignal.timeout(8000) }
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null) as Promise<{ query?: { geosearch?: GeoHit[] } } | null>
      : Promise.resolve(null),

    // Pesquisa estrita com `intitle:` para garantir monumentos icónicos da cidade
    fetch(
      `https://${wikiHost}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`intitle:"${canonicalName}"`)}&srlimit=15&format=json`,
      { headers: UA, signal: AbortSignal.timeout(8000) }
    )
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null) as Promise<{ query?: { search?: Array<{ pageid: number; title: string }> } } | null>,
  ]);

  if (sumJson?.extract) {
    overview = sumJson.extract.trim();
    if (sumJson.content_urls?.desktop?.page) {
      sources.push({
        title: `Wikipedia — ${sumJson.title || canonicalName}`,
        url: sumJson.content_urls.desktop.page,
      });
    }
  }

  const wvPage = Object.values(wvJson?.query?.pages || {})[0];
  if (wvPage && !wvPage.missing && wvPage.extract) {
    gettingAround = extractSection(wvPage.extract, WV_GET_AROUND_RE[safeLang]);
    foodAndDrink = extractSection(wvPage.extract, WV_FOOD_RE[safeLang]);
    sources.push({
      title: `Wikivoyage — ${wvPage.title || canonicalName}`,
      url: `https://${wvHost}/wiki/${encodeURIComponent(wvPage.title || canonicalName)}`,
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
      `https://${wikiHost}/w/api.php?action=query&pageids=${ids}&prop=extracts|coordinates|info&inprop=url&exintro=1&explaintext=1&exsentences=3&exlimit=20&format=json`,
      { headers: UA, signal: AbortSignal.timeout(8000) }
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
        category: classifyAttraction(cand.title, extract, safeLang),
        distanceKm: distKm,
        wikiUrl: page?.fullurl,
      });
      if (attractions.length >= 12) break;
    }
  }

  // 4. Se a Wikipédia no idioma pedido tiver poucos artigos (< 6) na área, complementa com Wikipédia EN
  if (attractions.length < 6 && geo && safeLang !== 'en') {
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
          category: classifyAttraction(c.title, extract, safeLang),
          distanceKm: c.distKm,
          wikiUrl: p?.fullurl,
        });
        if (attractions.length >= 10) break;
      }
    }
  }

  const result: CityIntel = {
    cityName: canonicalName,
    overview: overview || FALLBACK_OVERVIEW[safeLang](canonicalName),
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
