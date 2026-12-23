import type {
  GuideAttraction,
  GuideDay,
  GuideItem,
  GuideRequest,
  LodgingCityGroup,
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
  toMinutes,
} from '../src/utils/dates.js';
import { searchLiveTransports } from './liveTransport.js';
import { searchLiveCityLodging } from './liveLodging.js';
import { fetchCityIntel } from './cityIntel.js';
import { geocodeCity } from './geo.js';
import { buildContextualExtras } from './affiliates.js';
import { serpApiConfigured } from './serpapi.js';

export class SearchNotFoundError extends Error {
  links: SourceLink[];
  constructor(message: string, links: SourceLink[] = []) {
    super(message);
    this.links = links;
  }
}

function tripNights(query: TripQuery): number {
  if (query.tripType === 'multicity' && query.stops.length >= 2) {
    return query.stops.reduce((s, st) => s + Math.max(1, st.nights || 2), 0);
  }
  if (query.tripType === 'oneway') {
    return Math.max(1, query.stayNights || query.flexibleNights || 3);
  }
  if (query.dateMode === 'specific' && query.departureDate && query.returnDate) {
    return Math.max(1, diffDays(query.departureDate, query.returnDate));
  }
  return Math.max(1, query.flexibleNights || 4);
}

function describeGroup(q: TripQuery): string {
  const parts = [`${q.adults} ${q.adults === 1 ? 'adulto' : 'adultos'}`];
  if (q.children > 0) parts.push(`${q.children} ${q.children === 1 ? 'criança' : 'crianças'} (<12 anos)`);
  return parts.join(' + ');
}

/* ------------------------------------------------------------------ */
/* TRANSPORTES (IDA E VOLTA + MULTIDESTINO, TODAS OPERADORAS ORDENADAS)*/
/* ------------------------------------------------------------------ */

export async function searchTransport(query: TripQuery): Promise<TransportSearchResult> {
  const nights = tripNights(query);
  const live = await searchLiveTransports(query);

  const anyOptions = live.options.length > 0;
  if (anyOptions) {
    const providers = Array.from(
      new Set(
        live.options.map((o) =>
          o.provider
            .replace(/\s*\([^)]*\)/g, '')
            .replace(/\s*-\s*Comboios de Portugal/i, '')
            .trim()
        )
      )
    )
      .slice(0, 8)
      .join(', ');
    const emptyLegs = live.legs.filter((l) => l.options.length === 0);
    const missingNote =
      emptyLegs.length > 0
        ? ` Nota: sem tarifas automáticas na(s) etapa(s) ${emptyLegs.map((l) => `${l.from} → ${l.to}`).join(', ')} — use os links diretos dessas etapas.`
        : '';
    const ptNote = live.sameCountryPT
      ? ' Também pode consultar Rede Expressos ou CP nos links abaixo.'
      : '';

    return {
      source: 'online',
      note: `Consultadas todas as operadoras disponíveis (${providers}) e ordenadas por preço crescente.${missingNote}${ptNote}`,
      sources: live.sources,
      extraOperators: live.extraOperators,
      nights,
      legs: live.legs,
      options: live.options,
    };
  }

  const destLabel =
    query.tripType === 'multicity' && query.stops.length >= 2
      ? query.stops.map((s) => s.city.trim()).join(' → ')
      : query.destination.trim();

  const isIntercontinental = live.distanceKm != null && live.distanceKm >= 2500;
  const hint = live.sameCountryPT
    ? 'A FlixBus ainda poderá não ter bilhetes abertos para esta data — tente outra data ou consulte diretamente a Rede Expressos / CP abaixo.'
    : serpApiConfigured()
      ? 'Não existem tarifas automáticas disponíveis nestas datas exatas para esta rota. Experimente ajustar 1–2 dias nas datas ou consulte diretamente nos links abaixo.'
      : isIntercontinental
        ? 'Para voos intercontinentais com preços ao vivo dentro da app, configure uma SERPAPI_KEY no ficheiro .env. Pode também consultar os links diretos abaixo.'
        : 'Experimente outras datas ou consulte diretamente nos links abaixo.';

  throw new SearchNotFoundError(
    `Não foram encontrados transportes automáticos disponíveis para ${query.origin.trim()} → ${destLabel} nas datas escolhidas. ${hint}`,
    live.extraOperators
  );
}

/* ------------------------------------------------------------------ */
/* ALOJAMENTO (TOP 6 MAIS BARATOS POR CIDADE COM FOTOS E MAPA)         */
/* ------------------------------------------------------------------ */

export function extractCityStays(
  query: TripQuery,
  selectedTransports: TransportOption[]
): Array<{ city: string; checkIn: string; checkOut: string; nights: number }> {
  const ordered = [...selectedTransports].sort((a, b) => a.legIndex - b.legIndex);

  if (query.tripType === 'oneway') {
    const arrLeg = ordered[0];
    if (!arrLeg) return [];
    const nights = Math.max(1, query.stayNights || query.flexibleNights || 3);
    const checkIn = arrLeg.arriveDate;
    const checkOut = addDays(checkIn, nights);
    return [{ city: query.destination.trim(), checkIn, checkOut, nights }];
  }

  const stopCities =
    query.tripType === 'multicity' && query.stops.length >= 2
      ? query.stops.map((s) => s.city.trim()).filter(Boolean)
      : [query.destination.trim()];

  const stays: Array<{ city: string; checkIn: string; checkOut: string; nights: number }> = [];
  for (let i = 0; i < stopCities.length; i++) {
    const arrLeg = ordered[i];
    const depLeg = ordered[i + 1];
    if (!arrLeg || !depLeg) continue;
    const checkIn = arrLeg.arriveDate;
    const checkOut = depLeg.date;
    const nights = Math.max(1, diffDays(checkIn, checkOut));
    stays.push({ city: stopCities[i], checkIn, checkOut, nights });
  }
  return stays;
}

export async function searchLodging(req: LodgingSearchRequest): Promise<LodgingSearchResult> {
  const stays = extractCityStays(req.query, req.selectedTransports);
  if (stays.length === 0) {
    throw new Error('Selecione um transporte para cada etapa antes de pesquisar alojamentos.');
  }

  const bundles = await Promise.all(
    stays.map((st) =>
      searchLiveCityLodging({
        query: req.query,
        city: st.city,
        checkIn: st.checkIn,
        checkOut: st.checkOut,
        nights: st.nights,
      })
    )
  );

  const cities: LodgingCityGroup[] = bundles.map((b) => b.group);
  const emptyCities = cities.filter((c) => c.options.length === 0);
  if (emptyCities.length === cities.length) {
    throw new Error(
      `Não foram encontrados alojamentos com disponibilidade confirmada online em ${emptyCities.map((c) => c.city).join(', ')} para as datas escolhidas. Experimente outras datas.`
    );
  }

  const sourceMap = new Map<string, SourceLink>();
  for (const b of bundles) {
    for (const s of b.sources) sourceMap.set(s.url, s);
  }

  const guests = req.query.adults + req.query.children;
  const roomsCount = bundles[0]?.roomsCount || Math.max(1, Math.ceil(guests / 2));

  return {
    source: 'online',
    note: `Top 6 alojamentos mais baratos com disponibilidade confirmada${cities.length > 1 ? ` em cada uma das ${cities.length} cidades` : ` em ${cities[0].city}`} (${guests} ${guests === 1 ? 'hóspede' : 'hóspedes'} · ${roomsCount} ${roomsCount === 1 ? 'quarto' : 'quartos'}), com fotografias, mapa interativo e comparação entre Booking.com, Google Hotels, Agoda, Expedia e Vio.`,
    sources: Array.from(sourceMap.values()),
    roomsCount,
    cities,
  };
}

/* ------------------------------------------------------------------ */
/* GUIA DE VIAGEM DETALHADO (IDA E VOLTA + MULTIDESTINO)               */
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
    details: `Chegada prevista às ${opt.arriveTime}${opt.arriveDate !== opt.date ? ` do dia ${formatDatePt(opt.arriveDate)}` : ''}. Duração ${opt.durationLabel}, ${opt.stopsLabel}. Preço do grupo: ${opt.priceTotal} EUR.`,
  };
}

export async function buildGuide(req: GuideRequest): Promise<TripGuide> {
  const transports = [...req.selectedTransports].sort((a, b) => a.legIndex - b.legIndex);
  const stays = extractCityStays(req.query, transports);
  const lodgings = req.selectedLodgings;

  // Recolhe informação turística real e país/coordenadas de CADA cidade visitada em paralelo
  const [intels, cityGeos] = await Promise.all([
    Promise.all(stays.map((st) => fetchCityIntel(st.city))),
    Promise.all(stays.map((st) => geocodeCity(st.city))),
  ]);

  const isOneWay = req.query.tripType === 'oneway';
  const firstDate = transports[0].date;
  const lastLeg = transports[transports.length - 1];
  const lastStay = stays[stays.length - 1];
  const lastDate = isOneWay
    ? lastStay?.checkOut || addDays(firstDate, 3)
    : lastLeg.arriveDate > lastLeg.date
      ? lastLeg.arriveDate
      : lastLeg.date;

  const byDate = new Map<string, GuideItem[]>();
  const dayCity = new Map<string, string>();
  const windows = new Map<string, { start: number; end: number; city: string }>();
  const warnings: string[] = [];

  const push = (date: string, item: GuideItem) => {
    if (!byDate.has(date)) byDate.set(date, []);
    byDate.get(date)!.push(item);
  };

  // Mapeia cada dia para a sua cidade e janela livre inicial
  for (let i = 0; i < stays.length; i++) {
    const st = stays[i];
    for (let d = st.checkIn; d <= st.checkOut; d = addDays(d, 1)) {
      dayCity.set(d, intels[i].cityName);
      if (!windows.has(d)) {
        windows.set(d, { start: 9 * 60, end: 22 * 60, city: intels[i].cityName });
      }
    }
  }

  // Insere todos os transportes (ida, intercidades e volta) e respetivos check-in / check-out
  for (let i = 0; i < transports.length; i++) {
    const leg = transports[i];
    const buf = stationBuffer(leg.mode);
    const depMin = toMinutes(leg.departTime);
    const arrMin = toMinutes(leg.arriveTime);
    const isFirst = i === 0;
    const isLast = !isOneWay && i === transports.length - 1;

    // Se está a sair de uma cidade visitada (intercidades ou regresso) -> Check-out antes de sair
    if (i > 0) {
      const prevLodging = lodgings[i - 1] || lodgings[0];
      const checkOutMin = toMinutes(prevLodging.checkOutTime);
      const atStation = depMin - buf.arriveBefore;
      const leave = atStation - buf.transfer;

      if (leave < 0) {
        warnings.push(
          `A partida de ${leg.from} é muito cedo (${leg.departTime}). Combine o check-out na véspera com ${prevLodging.name}.`
        );
      }

      const coTime = Math.max(0, Math.min(checkOutMin, leave - 15));
      push(leg.date, {
        time: fromMinutes(coTime),
        kind: 'alojamento',
        title: `Check-out: ${prevLodging.name} (${stays[i - 1]?.city || leg.from})`,
        details:
          leave - 15 < checkOutMin
            ? `Check-out antecipado antes da partida (limite habitual: ${prevLodging.checkOutTime}).`
            : `Check-out até às ${prevLodging.checkOutTime}. Pode deixar a bagagem na receção até à hora de sair.`,
      });
      push(leg.date, {
        time: fromMinutes(Math.max(0, leave)),
        kind: 'transporte',
        title: `Saída para o ${buf.place} (${leg.from})`,
        details: `Deslocação estimada de ${buf.transfer} min.`,
      });
      push(leg.date, {
        time: fromMinutes(Math.max(0, atStation)),
        kind: 'transporte',
        title: `Apresentação no ${buf.place}`,
        details: `Antecedência recomendada de ${buf.arriveBefore} min.`,
      });

      const w = windows.get(leg.date);
      if (w) w.end = Math.max(0, Math.min(w.end, leave - 15));
    } else if (depMin - buf.arriveBefore >= 0) {
      push(leg.date, {
        time: fromMinutes(depMin - buf.arriveBefore),
        kind: 'transporte',
        title: `Apresentação no ${buf.place} (${leg.from})`,
        details: `Chegar ${buf.arriveBefore} min antes da partida. Tenha o bilhete e documento de identificação à mão.`,
      });
      if (isFirst && leg.arriveDate === leg.date) {
        windows.set(leg.date, { start: 0, end: 0, city: intels[0]?.cityName || req.query.destination });
      }
    }

    if (leg.segments && leg.segments.length >= 2) {
      const isSeparateTickets = leg.segments.some((s) => s.priceTotal > 0);
      for (let sIdx = 0; sIdx < leg.segments.length; sIdx++) {
        const s = leg.segments[sIdx];
        const priceBit = s.priceTotal > 0 ? ` Bilhete ${sIdx + 1}: ${s.priceTotal} EUR.` : '';
        push(s.date, {
          time: s.departTime,
          kind: 'transporte',
          title: `Voo ${sIdx + 1}: ${s.from} → ${s.to} (${s.provider}${s.flightNumber ? ` ${s.flightNumber}` : ''})`,
          details: `Chegada prevista às ${s.arriveTime}${s.arriveDate !== s.date ? ` (${formatDatePt(s.arriveDate)})` : ''}.${priceBit}`,
        });
        const nextSeg = leg.segments[sIdx + 1];
        if (nextSeg) {
          push(s.arriveDate, {
            time: s.arriveTime,
            kind: isSeparateTickets ? 'aviso' : 'transporte',
            title: isSeparateTickets ? `Escala (self-transfer) em ${s.to}` : `Escala em ${s.to}`,
            details: isSeparateTickets
              ? `Bilhetes separados (${s.provider} + ${nextSeg.provider}). Passe pela segurança/portão para embarcar no Voo ${sIdx + 2} às ${nextSeg.departTime}${nextSeg.date !== s.arriveDate ? ` de ${formatDatePt(nextSeg.date)}` : ''}.`
              : `Ligação para o Voo ${sIdx + 2} (${nextSeg.provider}) às ${nextSeg.departTime}${nextSeg.date !== s.arriveDate ? ` de ${formatDatePt(nextSeg.date)}` : ''}.`,
          });
        }
      }
      if (isSeparateTickets) {
        const providersLabel = Array.from(new Set(leg.segments.map((s) => s.provider))).join(' + ');
        warnings.push(
          `Ligação self-transfer com ${leg.segments.length} voos separados (${providersLabel}: ${leg.segments[0].from} → ${leg.segments[0].to} → ${leg.segments[leg.segments.length - 1].to}): reserve cada bilhete individualmente e faça check-in online em todos os voos.`
        );
      }
    } else {
      push(leg.date, transportItem(leg));
    }

    // Se está a chegar a uma cidade do roteiro -> Chegada + Check-in
    if (!isLast && stays[i]) {
      const nextLodging = lodgings[i] || lodgings[lodgings.length - 1];
      const cityLabel = intels[i]?.cityName || stays[i].city;
      const ready = Math.min(arrMin + buf.transfer, 23 * 60 + 59);
      const checkInMin = toMinutes(nextLodging.checkInTime);

      push(leg.arriveDate, {
        time: leg.arriveTime,
        kind: 'transporte',
        title: `Chegada a ${cityLabel} (${leg.to})`,
        details: `${leg.provider}. Deslocação até ${nextLodging.name} (cerca de ${buf.transfer} min).`,
      });

      if (arrMin >= 22 * 60) {
        warnings.push(
          `Chegada tardia a ${cityLabel} (${leg.arriveTime}). Contacte ${nextLodging.name} para confirmar check-in tardio.`
        );
      } else if (arrMin < 6 * 60) {
        warnings.push(
          `Chegada de madrugada a ${cityLabel} (${leg.arriveTime}). Como o check-in normal é às ${nextLodging.checkInTime}, confirme guarda de malas ou reserva da noite anterior com ${nextLodging.name}.`
        );
      }

      let windowStart: number;
      if (ready >= checkInMin) {
        push(leg.arriveDate, {
          time: fromMinutes(ready),
          kind: 'alojamento',
          title: `Check-in: ${nextLodging.name} (${cityLabel})`,
          details: `${nextLodging.area}. Check-in a partir das ${nextLodging.checkInTime}.`,
        });
        windowStart = ready + 30;
      } else {
        push(leg.arriveDate, {
          time: fromMinutes(ready),
          kind: 'alojamento',
          title: `Deixar bagagem: ${nextLodging.name} (${cityLabel})`,
          details: `Chega antes da hora de check-in (${nextLodging.checkInTime}). Deixe as malas na receção para começar logo a visitar ${cityLabel}.`,
        });
        push(leg.arriveDate, {
          time: nextLodging.checkInTime,
          kind: 'alojamento',
          title: `Check-in no quarto: ${nextLodging.name}`,
          details: `${nextLodging.area}. A partir das ${nextLodging.checkInTime} já pode levantar a chave.`,
        });
        windowStart = ready + 20;
      }

      // Em dias intercidades (chegada a uma nova cidade), abre janela livre para o resto do dia na nova cidade
      windows.set(leg.arriveDate, { start: windowStart, end: 22 * 60, city: cityLabel });
    } else if (isLast) {
      push(leg.arriveDate, {
        time: leg.arriveTime,
        kind: 'transporte',
        title: `Chegada a ${leg.to}`,
        details: `${leg.provider}. Fim da viagem.`,
      });
      if (leg.arriveDate > leg.date) {
        windows.set(leg.arriveDate, { start: 0, end: 0, city: req.query.origin });
      }
    }
  }

  // Em viagem apenas de ida, adiciona o check-out no último dia da estadia
  if (isOneWay && lastStay && lodgings[0]) {
    const coLodging = lodgings[0];
    push(lastStay.checkOut, {
      time: coLodging.checkOutTime,
      kind: 'alojamento',
      title: `Check-out: ${coLodging.name} (${lastStay.city})`,
      details: `Check-out até às ${coLodging.checkOutTime}. Fim da estadia planeada (viagem apenas de ida).`,
    });
  }

  // Distribui atrações reais de cada cidade pelos dias passados nessa cidade
  const attrCursors = new Map<string, number>();
  const attrByCity = new Map<string, GuideAttraction[]>();
  const foodByCity = new Map<string, string>();
  const allAttractions: GuideAttraction[] = [];

  for (const intel of intels) {
    const tagged = intel.attractions.map((a) => ({
      city: intel.cityName,
      name: a.name,
      description: a.description,
      category: a.category,
      distanceKm: a.distanceKm,
    }));
    attrByCity.set(intel.cityName, tagged);
    attrCursors.set(intel.cityName, 0);
    if (intel.foodAndDrink) foodByCity.set(intel.cityName, intel.foodAndDrink);
    allAttractions.push(...tagged);
  }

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
    const cityAttrs = attrByCity.get(win.city) || [];
    for (const slot of slots) {
      if (slot.t < win.start || slot.t + slot.need > win.end) continue;
      if (slot.kind === 'refeicao') {
        const foodHint = foodByCity.get(win.city);
        push(date, {
          time: fromMinutes(slot.t),
          kind: 'refeicao',
          title: `${slot.label} em ${win.city}`,
          details:
            foodHint && slot.label === 'Jantar'
              ? foodHint.slice(0, 220)
              : `Experimente a gastronomia local de ${win.city} em restaurantes frequentados por locais.`,
        });
      } else {
        const idx = attrCursors.get(win.city) || 0;
        if (idx < cityAttrs.length) {
          const a = cityAttrs[idx];
          attrCursors.set(win.city, idx + 1);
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
  }

  const days: GuideDay[] = [];
  let n = 1;
  for (let d = firstDate; d <= lastDate; d = addDays(d, 1)) {
    const items = (byDate.get(d) || []).sort((a, b) => a.time.localeCompare(b.time));
    const cName = dayCity.get(d);
    if (items.length === 0) {
      items.push({ time: '—', kind: 'transporte', title: 'Em trânsito', details: 'Dia de deslocação.' });
    }
    days.push({
      date: d,
      city: cName,
      heading: `Dia ${n}${cName ? ` (${cName})` : ''} — ${formatDayHeading(d)}`,
      items,
    });
    n++;
  }

  const transportCost = Math.round(transports.reduce((s, t) => s + t.priceTotal, 0) * 100) / 100;
  const knownLodging = lodgings.every((l) => l.priceTotal != null)
    ? Math.round(lodgings.reduce((s, l) => s + (l.priceTotal ?? 0), 0) * 100) / 100
    : null;
  const totalKnown = Math.round((transportCost + (knownLodging ?? 0)) * 100) / 100;
  const totalNights = stays.reduce((s, st) => s + st.nights, 0);
  const routeCities = intels.map((x) => x.cityName);
  const routeLabel = isOneWay
    ? `${req.query.origin.trim()} → ${routeCities[0]} (Apenas ida)`
    : `${req.query.origin.trim()} → ${routeCities.join(' → ')} → ${req.query.origin.trim()}`;

  const summaryLines = [
    `Rota: ${routeLabel}`,
    `Datas: ${formatDatePt(firstDate)} a ${formatDatePt(lastDate)} (${totalNights} ${totalNights === 1 ? 'noite' : 'noites'})`,
    `Viajantes: ${describeGroup(req.query)}`,
    ...transports.flatMap((t, idx) =>
      t.segments && t.segments.length >= 2
        ? t.segments.map(
            (s, sIdx) =>
              `Transporte ${idx + 1}.${sIdx + 1}: ${s.provider}${s.flightNumber ? ` ${s.flightNumber}` : ''} (${s.from} → ${s.to}) · ${formatDatePt(s.date)} ${s.departTime}→${s.arriveTime}${s.priceTotal > 0 ? ` · ${s.priceTotal} EUR` : ''}`
          )
        : [
            `Transporte ${idx + 1}: ${t.provider} (${t.from} → ${t.to}) · ${formatDatePt(t.date)} ${t.departTime}→${t.arriveTime} · ${t.priceTotal} EUR`,
          ]
    ),
    ...lodgings.map(
      (l) =>
        `Alojamento (${l.city}): ${l.name} · Check-in ${l.checkInTime} / Check-out ${l.checkOutTime}${l.priceTotal != null ? ` · ${l.priceTotal} EUR` : ''}`
    ),
    `Custo total estimado: ${totalKnown} EUR`,
  ];

  const bookingLinks: SourceLink[] = [
    ...transports.flatMap((t, idx) =>
      t.segments && t.segments.length >= 2 && t.segments.some((s) => s.priceTotal > 0)
        ? t.segments.map((s, sIdx) => ({
            title: `Transporte ${idx + 1} · Voo ${sIdx + 1} — ${s.provider} (${s.from.split('(')[0].trim()} → ${s.to.split('(')[0].trim()}, ${s.date})`,
            url: s.bookingUrl,
          }))
        : [
            {
              title: `Transporte ${idx + 1} — ${t.provider} (${t.date})`,
              url: t.bookingUrl,
            },
          ]
    ),
    ...lodgings.map((l) => ({
      title: `Alojamento (${l.city}) — ${l.name}`,
      url: l.bookingUrl,
    })),
  ];

  const tips = [
    'Leve Cartão de Cidadão ou passaporte válido e guarde cópias dos bilhetes e reservas no telemóvel.',
    'Confirme os horários de abertura dos monumentos e museus no dia anterior.',
    'Em viagens com várias etapas, guarde margem entre check-out e embarque e use a guarda de bagagem do hotel.',
  ];
  if (transports.some((t) => t.mode === 'aviao')) {
    tips.push('Voos: faça check-in online gratuito antes de ir para o aeroporto e respeite as medidas da mala de cabine.');
  }
  if (transports.some((t) => t.mode === 'autocarro')) {
    tips.push('Autocarro: chegue ao terminal 20–25 min antes para confirmar o cais de embarque.');
  }

  const extras = buildContextualExtras({
    cities: intels.map((intel, idx) => ({
      name: intel.cityName,
      countryCode: cityGeos[idx]?.countryCode,
      country: cityGeos[idx]?.country,
    })),
    transports,
  });

  return {
    title:
      routeCities.length > 1
        ? `Guia Multidestino: ${routeCities.join(' + ')}`
        : `Guia de Viagem: ${routeCities[0]}`,
    subtitle: `${formatDatePt(firstDate)} a ${formatDatePt(lastDate)} · ${describeGroup(req.query)}`,
    cityOverview: intels.map((i) => `${routeCities.length > 1 ? `${i.cityName}: ` : ''}${i.overview}`).join('\n\n'),
    gettingAround: intels.map((i) => i.gettingAround).filter(Boolean).join(' ') || undefined,
    foodAndDrink: intels.map((i) => i.foodAndDrink).filter(Boolean).join(' ') || undefined,
    summaryLines,
    days,
    attractions: allAttractions,
    extras,
    tips,
    warnings,
    bookingLinks,
    source: 'online',
    sourceNote: `Guia gerado pela FairTryp (fairtryp.com) com informação real da Wikipédia/Wikivoyage para ${routeCities.join(', ')}, sincronizado com todos os seus transportes e horários de check-in/check-out.`,
    costs: { transport: transportCost, lodging: knownLodging },
  };
}
