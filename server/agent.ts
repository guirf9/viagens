import type {
  GuideAttraction,
  GuideDay,
  GuideItem,
  GuideRequest,
  LodgingOption,
  LodgingSearchRequest,
  LodgingSearchResult,
  SourceLink,
  TransportMode,
  TransportOption,
  TransportSearchResult,
  TripGuide,
  TripQuery,
} from '../src/types/trip.js';
import {
  addDays,
  diffDays,
  formatDatePt,
  formatDayHeading,
  fromMinutes,
  isDateStr,
  isTimeStr,
  toMinutes,
  todayStr,
} from '../src/utils/dates.js';
import { askGeminiJson, geminiConfigured } from './gemini.js';
import { transportLinks } from './links.js';
import { searchLiveTransports } from './liveTransport.js';
import { searchLiveLodging } from './liveLodging.js';
import { fetchCityIntel } from './cityIntel.js';
import { serpApiConfigured } from './serpapi.js';

function tripNights(query: TripQuery): number {
  if (query.dateMode === 'specific' && query.departureDate && query.returnDate) {
    return Math.max(1, diffDays(query.departureDate, query.returnDate));
  }
  return Math.max(1, query.flexibleNights || 4);
}

const MODES: TransportMode[] = ['aviao', 'autocarro', 'comboio', 'ferry', 'outro'];

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v.trim() : fallback;
}

function num(v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.replace(',', '.')) : NaN;
  return Number.isFinite(n) ? n : null;
}

function describeGroup(q: TripQuery): string {
  const parts = [`${q.adults} ${q.adults === 1 ? 'adulto' : 'adultos'}`];
  if (q.children > 0) parts.push(`${q.children} ${q.children === 1 ? 'criança' : 'crianças'} (<12 anos)`);
  return parts.join(' + ');
}

function describeDates(q: TripQuery): string {
  if (q.dateMode === 'specific') {
    return `datas exatas: ida a ${q.departureDate} e regresso a ${q.returnDate}`;
  }
  return `datas flexíveis em ${q.flexibleMonth}, com ${q.flexibleNights} noites`;
}

/* ------------------------------------------------------------------ */
/* TRANSPORTES (LIVE FLIXBUS + RYANAIR + GEMINI SE CONFIGURADO)        */
/* ------------------------------------------------------------------ */

interface RawTransport {
  direction?: string;
  mode?: string;
  provider?: string;
  date?: string;
  departTime?: string;
  arriveDate?: string;
  arriveTime?: string;
  durationLabel?: string;
  stopsLabel?: string;
  priceTotal?: number | string;
  approximate?: boolean;
  notes?: string;
}

function normalizeGeminiTransport(raw: RawTransport[], query: TripQuery): TransportOption[] {
  const out: TransportOption[] = [];
  const today = todayStr();
  raw.forEach((r, i) => {
    const direction = r.direction === 'ida' || r.direction === 'volta' ? r.direction : null;
    const mode = MODES.includes(r.mode as TransportMode) ? (r.mode as TransportMode) : null;
    const price = num(r.priceTotal);
    const provider = str(r.provider);
    if (!direction || !mode || !price || price <= 0 || !provider) return;
    if (!isDateStr(r.date) || r.date <= today) return;
    if (!isTimeStr(r.departTime) || !isTimeStr(r.arriveTime)) return;

    const arriveDate = isDateStr(r.arriveDate) && r.arriveDate >= r.date ? r.arriveDate : r.date;
    const from = direction === 'ida' ? query.origin.trim() : query.destination.trim();
    const to = direction === 'ida' ? query.destination.trim() : query.origin.trim();
    const links = transportLinks({ mode, provider, from, to, date: r.date }, query);

    out.push({
      id: `ai-${direction}-${i}`,
      direction,
      mode,
      provider,
      from,
      to,
      date: r.date,
      departTime: r.departTime,
      arriveDate,
      arriveTime: r.arriveTime,
      durationLabel: str(r.durationLabel, '—'),
      stopsLabel: str(r.stopsLabel, '—'),
      priceTotal: Math.round(price * 100) / 100,
      approximate: r.approximate !== false,
      notes: str(r.notes) || undefined,
      bookingUrl: links.bookingUrl,
      compareUrl: links.compareUrl,
    });
  });
  return out.sort((a, b) => a.priceTotal - b.priceTotal);
}

export class SearchNotFoundError extends Error {
  links: SourceLink[];
  constructor(message: string, links: SourceLink[] = []) {
    super(message);
    this.links = links;
  }
}

export async function searchTransport(query: TripQuery): Promise<TransportSearchResult> {
  const nights = tripNights(query);

  // 1. Pesquisa REAL ao vivo (FlixBus API + Ryanair Fare Finder API + geocodificação real)
  const live = await searchLiveTransports(query);
  const hasLiveOut = live.options.some((o) => o.direction === 'ida');
  const hasLiveIn = live.options.some((o) => o.direction === 'volta');

  if (hasLiveOut && hasLiveIn) {
    const modesFound = Array.from(new Set(live.options.map((o) => o.provider.split(' ')[0]))).join(' e ');
    const ptNote = live.sameCountryPT
      ? ' Também pode consultar horários e bilhetes diretamente na Rede Expressos ou na CP (links abaixo).'
      : '';
    return {
      source: 'online',
      note: `Horários e preços reais obtidos ao vivo em ${modesFound}${live.distanceKm ? ` (${live.distanceKm} km entre ${query.origin} e ${query.destination})` : ''}. Cada opção abre diretamente a pesquisa exata na operadora.${ptNote}`,
      sources: live.sources,
      extraOperators: live.extraOperators,
      nights,
      options: live.options,
    };
  }

  // 2. Se configurado, Gemini com Google Search para rotas sem FlixBus/Ryanair (ex: longo curso)
  if (geminiConfigured()) {
    try {
      const prompt = `Hoje é ${todayStr()}. És um agente de viagens. Usa a Pesquisa Google para encontrar os transportes REAIS MAIS BARATOS entre "${query.origin}" e "${query.destination}" para ${describeGroup(query)}, com ${describeDates(query)}.
ATENÇÃO: Só sugere avião se AMBAS as cidades tiverem aeroporto comercial próximo; caso contrário sugere apenas autocarro (Rede Expressos, FlixBus, ALSA) ou comboio (CP, Renfe, etc.).
Devolve APENAS JSON:
{"options":[{"direction":"ida"|"volta","mode":"aviao"|"autocarro"|"comboio"|"ferry"|"outro","provider":"operadora","date":"YYYY-MM-DD","departTime":"HH:MM","arriveDate":"YYYY-MM-DD","arriveTime":"HH:MM","durationLabel":"ex: 2h 00m","stopsLabel":"Direto","priceTotal":número EUR grupo,"approximate":true|false,"notes":"opcional"}]}`;
      const { data, sources } = await askGeminiJson<{ options?: RawTransport[] }>(prompt, true);
      const aiOptions = normalizeGeminiTransport(data.options || [], query);
      const merged = [...live.options, ...aiOptions].sort((a, b) => a.priceTotal - b.priceTotal);
      if (merged.some((o) => o.direction === 'ida') && merged.some((o) => o.direction === 'volta')) {
        return {
          source: 'online',
          note: 'Opções pesquisadas online pelo agente. Confirme no site da operadora antes de reservar.',
          sources: [...live.sources, ...sources],
          extraOperators: live.extraOperators,
          nights,
          options: merged,
        };
      }
    } catch (err) {
      console.error('Pesquisa Gemini de transportes falhou:', err instanceof Error ? err.message : err);
    }
  }

  // Sem resultados online: nunca inventar estimativas offline
  if (live.options.length > 0) {
    return {
      source: 'online',
      note: `Apenas foram encontrados transportes online para um dos sentidos (${live.options[0].direction}) nestas datas. Experimente ajustar a data de ida ou regresso.`,
      sources: live.sources,
      extraOperators: live.extraOperators,
      nights,
      options: live.options,
    };
  }

  const isIntercontinental = live.distanceKm != null && live.distanceKm >= 2500;
  const hint = live.sameCountryPT
    ? 'A FlixBus ainda poderá não ter bilhetes abertos para esta data — tente outra data ou consulte diretamente a Rede Expressos / CP abaixo.'
    : serpApiConfigured()
      ? 'Não existem tarifas automáticas disponíveis nestas datas exatas para esta rota. Experimente ajustar 1–2 dias nas datas ou consulte diretamente nos links abaixo.'
      : isIntercontinental
        ? 'Para voos intercontinentais com preços ao vivo dentro da app (TAP, Emirates, United, ANA, etc.), configure uma SERPAPI_KEY gratuita (250 pesquisas/mês em serpapi.com) no ficheiro .env. Pode também pesquisar já os voos reais nos links diretos abaixo.'
        : 'Experimente outras datas ou configure SERPAPI_KEY / GEMINI_API_KEY no ficheiro .env para pesquisar companhias adicionais online.';
  throw new SearchNotFoundError(
    `Não foram encontrados transportes automáticos disponíveis entre ${query.origin.trim()} e ${query.destination.trim()} para as datas escolhidas. ${hint}`,
    live.extraOperators
  );
}

/* ------------------------------------------------------------------ */
/* ALOJAMENTO (TOP 6 MAIS BARATOS AO VIVO VIA XOTELO / BOOKING)        */
/* ------------------------------------------------------------------ */

export async function searchLodging(req: LodgingSearchRequest): Promise<LodgingSearchResult> {
  const { query, outbound, inbound } = req;
  const checkIn = outbound.arriveDate;
  const checkOut = inbound.date;
  const nights = Math.max(1, diffDays(checkIn, checkOut));

  // 1. Pesquisa REAL ao vivo dos 6 alojamentos mais baratos com disponibilidade confirmada
  const live = await searchLiveLodging({ query, checkIn, checkOut, nights });

  if (live.livePricesFound && live.options.length > 0) {
    const guests = query.adults + query.children;
    return {
      source: 'online',
      note: `Encontrados os ${live.options.length} alojamentos mais baratos com disponibilidade confirmada para ${formatDatePt(checkIn)} a ${formatDatePt(checkOut)} (${nights} ${nights === 1 ? 'noite' : 'noites'} · ${guests} ${guests === 1 ? 'hóspede' : 'hóspedes'} · ${live.roomsCount} ${live.roomsCount === 1 ? 'quarto' : 'quartos'}), comparando Booking.com, Agoda, Expedia, Hotels.com, Vio e Trip.com.`,
      sources: live.sources,
      extraPlatforms: live.extraPlatforms,
      checkIn,
      checkOut,
      nights,
      roomsCount: live.roomsCount,
      options: live.options,
    };
  }

  throw new Error(
    `Não foram encontrados alojamentos com disponibilidade confirmada online em ${query.destination.trim()} para ${formatDatePt(checkIn)} a ${formatDatePt(checkOut)} (${query.adults + query.children} pessoas). Experimente outras datas ou verifique diretamente no Booking.com / Airbnb.`
  );
}

/* ------------------------------------------------------------------ */
/* GUIA DE VIAGEM DETALHADO (WIKIPEDIA PT + WIKIVOYAGE PT + GEMINI)    */
/* ------------------------------------------------------------------ */

function stationBuffer(mode: TransportMode): { arriveBefore: number; transfer: number; place: string } {
  if (mode === 'aviao') return { arriveBefore: 120, transfer: 60, place: 'aeroporto' };
  if (mode === 'comboio') return { arriveBefore: 20, transfer: 25, place: 'estação de comboios' };
  if (mode === 'autocarro') return { arriveBefore: 25, transfer: 25, place: 'terminal rodoviário' };
  if (mode === 'ferry') return { arriveBefore: 60, transfer: 40, place: 'terminal marítimo' };
  return { arriveBefore: 30, transfer: 30, place: 'ponto de partida' };
}

function transportItem(opt: TransportOption): GuideItem {
  return {
    time: opt.departTime,
    kind: 'transporte',
    title: `Partida: ${opt.from} → ${opt.to} (${opt.provider})`,
    details: `Chegada prevista às ${opt.arriveTime}${opt.arriveDate !== opt.date ? ` do dia ${formatDatePt(opt.arriveDate)}` : ''}. Duração ${opt.durationLabel}, ${opt.stopsLabel}. Preço do grupo: ${opt.priceTotal} EUR.${opt.approximate ? ' Horário aproximado: confirme no bilhete.' : ''}`,
  };
}

export function buildItinerary(
  req: GuideRequest,
  attractions: GuideAttraction[],
  foodHint?: string
): { days: GuideDay[]; warnings: string[] } {
  const { query, outbound, inbound, lodging } = req;
  const city = query.destination.trim();
  const stay = lodging.kind === 'Pesquisa por preço' ? 'alojamento (a reservar)' : lodging.name;
  const warnings: string[] = [];
  const firstDate = outbound.date;
  const lastDate = inbound.arriveDate > inbound.date ? inbound.arriveDate : inbound.date;
  const byDate = new Map<string, GuideItem[]>();
  const push = (date: string, item: GuideItem) => {
    if (!byDate.has(date)) byDate.set(date, []);
    byDate.get(date)!.push(item);
  };

  const windows = new Map<string, { start: number; end: number }>();
  for (let d = firstDate; d <= lastDate; d = addDays(d, 1)) {
    windows.set(d, { start: 9 * 60, end: 22 * 60 });
  }
  for (let d = firstDate; d < outbound.arriveDate; d = addDays(d, 1)) {
    windows.set(d, { start: 0, end: 0 });
  }

  /* ---- Ida ---- */
  const outBuf = stationBuffer(outbound.mode);
  const outDepart = toMinutes(outbound.departTime);
  if (outDepart - outBuf.arriveBefore >= 0) {
    push(outbound.date, {
      time: fromMinutes(outDepart - outBuf.arriveBefore),
      kind: 'transporte',
      title: `Apresentação no ${outBuf.place} (${outbound.from})`,
      details: `Chegar ${outBuf.arriveBefore} min antes da partida. Tenha o bilhete e documento de identificação à mão.`,
    });
  }
  push(outbound.date, transportItem(outbound));
  if (outbound.arriveDate === outbound.date) {
    windows.set(outbound.date, { start: 0, end: 0 });
  }

  /* ---- Chegada e Check-in ---- */
  const arrive = toMinutes(outbound.arriveTime);
  const ready = Math.min(arrive + outBuf.transfer, 23 * 60 + 59);
  const checkIn = toMinutes(lodging.checkInTime);
  push(outbound.arriveDate, {
    time: outbound.arriveTime,
    kind: 'transporte',
    title: `Chegada a ${outbound.to}`,
    details: `${outbound.provider}. Deslocação até ${stay} (cerca de ${outBuf.transfer} min).`,
  });
  if (arrive >= 22 * 60) {
    warnings.push(
      `Chegada tardia a ${city} (${outbound.arriveTime}). Contacte o ${stay} antecipadamente para confirmar check-in tardio ou código de acesso.`
    );
  } else if (arrive < 6 * 60) {
    warnings.push(
      `Chegada de madrugada a ${city} (${outbound.arriveTime}). Como o check-in normal é às ${lodging.checkInTime}, confirme com o ${stay} se pode deixar as malas ou considere reservar também a noite anterior para descansar logo.`
    );
  }
  let arrivalWindowStart: number;
  if (ready >= checkIn) {
    push(outbound.arriveDate, {
      time: fromMinutes(ready),
      kind: 'alojamento',
      title: `Check-in: ${stay}`,
      details: `${lodging.area}. Check-in disponível a partir das ${lodging.checkInTime}. Instale-se e refresque-se antes de sair.`,
    });
    arrivalWindowStart = ready + 30;
  } else {
    push(outbound.arriveDate, {
      time: fromMinutes(ready),
      kind: 'alojamento',
      title: `Deixar bagagem: ${stay}`,
      details: `Chega antes da hora de check-in (${lodging.checkInTime}). Deixe as malas guardadas na receção para começar logo a visitar ${city}.`,
    });
    push(outbound.arriveDate, {
      time: lodging.checkInTime,
      kind: 'alojamento',
      title: `Check-in no quarto: ${stay}`,
      details: `${lodging.area}. A partir das ${lodging.checkInTime} já pode levantar a chave e instalar-se.`,
    });
    arrivalWindowStart = ready + 20;
  }
  windows.set(outbound.arriveDate, { start: arrivalWindowStart, end: 22 * 60 });

  /* ---- Check-out e Regresso ---- */
  const inBuf = stationBuffer(inbound.mode);
  const inDepart = toMinutes(inbound.departTime);
  const checkOut = toMinutes(lodging.checkOutTime);
  const atStation = inDepart - inBuf.arriveBefore;
  const leave = atStation - inBuf.transfer;
  if (leave < 0) {
    warnings.push(
      `O regresso parte muito cedo (${inbound.departTime}). Combine o check-out na véspera com o ${stay}.`
    );
  }
  const checkOutTime = Math.max(0, Math.min(checkOut, leave - 15));
  push(inbound.date, {
    time: fromMinutes(checkOutTime),
    kind: 'alojamento',
    title: `Check-out: ${stay}`,
    details:
      leave - 15 < checkOut
        ? `Check-out antecipado antes de partir (hora limite habitual: ${lodging.checkOutTime}).`
        : `Check-out até às ${lodging.checkOutTime}. Se tiver tempo livre até à partida, peça para guardar a bagagem na receção.`,
  });
  push(inbound.date, {
    time: fromMinutes(Math.max(0, leave)),
    kind: 'transporte',
    title: `Saída para o ${inBuf.place} (${inbound.from})`,
    details: `Deslocação estimada de ${inBuf.transfer} min.`,
  });
  push(inbound.date, {
    time: fromMinutes(Math.max(0, atStation)),
    kind: 'transporte',
    title: `Chegada ao ${inBuf.place}`,
    details: `Antecedência recomendada de ${inBuf.arriveBefore} min antes do embarque.`,
  });
  push(inbound.date, transportItem(inbound));
  push(inbound.arriveDate, {
    time: inbound.arriveTime,
    kind: 'transporte',
    title: `Chegada a ${inbound.to}`,
    details: `${inbound.provider}. Fim da viagem.`,
  });

  const returnWindow = windows.get(inbound.date)!;
  windows.set(inbound.date, {
    start: outbound.arriveDate === inbound.date ? Math.max(returnWindow.start, arrivalWindowStart) : 9 * 60,
    end: Math.max(0, leave - 15),
  });
  if (inbound.arriveDate > inbound.date) windows.set(inbound.arriveDate, { start: 0, end: 0 });

  /* ---- Atividades reais e refeições ---- */
  let attractionIdx = 0;
  const slots: Array<{ t: number; kind: 'atividade' | 'refeicao'; label?: string; need: number }> = [
    { t: 9 * 60 + 30, kind: 'atividade', need: 105 },
    { t: 11 * 60 + 30, kind: 'atividade', need: 75 },
    { t: 13 * 60, kind: 'refeicao', label: 'Almoço', need: 60 },
    { t: 15 * 60, kind: 'atividade', need: 105 },
    { t: 17 * 60 + 15, kind: 'atividade', need: 90 },
    { t: 20 * 60, kind: 'refeicao', label: 'Jantar', need: 60 },
  ];

  for (const [date, win] of windows) {
    if (win.end - win.start < 60) continue;
    for (const slot of slots) {
      if (slot.t < win.start || slot.t + slot.need > win.end) continue;
      if (slot.kind === 'refeicao') {
        push(date, {
          time: fromMinutes(slot.t),
          kind: 'refeicao',
          title: `${slot.label} em ${city}`,
          details:
            foodHint && slot.label === 'Jantar'
              ? foodHint.slice(0, 220)
              : `Experimente a gastronomia regional de ${city} em restaurantes locais fora das artérias mais turísticas.`,
        });
      } else if (attractionIdx < attractions.length) {
        const a = attractions[attractionIdx];
        attractionIdx++;
        const meta = [a.category, a.distanceKm != null ? `${a.distanceKm} km do centro` : null]
          .filter(Boolean)
          .join(' · ');
        push(date, {
          time: fromMinutes(slot.t),
          kind: 'atividade',
          title: a.name,
          details: `${meta ? `[${meta}] ` : ''}${a.description}`,
        });
      }
    }
  }

  const days: GuideDay[] = [];
  let n = 1;
  for (let d = firstDate; d <= lastDate; d = addDays(d, 1)) {
    const items = (byDate.get(d) || []).sort((a, b) => a.time.localeCompare(b.time));
    if (items.length === 0) {
      items.push({ time: '—', kind: 'transporte', title: 'Em trânsito', details: 'Dia de deslocação.' });
    }
    days.push({ date: d, heading: `Dia ${n} — ${formatDayHeading(d)}`, items });
    n++;
  }
  return { days, warnings };
}

function genericTips(req: GuideRequest): string[] {
  const { outbound, inbound, query } = req;
  const tips = [
    'Leve Cartão de Cidadão ou passaporte válido e guarde cópias offline dos bilhetes e da reserva do alojamento.',
    'Confirme sempre os horários de abertura dos monumentos e museus no dia anterior (muitos museus encerram à segunda-feira).',
    'Para poupar nas refeições, procure pratos do dia ao almoço em restaurantes frequentados por locais.',
  ];
  if (outbound.mode === 'aviao' || inbound.mode === 'aviao') {
    tips.push('Voos low-cost: faça o check-in online gratuito antes de ir para o aeroporto e respeite as dimensões da mala de cabine.');
  }
  if (outbound.mode === 'autocarro' || inbound.mode === 'autocarro') {
    tips.push('Autocarro: chegue ao terminal 20–25 min antes para confirmar o cais de embarque (a FlixBus mostra o cais no bilhete/app).');
  }
  if (query.children > 0) {
    tips.push('Com crianças, leve água, pequenos snacks e verifique descontos familiares em museus e transportes locais.');
  }
  return tips;
}

export async function buildGuide(req: GuideRequest): Promise<TripGuide> {
  const { query, outbound, inbound, lodging } = req;
  const city = query.destination.trim();

  // 1. Informação REAL da cidade e pontos turísticos (Wikipédia PT + Wikivoyage PT)
  const intel = await fetchCityIntel(city);
  let attractions: GuideAttraction[] = intel.attractions.map((a) => ({
    name: a.name,
    description: a.description,
    category: a.category,
    distanceKm: a.distanceKm,
  }));
  let cityOverview = intel.overview;
  let gettingAround = intel.gettingAround || undefined;
  let foodAndDrink = intel.foodAndDrink || undefined;
  let tips = genericTips(req);
  let source: TripGuide['source'] = 'online';
  let sourceNote =
    intel.attractions.length > 0
      ? `Guia construído com informação real da Wikipédia/Wikivoyage sobre ${intel.cityName}, cruzado com os horários exatos dos seus transportes e de check-in/check-out.`
      : 'Guia construído com os horários exatos dos seus transportes e de check-in/check-out.';

  // 2. Se GEMINI_API_KEY estiver configurada, enriquece ainda mais com dicas locais e gastronomia
  if (geminiConfigured()) {
    try {
      const prompt = `És um guia de viagens especialista em ${city}. Usa os pontos turísticos reais já recolhidos (${attractions.map((a) => a.name).join(', ')}) e a Pesquisa Google para devolver um guia detalhado em Português de Portugal para ${describeGroup(query)}, durante ${diffDays(outbound.arriveDate, inbound.date)} noites.
Devolve APENAS JSON:
{"overview":"parágrafo rico de 3-4 frases sobre a cidade","gettingAround":"como circular barato na cidade","foodAndDrink":"pratos típicos e zonas para comer bem e barato","attractions":[{"name":"nome real","category":"categoria","description":"2-3 frases detalhadas sobre o que ver, história e dica prática"}],"tips":["dica prática 1"]}`;
      const { data } = await askGeminiJson<{
        overview?: string;
        gettingAround?: string;
        foodAndDrink?: string;
        attractions?: GuideAttraction[];
        tips?: string[];
      }>(prompt, true);
      if (str(data.overview)) cityOverview = str(data.overview);
      if (str(data.gettingAround)) gettingAround = str(data.gettingAround);
      if (str(data.foodAndDrink)) foodAndDrink = str(data.foodAndDrink);
      const aiAttr = (data.attractions || []).filter((a) => str(a.name) && str(a.description));
      if (aiAttr.length >= 4) attractions = aiAttr;
      const aiTips = (data.tips || []).map((t) => str(t)).filter(Boolean);
      if (aiTips.length > 0) tips = [...aiTips.slice(0, 6), ...tips.slice(0, 2)];
      source = 'online';
      sourceNote = `Guia detalhado gerado pelo Agente IA (Gemini + Pesquisa Google + Wikipédia) adaptado aos seus horários exatos em ${intel.cityName}.`;
    } catch (err) {
      console.error('Enriquecimento Gemini do guia falhou:', err instanceof Error ? err.message : err);
    }
  }

  const { days, warnings } = buildItinerary(req, attractions, foodAndDrink);
  const nights = Math.max(1, diffDays(outbound.arriveDate, inbound.date));
  const transportCost = Math.round((outbound.priceTotal + inbound.priceTotal) * 100) / 100;
  const lodgingCost = lodging.priceTotal;
  const totalKnown = Math.round((transportCost + (lodgingCost ?? 0)) * 100) / 100;

  const summaryLines = [
    `Rota: ${query.origin.trim()} → ${intel.cityName} → ${query.origin.trim()}`,
    `Datas: ${formatDatePt(outbound.date)} a ${formatDatePt(inbound.date)} (${nights} ${nights === 1 ? 'noite' : 'noites'} em ${intel.cityName})`,
    `Viajantes: ${describeGroup(query)}`,
    `Ida: ${outbound.provider} (${outbound.from} → ${outbound.to}) · ${outbound.departTime} → ${outbound.arriveTime} · ${outbound.priceTotal} EUR`,
    `Volta: ${inbound.provider} (${inbound.from} → ${inbound.to}) · ${inbound.departTime} → ${inbound.arriveTime} · ${inbound.priceTotal} EUR`,
    `Alojamento: ${lodging.name} (${lodging.area}) · Check-in ${lodging.checkInTime} / Check-out ${lodging.checkOutTime}${lodgingCost != null ? ` · ${lodgingCost} EUR${lodging.providerName ? ` (${lodging.providerName})` : ''}` : ''}`,
    `Custo total estimado: ${totalKnown} EUR${lodgingCost == null ? ' (sem alojamento)' : ''}`,
  ];

  const bookingLinks: SourceLink[] = [
    { title: `Reservar ida — ${outbound.provider} (${outbound.date})`, url: outbound.bookingUrl },
    { title: `Reservar volta — ${inbound.provider} (${inbound.date})`, url: inbound.bookingUrl },
    { title: `Reservar alojamento — ${lodging.name} (Booking.com)`, url: lodging.bookingUrl },
  ];
  if (lodging.directHotelUrl) {
    bookingLinks.push({ title: `Comparar ofertas — ${lodging.name}`, url: lodging.directHotelUrl });
  }

  return {
    title: `Guia de Viagem: ${intel.cityName}`,
    subtitle: `${formatDatePt(outbound.date)} a ${formatDatePt(inbound.date)} · ${describeGroup(query)}`,
    cityOverview,
    gettingAround,
    foodAndDrink,
    summaryLines,
    days,
    attractions,
    tips,
    warnings,
    bookingLinks,
    source,
    sourceNote,
    costs: { transport: transportCost, lodging: lodgingCost },
  };
}
