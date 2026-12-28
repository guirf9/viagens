import type {
  AppLanguage,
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
  formatDateLocale,
  formatDayHeadingLocale,
  fromMinutes,
  isDateStr,
  resolveFlexibleMonthBounds,
  toMinutes,
  todayStr,
} from '../src/utils/dates.js';
import { localizeDynamicText } from '../src/utils/localizeDynamic.js';
import { classifyQueryTravelers } from '../src/utils/travelers.js';
import { searchLiveTransports } from './liveTransport.js';
import { searchLiveCityLodging } from './liveLodging.js';
import { fetchCityIntel } from './cityIntel.js';
import { geocodeCity } from './geo.js';
import { buildContextualExtras } from './affiliates.js';
import { safeLang, serverT } from './i18n.js';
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
    const raw =
      query.stayNights != null
        ? query.stayNights
        : query.dateMode === 'flexible' && Number.isFinite(query.flexibleNights)
          ? query.flexibleNights
          : 3;
    return Math.max(0, raw);
  }
  if (query.dateMode === 'specific' && query.departureDate && query.returnDate) {
    return Math.max(0, diffDays(query.departureDate, query.returnDate));
  }
  return Math.max(0, Number.isFinite(query.flexibleNights) ? query.flexibleNights : 4);
}

interface GuideI18nStrings {
  adult: [string, string];
  child: [string, string];
  under12: string;
  night: [string, string];
  oneWayTag: string;
  places: Record<TransportMode, string>;
  departureTitle: (from: string, to: string, prov: string) => string;
  departureDetails: (arrTime: string, nextDay: string, dur: string, stops: string, price: number) => string;
  flightWord: string;
  ticketWord: string;
  expectedArrival: (t: string, nextDay: string) => string;
  layoverSelfTitle: (place: string) => string;
  layoverTitle: (place: string) => string;
  layoverSelfDesc: (p1: string, p2: string, n: number, dep: string, nextDay: string) => string;
  layoverStdDesc: (n: number, p2: string, dep: string, nextDay: string) => string;
  selfTransferWarn: (count: number, providers: string, from: string, mid: string, to: string) => string;
  earlyDepWarn: (from: string, dep: string, hotel: string) => string;
  checkOutEarly: (limit: string) => string;
  checkOutNormal: (limit: string) => string;
  headToPlace: (place: string, from: string) => string;
  transferEst: (min: number) => string;
  checkInStation: (place: string, from?: string) => string;
  arriveBeforeDetail: (min: number, first?: boolean) => string;
  arrivalTitle: (city: string, to: string) => string;
  arrivalDetails: (prov: string, hotel: string, min: number) => string;
  lateArrivalWarn: (city: string, arr: string, hotel: string) => string;
  earlyArrivalWarn: (city: string, arr: string, checkIn: string, hotel: string) => string;
  checkInFrom: (area: string, checkIn: string) => string;
  dropLuggageTitle: (hotel: string, city: string) => string;
  dropLuggageDesc: (checkIn: string, city: string) => string;
  roomCheckInTitle: (hotel: string) => string;
  roomCheckInDesc: (area: string, checkIn: string) => string;
  homeArrivalTitle: (to: string) => string;
  endOfTrip: (prov: string) => string;
  oneWayCheckOutDesc: (checkOut: string) => string;
  lunch: string;
  dinner: string;
  mealIn: (meal: string, city: string) => string;
  mealFallback: (city: string) => string;
  kmFromCenter: string;
  inTransit: string;
  travelDay: string;
  dayWord: string;
  routePrefix: string;
  datesRange: (a: string, b: string, n: number, nWord: string) => string;
  travelersPrefix: string;
  transportWord: string;
  lodgingWord: string;
  estimatedTotal: (total: number) => string;
  guideMultiTitle: (cities: string) => string;
  guideSingleTitle: (city: string) => string;
  subtitleRange: (a: string, b: string, group: string) => string;
  sourceNote: (cities: string) => string;
  tips: string[];
  flightTip: string;
  busTip: string;
}

const GUIDE_STRINGS: Record<AppLanguage, GuideI18nStrings> = {
  pt: {
    adult: ['adulto', 'adultos'],
    child: ['criança', 'crianças'],
    under12: '(<12 anos)',
    night: ['noite', 'noites'],
    oneWayTag: 'Apenas ida',
    places: { aviao: 'aeroporto', comboio: 'estação de comboios', autocarro: 'terminal rodoviário', ferry: 'terminal marítimo', outro: 'ponto de partida' },
    departureTitle: (f, t, p) => `Partida: ${f} → ${t} (${p})`,
    departureDetails: (arr, nd, dur, stops, price) => `Chegada prevista às ${arr}${nd}. Duração ${dur}, ${stops}. Preço do grupo: ${price} EUR.`,
    flightWord: 'Voo',
    ticketWord: 'Bilhete',
    expectedArrival: (t, nd) => `Chegada prevista às ${t}${nd}.`,
    layoverSelfTitle: (p) => `Escala (self-transfer) em ${p}`,
    layoverTitle: (p) => `Escala em ${p}`,
    layoverSelfDesc: (p1, p2, n, dep, nd) => `Bilhetes separados (${p1} + ${p2}). Passe pela segurança/portão para embarcar no Voo ${n} às ${dep}${nd}.`,
    layoverStdDesc: (n, p2, dep, nd) => `Ligação para o Voo ${n} (${p2}) às ${dep}${nd}.`,
    selfTransferWarn: (c, p, f, m, t) => `Ligação self-transfer com ${c} voos separados (${p}: ${f} → ${m} → ${t}): reserve cada bilhete individualmente e faça check-in online em todos os voos.`,
    earlyDepWarn: (f, d, h) => `A partida de ${f} é muito cedo (${d}). Combine o check-out na véspera com ${h}.`,
    checkOutEarly: (l) => `Check-out antecipado antes da partida (limite habitual: ${l}).`,
    checkOutNormal: (l) => `Check-out até às ${l}. Pode deixar a bagagem na receção até à hora de sair.`,
    headToPlace: (pl, f) => `Saída para o ${pl} (${f})`,
    transferEst: (m) => `Deslocação estimada de ${m} min.`,
    checkInStation: (pl, f) => `Apresentação no ${pl}${f ? ` (${f})` : ''}`,
    arriveBeforeDetail: (m, first) => first ? `Chegar ${m} min antes da partida. Tenha o bilhete e documento de identificação à mão.` : `Antecedência recomendada de ${m} min.`,
    arrivalTitle: (c, t) => `Chegada a ${c} (${t})`,
    arrivalDetails: (p, h, m) => `${p}. Deslocação até ${h} (cerca de ${m} min).`,
    lateArrivalWarn: (c, a, h) => `Chegada tardia a ${c} (${a}). Contacte ${h} para confirmar check-in tardio.`,
    earlyArrivalWarn: (c, a, ci, h) => `Chegada de madrugada a ${c} (${a}). Como o check-in normal é às ${ci}, confirme guarda de malas ou reserva da noite anterior com ${h}.`,
    checkInFrom: (area, ci) => `${area}. Check-in a partir das ${ci}.`,
    dropLuggageTitle: (h, c) => `Deixar bagagem: ${h} (${c})`,
    dropLuggageDesc: (ci, c) => `Chega antes da hora de check-in (${ci}). Deixe as malas na receção para começar logo a visitar ${c}.`,
    roomCheckInTitle: (h) => `Check-in no quarto: ${h}`,
    roomCheckInDesc: (area, ci) => `${area}. A partir das ${ci} já pode levantar a chave.`,
    homeArrivalTitle: (t) => `Chegada a ${t}`,
    endOfTrip: (p) => `${p}. Fim da viagem.`,
    oneWayCheckOutDesc: (co) => `Check-out até às ${co}. Fim da estadia planeada (viagem apenas de ida).`,
    lunch: 'Almoço',
    dinner: 'Jantar',
    mealIn: (m, c) => `${m} em ${c}`,
    mealFallback: (c) => `Experimente a gastronomia local de ${c} em restaurantes frequentados por locais.`,
    kmFromCenter: 'km do centro',
    inTransit: 'Em trânsito',
    travelDay: 'Dia de deslocação.',
    dayWord: 'Dia',
    routePrefix: 'Rota',
    datesRange: (a, b, n, nw) => `Datas: ${a} a ${b} (${n} ${nw})`,
    travelersPrefix: 'Viajantes',
    transportWord: 'Transporte',
    lodgingWord: 'Alojamento',
    estimatedTotal: (t) => `Custo total estimado: ${t} EUR`,
    guideMultiTitle: (c) => `Guia Multidestino: ${c}`,
    guideSingleTitle: (c) => `Guia de Viagem: ${c}`,
    subtitleRange: (a, b, g) => `${a} a ${b} · ${g}`,
    sourceNote: (c) => `Guia gerado pela FairTryp (fairtryp.com) com informação real da Wikipédia/Wikivoyage para ${c}, sincronizado com todos os seus transportes e horários de check-in/check-out.`,
    tips: [
      'Leve Cartão de Cidadão ou passaporte válido e guarde cópias dos bilhetes e reservas no telemóvel.',
      'Confirme os horários de abertura dos monumentos e museus no dia anterior.',
      'Em viagens com várias etapas, guarde margem entre check-out e embarque e use a guarda de bagagem do hotel.',
    ],
    flightTip: 'Voos: faça check-in online gratuito antes de ir para o aeroporto e respeite as medidas da mala de cabine.',
    busTip: 'Autocarro: chegue ao terminal 20–25 min antes para confirmar o cais de embarque.',
  },
  en: {
    adult: ['adult', 'adults'],
    child: ['child', 'children'],
    under12: '(<12 yrs)',
    night: ['night', 'nights'],
    oneWayTag: 'One-way',
    places: { aviao: 'airport', comboio: 'train station', autocarro: 'bus terminal', ferry: 'ferry terminal', outro: 'departure point' },
    departureTitle: (f, t, p) => `Departure: ${f} → ${t} (${p})`,
    departureDetails: (arr, nd, dur, stops, price) => `Expected arrival at ${arr}${nd}. Duration ${dur}, ${stops}. Group price: ${price} EUR.`,
    flightWord: 'Flight',
    ticketWord: 'Ticket',
    expectedArrival: (t, nd) => `Expected arrival at ${t}${nd}.`,
    layoverSelfTitle: (p) => `Self-transfer layover in ${p}`,
    layoverTitle: (p) => `Layover in ${p}`,
    layoverSelfDesc: (p1, p2, n, dep, nd) => `Separate tickets (${p1} + ${p2}). Clear security/gate to board Flight ${n} at ${dep}${nd}.`,
    layoverStdDesc: (n, p2, dep, nd) => `Connection to Flight ${n} (${p2}) at ${dep}${nd}.`,
    selfTransferWarn: (c, p, f, m, t) => `Self-transfer with ${c} separate flights (${p}: ${f} → ${m} → ${t}): book each ticket individually and check in online for all flights.`,
    earlyDepWarn: (f, d, h) => `Departure from ${f} is very early (${d}). Arrange check-out the evening before with ${h}.`,
    checkOutEarly: (l) => `Early check-out before departure (standard limit: ${l}).`,
    checkOutNormal: (l) => `Check-out by ${l}. You can leave your luggage at reception until departure.`,
    headToPlace: (pl, f) => `Head to the ${pl} (${f})`,
    transferEst: (m) => `Estimated transfer time: ${m} min.`,
    checkInStation: (pl, f) => `Arrive at the ${pl}${f ? ` (${f})` : ''}`,
    arriveBeforeDetail: (m, first) => first ? `Arrive ${m} min before departure. Keep your ticket and ID ready.` : `Recommended arrival buffer: ${m} min.`,
    arrivalTitle: (c, t) => `Arrival in ${c} (${t})`,
    arrivalDetails: (p, h, m) => `${p}. Transfer to ${h} (about ${m} min).`,
    lateArrivalWarn: (c, a, h) => `Late arrival in ${c} (${a}). Contact ${h} to confirm late check-in.`,
    earlyArrivalWarn: (c, a, ci, h) => `Early-morning arrival in ${c} (${a}). Since standard check-in is at ${ci}, confirm luggage storage or an extra night with ${h}.`,
    checkInFrom: (area, ci) => `${area}. Check-in from ${ci}.`,
    dropLuggageTitle: (h, c) => `Drop off luggage: ${h} (${c})`,
    dropLuggageDesc: (ci, c) => `Arriving before check-in (${ci}). Leave bags at reception and start exploring ${c}.`,
    roomCheckInTitle: (h) => `Room check-in: ${h}`,
    roomCheckInDesc: (area, ci) => `${area}. Keys available from ${ci}.`,
    homeArrivalTitle: (t) => `Arrival in ${t}`,
    endOfTrip: (p) => `${p}. End of trip.`,
    oneWayCheckOutDesc: (co) => `Check-out by ${co}. End of planned stay (one-way trip).`,
    lunch: 'Lunch',
    dinner: 'Dinner',
    mealIn: (m, c) => `${m} in ${c}`,
    mealFallback: (c) => `Enjoy local cuisine in ${c} at neighborhood restaurants.`,
    kmFromCenter: 'km from center',
    inTransit: 'In transit',
    travelDay: 'Travel day.',
    dayWord: 'Day',
    routePrefix: 'Route',
    datesRange: (a, b, n, nw) => `Dates: ${a} to ${b} (${n} ${nw})`,
    travelersPrefix: 'Travelers',
    transportWord: 'Transport',
    lodgingWord: 'Accommodation',
    estimatedTotal: (t) => `Estimated total cost: ${t} EUR`,
    guideMultiTitle: (c) => `Multi-City Guide: ${c}`,
    guideSingleTitle: (c) => `Travel Guide: ${c}`,
    subtitleRange: (a, b, g) => `${a} to ${b} · ${g}`,
    sourceNote: (c) => `Guide generated by FairTryp (fairtryp.com) with live Wikipedia/Wikivoyage data for ${c}, synced with your transport and check-in/check-out times.`,
    tips: [
      'Bring a valid ID card or passport and save offline copies of all tickets and bookings on your phone.',
      'Double-check opening hours for museums and monuments the day before visiting.',
      'On multi-leg trips, allow buffer time between check-out and boarding and use hotel luggage storage.',
    ],
    flightTip: 'Flights: complete free online check-in before heading to the airport and respect cabin bag dimensions.',
    busTip: 'Bus: arrive at the terminal 20–25 min early to confirm your boarding platform.',
  },
  es: {
    adult: ['adulto', 'adultos'],
    child: ['niño', 'niños'],
    under12: '(<12 años)',
    night: ['noche', 'noches'],
    oneWayTag: 'Solo ida',
    places: { aviao: 'aeropuerto', comboio: 'estación de tren', autocarro: 'estación de autobuses', ferry: 'terminal marítima', outro: 'punto de salida' },
    departureTitle: (f, t, p) => `Salida: ${f} → ${t} (${p})`,
    departureDetails: (arr, nd, dur, stops, price) => `Llegada prevista a las ${arr}${nd}. Duración ${dur}, ${stops}. Precio del grupo: ${price} EUR.`,
    flightWord: 'Vuelo',
    ticketWord: 'Billete',
    expectedArrival: (t, nd) => `Llegada prevista a las ${t}${nd}.`,
    layoverSelfTitle: (p) => `Escala (self-transfer) en ${p}`,
    layoverTitle: (p) => `Escala en ${p}`,
    layoverSelfDesc: (p1, p2, n, dep, nd) => `Billetes separados (${p1} + ${p2}). Pasa el control de seguridad para embarcar en el Vuelo ${n} a las ${dep}${nd}.`,
    layoverStdDesc: (n, p2, dep, nd) => `Conexión con el Vuelo ${n} (${p2}) a las ${dep}${nd}.`,
    selfTransferWarn: (c, p, f, m, t) => `Conexión self-transfer con ${c} vuelos separados (${p}: ${f} → ${m} → ${t}): reserva cada billete por separado y haz el check-in online en todos.`,
    earlyDepWarn: (f, d, h) => `La salida desde ${f} es muy temprano (${d}). Coordina el check-out la noche anterior con ${h}.`,
    checkOutEarly: (l) => `Check-out anticipado antes de salir (hora habitual: ${l}).`,
    checkOutNormal: (l) => `Check-out hasta las ${l}. Puedes dejar el equipaje en recepción hasta tu salida.`,
    headToPlace: (pl, f) => `Salida hacia el/la ${pl} (${f})`,
    transferEst: (m) => `Desplazamiento estimado de ${m} min.`,
    checkInStation: (pl, f) => `Presentación en ${pl}${f ? ` (${f})` : ''}`,
    arriveBeforeDetail: (m, first) => first ? `Llegar ${m} min antes de la salida. Ten a mano tu billete y documento de identidad.` : `Antelación recomendada de ${m} min.`,
    arrivalTitle: (c, t) => `Llegada a ${c} (${t})`,
    arrivalDetails: (p, h, m) => `${p}. Traslado hasta ${h} (aprox. ${m} min).`,
    lateArrivalWarn: (c, a, h) => `Llegada tardía a ${c} (${a}). Contacta con ${h} para confirmar el check-in nocturno.`,
    earlyArrivalWarn: (c, a, ci, h) => `Llegada de madrugada a ${c} (${a}). El check-in habitual es a las ${ci}: confirma consigna de equipaje con ${h}.`,
    checkInFrom: (area, ci) => `${area}. Check-in a partir de las ${ci}.`,
    dropLuggageTitle: (h, c) => `Dejar equipaje: ${h} (${c})`,
    dropLuggageDesc: (ci, c) => `Llegas antes del check-in (${ci}). Deja las maletas en recepción y empieza a descubrir ${c}.`,
    roomCheckInTitle: (h) => `Check-in en la habitación: ${h}`,
    roomCheckInDesc: (area, ci) => `${area}. A partir de las ${ci} puedes recoger la llave.`,
    homeArrivalTitle: (t) => `Llegada a ${t}`,
    endOfTrip: (p) => `${p}. Fin del viaje.`,
    oneWayCheckOutDesc: (co) => `Check-out hasta las ${co}. Fin de la estancia planificada (solo ida).`,
    lunch: 'Almuerzo',
    dinner: 'Cena',
    mealIn: (m, c) => `${m} en ${c}`,
    mealFallback: (c) => `Disfruta de la gastronomía local de ${c} en restaurantes auténticos.`,
    kmFromCenter: 'km del centro',
    inTransit: 'En tránsito',
    travelDay: 'Día de desplazamiento.',
    dayWord: 'Día',
    routePrefix: 'Ruta',
    datesRange: (a, b, n, nw) => `Fechas: ${a} a ${b} (${n} ${nw})`,
    travelersPrefix: 'Viajeros',
    transportWord: 'Transporte',
    lodgingWord: 'Alojamiento',
    estimatedTotal: (t) => `Coste total estimado: ${t} EUR`,
    guideMultiTitle: (c) => `Guía Multidestino: ${c}`,
    guideSingleTitle: (c) => `Guía de Viaje: ${c}`,
    subtitleRange: (a, b, g) => `${a} a ${b} · ${g}`,
    sourceNote: (c) => `Guía generada por FairTryp (fairtryp.com) con información real de Wikipedia/Wikivoyage para ${c}, sincronizada con tus transportes y horarios de check-in/check-out.`,
    tips: [
      'Lleva DNI o pasaporte en vigor y guarda copias digitales de tus billetes y reservas en el móvil.',
      'Confirma los horarios de apertura de museos y monumentos el día anterior.',
      'En viajes de varias etapas, deja margen entre el check-out y el embarque usando la consigna del hotel.',
    ],
    flightTip: 'Vuelos: realiza el check-in online gratuito antes de ir al aeropuerto y revisa las medidas del equipaje de mano.',
    busTip: 'Autobús: llega a la estación 20–25 min antes para confirmar el andén de embarque.',
  },
  fr: {
    adult: ['adulte', 'adultes'],
    child: ['enfant', 'enfants'],
    under12: '(<12 ans)',
    night: ['nuit', 'nuits'],
    oneWayTag: 'Aller simple',
    places: { aviao: 'aéroport', comboio: 'gare ferroviaire', autocarro: 'gare routière', ferry: 'terminal maritime', outro: 'point de départ' },
    departureTitle: (f, t, p) => `Départ : ${f} → ${t} (${p})`,
    departureDetails: (arr, nd, dur, stops, price) => `Arrivée prévue à ${arr}${nd}. Durée ${dur}, ${stops}. Prix du groupe : ${price} EUR.`,
    flightWord: 'Vol',
    ticketWord: 'Billet',
    expectedArrival: (t, nd) => `Arrivée prévue à ${t}${nd}.`,
    layoverSelfTitle: (p) => `Escale (self-transfer) à ${p}`,
    layoverTitle: (p) => `Escale à ${p}`,
    layoverSelfDesc: (p1, p2, n, dep, nd) => `Billets séparés (${p1} + ${p2}). Passez les contrôles pour embarquer sur le Vol ${n} à ${dep}${nd}.`,
    layoverStdDesc: (n, p2, dep, nd) => `Correspondance vers le Vol ${n} (${p2}) à ${dep}${nd}.`,
    selfTransferWarn: (c, p, f, m, t) => `Correspondance self-transfer avec ${c} vols séparés (${p} : ${f} → ${m} → ${t}) : réservez chaque billet séparément et faites l'enregistrement en ligne.`,
    earlyDepWarn: (f, d, h) => `Le départ de ${f} est très matinal (${d}). Organisez le check-out la veille avec ${h}.`,
    checkOutEarly: (l) => `Check-out anticipé avant le départ (limite habituelle : ${l}).`,
    checkOutNormal: (l) => `Check-out avant ${l}. Vous pouvez laisser vos bagages à la réception.`,
    headToPlace: (pl, f) => `Départ vers ${pl} (${f})`,
    transferEst: (m) => `Trajet estimé : ${m} min.`,
    checkInStation: (pl, f) => `Présentation à ${pl}${f ? ` (${f})` : ''}`,
    arriveBeforeDetail: (m, first) => first ? `Arriver ${m} min avant le départ. Préparez votre billet et pièce d'identité.` : `Marge recommandée : ${m} min.`,
    arrivalTitle: (c, t) => `Arrivée à ${c} (${t})`,
    arrivalDetails: (p, h, m) => `${p}. Trajet jusqu'à ${h} (environ ${m} min).`,
    lateArrivalWarn: (c, a, h) => `Arrivée tardive à ${c} (${a}). Contactez ${h} pour confirmer le check-in tardif.`,
    earlyArrivalWarn: (c, a, ci, h) => `Arrivée tôt le matin à ${c} (${a}). Le check-in étant à ${ci}, vérifiez la consigne bagages avec ${h}.`,
    checkInFrom: (area, ci) => `${area}. Check-in à partir de ${ci}.`,
    dropLuggageTitle: (h, c) => `Déposer les bagages : ${h} (${c})`,
    dropLuggageDesc: (ci, c) => `Arrivée avant le check-in (${ci}). Déposez vos sacs à la réception et partez visiter ${c}.`,
    roomCheckInTitle: (h) => `Check-in en chambre : ${h}`,
    roomCheckInDesc: (area, ci) => `${area}. Clés disponibles dès ${ci}.`,
    homeArrivalTitle: (t) => `Arrivée à ${t}`,
    endOfTrip: (p) => `${p}. Fin du voyage.`,
    oneWayCheckOutDesc: (co) => `Check-out avant ${co}. Fin du séjour planifié (aller simple).`,
    lunch: 'Déjeuner',
    dinner: 'Dîner',
    mealIn: (m, c) => `${m} à ${c}`,
    mealFallback: (c) => `Découvrez la cuisine locale de ${c} dans des restaurants authentiques.`,
    kmFromCenter: 'km du centre',
    inTransit: 'En transit',
    travelDay: 'Journée de trajet.',
    dayWord: 'Jour',
    routePrefix: 'Itinéraire',
    datesRange: (a, b, n, nw) => `Dates : du ${a} au ${b} (${n} ${nw})`,
    travelersPrefix: 'Voyageurs',
    transportWord: 'Transport',
    lodgingWord: 'Hébergement',
    estimatedTotal: (t) => `Coût total estimé : ${t} EUR`,
    guideMultiTitle: (c) => `Guide Multi-destinations : ${c}`,
    guideSingleTitle: (c) => `Guide de Voyage : ${c}`,
    subtitleRange: (a, b, g) => `Du ${a} au ${b} · ${g}`,
    sourceNote: (c) => `Guide généré par FairTryp (fairtryp.com) avec des données réelles Wikipédia/Wikivoyage pour ${c}, synchronisé avec vos transports et horaires de check-in/check-out.`,
    tips: [
      "Emportez une pièce d'identité ou un passeport valide et enregistrez vos billets sur votre téléphone.",
      'Vérifiez les horaires des musées et monuments la veille de votre visite.',
      "Pour les voyages multi-étapes, gardez de la marge entre check-out et embarquement grâce à la consigne de l'hôtel.",
    ],
    flightTip: "Vols : effectuez l'enregistrement en ligne gratuit avant d'aller à l'aéroport et respectez la taille du bagage cabine.",
    busTip: "Bus : arrivez à la gare routière 20–25 min à l'avance pour vérifier le quai.",
  },
  de: {
    adult: ['Erwachsener', 'Erwachsene'],
    child: ['Kind', 'Kinder'],
    under12: '(<12 J.)',
    night: ['Nacht', 'Nächte'],
    oneWayTag: 'Nur Hinfahrt',
    places: { aviao: 'Flughafen', comboio: 'Bahnhof', autocarro: 'Busbahnhof', ferry: 'Fährterminal', outro: 'Abfahrtsort' },
    departureTitle: (f, t, p) => `Abfahrt: ${f} → ${t} (${p})`,
    departureDetails: (arr, nd, dur, stops, price) => `Voraussichtliche Ankunft um ${arr}${nd}. Dauer ${dur}, ${stops}. Gruppenpreis: ${price} EUR.`,
    flightWord: 'Flug',
    ticketWord: 'Ticket',
    expectedArrival: (t, nd) => `Voraussichtliche Ankunft um ${t}${nd}.`,
    layoverSelfTitle: (p) => `Umstieg (Self-Transfer) in ${p}`,
    layoverTitle: (p) => `Zwischenstopp in ${p}`,
    layoverSelfDesc: (p1, p2, n, dep, nd) => `Getrennte Tickets (${p1} + ${p2}). Sicherheitskontrolle passieren für Flug ${n} um ${dep}${nd}.`,
    layoverStdDesc: (n, p2, dep, nd) => `Anschluss an Flug ${n} (${p2}) um ${dep}${nd}.`,
    selfTransferWarn: (c, p, f, m, t) => `Self-Transfer mit ${c} getrennten Flügen (${p}: ${f} → ${m} → ${t}): buche jedes Ticket einzeln und checke für alle Flüge online ein.`,
    earlyDepWarn: (f, d, h) => `Die Abreise ab ${f} ist sehr früh (${d}). Kläre den Check-out am Vorabend mit ${h}.`,
    checkOutEarly: (l) => `Früher Check-out vor Abreise (übliches Limit: ${l}).`,
    checkOutNormal: (l) => `Check-out bis ${l}. Du kannst dein Gepäck bis zur Abreise an der Rezeption lassen.`,
    headToPlace: (pl, f) => `Aufbruch zum ${pl} (${f})`,
    transferEst: (m) => `Geschätzte Fahrzeit: ${m} Min.`,
    checkInStation: (pl, f) => `Ankunft am ${pl}${f ? ` (${f})` : ''}`,
    arriveBeforeDetail: (m, first) => first ? `${m} Min. vor Abfahrt eintreffen. Ticket und Ausweis bereithalten.` : `Empfohlener Zeitpuffer: ${m} Min.`,
    arrivalTitle: (c, t) => `Ankunft in ${c} (${t})`,
    arrivalDetails: (p, h, m) => `${p}. Transfer zu ${h} (ca. ${m} Min.).`,
    lateArrivalWarn: (c, a, h) => `Späte Ankunft in ${c} (${a}). Kontaktiere ${h} für einen späten Check-in.`,
    earlyArrivalWarn: (c, a, ci, h) => `Frühe Ankunft in ${c} (${a}). Da der reguläre Check-in ab ${ci} ist, kläre Gepäckaufbewahrung mit ${h}.`,
    checkInFrom: (area, ci) => `${area}. Check-in ab ${ci}.`,
    dropLuggageTitle: (h, c) => `Gepäck abgeben: ${h} (${c})`,
    dropLuggageDesc: (ci, c) => `Ankunft vor dem Check-in (${ci}). Gepäck an der Rezeption lassen und sofort ${c} entdecken.`,
    roomCheckInTitle: (h) => `Zimmer-Check-in: ${h}`,
    roomCheckInDesc: (area, ci) => `${area}. Schlüssel ab ${ci} verfügbar.`,
    homeArrivalTitle: (t) => `Ankunft in ${t}`,
    endOfTrip: (p) => `${p}. Ende der Reise.`,
    oneWayCheckOutDesc: (co) => `Check-out bis ${co}. Ende des geplanten Aufenthalts (Nur Hinfahrt).`,
    lunch: 'Mittagessen',
    dinner: 'Abendessen',
    mealIn: (m, c) => `${m} in ${c}`,
    mealFallback: (c) => `Genieße die lokale Küche in ${c} in authentischen Restaurants.`,
    kmFromCenter: 'km vom Zentrum',
    inTransit: 'Unterwegs',
    travelDay: 'Reisetag.',
    dayWord: 'Tag',
    routePrefix: 'Route',
    datesRange: (a, b, n, nw) => `Zeitraum: ${a} bis ${b} (${n} ${nw})`,
    travelersPrefix: 'Reisende',
    transportWord: 'Transport',
    lodgingWord: 'Unterkunft',
    estimatedTotal: (t) => `Geschätzte Gesamtkosten: ${t} EUR`,
    guideMultiTitle: (c) => `Multi-City-Guide: ${c}`,
    guideSingleTitle: (c) => `Reiseführer: ${c}`,
    subtitleRange: (a, b, g) => `${a} bis ${b} · ${g}`,
    sourceNote: (c) => `Guide erstellt von FairTryp (fairtryp.com) mit aktuellen Wikipedia/Wikivoyage-Daten für ${c}, abgestimmt auf deine Transport- und Check-in/Check-out-Zeiten.`,
    tips: [
      'Personalausweis oder Reisepass mitnehmen und digitale Kopien aller Tickets und Buchungen speichern.',
      'Öffnungszeiten von Museen und Sehenswürdigkeiten am Vortag prüfen.',
      'Bei Mehrstopp-Reisen Puffer zwischen Check-out und Abreise einplanen und die Hotel-Gepäckaufbewahrung nutzen.',
    ],
    flightTip: 'Flüge: kostenlosen Online-Check-in vorab erledigen und Handgepäckmaße beachten.',
    busTip: 'Bus: 20–25 Min. vorher am Busbahnhof sein, um den Abfahrtssteig zu prüfen.',
  },
};

function describeGroup(q: TripQuery, lang: AppLanguage = 'pt'): string {
  const gs = GUIDE_STRINGS[lang] || GUIDE_STRINGS.pt;
  const tb = classifyQueryTravelers(q);
  const parts = [`${tb.rawAdults} ${tb.rawAdults === 1 ? gs.adult[0] : gs.adult[1]}`];
  if (tb.childAges.length > 0) {
    const unit =
      lang === 'en' ? 'yrs' : lang === 'es' ? 'años' : lang === 'fr' ? 'ans' : lang === 'de' ? 'J.' : 'anos';
    const agesTag = `(${tb.childAges.join(', ')} ${unit})`;
    parts.push(`${tb.childAges.length} ${tb.childAges.length === 1 ? gs.child[0] : gs.child[1]} ${agesTag}`);
  }
  return parts.join(' + ');
}

/* ------------------------------------------------------------------ */
/* TRANSPORTES (IDA E VOLTA + MULTIDESTINO, TODAS OPERADORAS ORDENADAS)*/
/* ------------------------------------------------------------------ */

export async function searchTransport(query: TripQuery): Promise<TransportSearchResult> {
  const lang = safeLang(query.lang);
  const st = serverT(lang);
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
        ? st.transportMissingLegs(emptyLegs.map((l) => `${l.from} → ${l.to}`).join(', '))
        : '';
    const ptNote = live.sameCountryPT ? st.transportPtNote : '';

    return {
      source: 'online',
      note: st.transportBanner(providers, missingNote, ptNote),
      sources: live.sources,
      extraOperators: live.extraOperators,
      nights,
      legs: live.legs,
      options: live.options,
      flexibleWindows: live.flexibleWindows,
    };
  }

  const destLabel =
    query.tripType === 'multicity' && query.stops.length >= 2
      ? query.stops.map((s) => s.city.trim()).join(' → ')
      : query.destination.trim();

  throw new SearchNotFoundError(
    st.noTransportError(`${query.origin.trim()} → ${destLabel}`),
    live.extraOperators
  );
}

/* ------------------------------------------------------------------ */
/* ALOJAMENTO (TOP 6 MAIS BARATOS POR CIDADE COM FOTOS E MAPA)         */
/* ------------------------------------------------------------------ */

function resolveNoTransportDates(
  query: TripQuery,
  dateOverride?: { departureDate: string; returnDate?: string }
): { startDate: string; returnDate?: string } {
  if (dateOverride && isDateStr(dateOverride.departureDate)) {
    return {
      startDate: dateOverride.departureDate,
      returnDate: dateOverride.returnDate && isDateStr(dateOverride.returnDate) ? dateOverride.returnDate : undefined,
    };
  }
  if (query.dateMode === 'specific' && isDateStr(query.departureDate)) {
    return {
      startDate: query.departureDate,
      returnDate: isDateStr(query.returnDate) ? query.returnDate : undefined,
    };
  }
  const bounds = resolveFlexibleMonthBounds(query.flexibleMonth || '');
  const nights = tripNights(query);
  // Se houver mês de volta distinto em datas flexíveis, escolhe uma partida que aterre dentro do mês de volta!
  if (
    query.tripType === 'roundtrip' &&
    query.flexibleReturnMonth &&
    query.flexibleReturnMonth !== query.flexibleMonth
  ) {
    const retBounds = resolveFlexibleMonthBounds(query.flexibleReturnMonth);
    for (const dep of bounds.allDates) {
      const ret = addDays(dep, nights);
      if (ret >= retBounds.startDate && ret <= retBounds.endDate) {
        return { startDate: dep, returnDate: ret };
      }
    }
    const fallbackDep = bounds.endDate;
    return { startDate: fallbackDep, returnDate: addDays(fallbackDep, Math.max(1, nights)) };
  }
  const startDate = bounds.allDates[Math.min(5, Math.floor(bounds.allDates.length / 3))] || bounds.startDate || addDays(todayStr(), 14);
  return {
    startDate,
    returnDate: query.tripType === 'roundtrip' ? addDays(startDate, nights) : undefined,
  };
}

export function extractCityStays(
  query: TripQuery,
  selectedTransports: TransportOption[],
  dateOverride?: { departureDate: string; returnDate?: string }
): Array<{ city: string; checkIn: string; checkOut: string; nights: number }> {
  const ordered = [...selectedTransports].sort((a, b) => a.legIndex - b.legIndex);

  // Quando o utilizador escolhe "Continuar sem transporte" (selectedTransports = []), calcula estadias pelas datas da pesquisa
  if (ordered.length === 0) {
    const { startDate, returnDate } = resolveNoTransportDates(query, dateOverride);
    if (query.tripType === 'multicity' && query.stops.length >= 2) {
      let cursor = startDate;
      return query.stops
        .filter((s) => s.city.trim())
        .map((s) => {
          const n = Math.max(1, s.nights || 2);
          const checkIn = cursor;
          const checkOut = addDays(cursor, n);
          cursor = checkOut;
          return { city: s.city.trim(), checkIn, checkOut, nights: n };
        });
    }
    const dest = query.destination.trim();
    if (!dest) return [];
    if (query.tripType === 'oneway') {
      const n = tripNights(query);
      return [{ city: dest, checkIn: startDate, checkOut: addDays(startDate, n), nights: n }];
    }
    const checkOut = returnDate && returnDate >= startDate ? returnDate : addDays(startDate, tripNights(query));
    const n = Math.max(0, diffDays(startDate, checkOut));
    return [{ city: dest, checkIn: startDate, checkOut, nights: n }];
  }

  if (query.tripType === 'oneway') {
    const arrLeg = ordered[0];
    if (!arrLeg) return [];
    const nights = Math.max(
      0,
      query.stayNights != null
        ? query.stayNights
        : query.dateMode === 'flexible' && Number.isFinite(query.flexibleNights)
          ? query.flexibleNights
          : 3
    );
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
    const nights = Math.max(0, diffDays(checkIn, checkOut));
    stays.push({ city: stopCities[i], checkIn, checkOut, nights });
  }
  return stays;
}

export async function searchLodging(req: LodgingSearchRequest): Promise<LodgingSearchResult> {
  const lang = safeLang(req.query.lang);
  const st = serverT(lang);
  const tier = req.tier || 'budget';
  const stays = extractCityStays(req.query, req.selectedTransports, req.dateOverride);
  if (stays.length === 0) {
    throw new Error(st.selectTransportFirst);
  }

  const bundles = await Promise.all(
    stays.map((stCity) =>
      searchLiveCityLodging({
        query: req.query,
        city: stCity.city,
        checkIn: stCity.checkIn,
        checkOut: stCity.checkOut,
        nights: Math.max(1, stCity.nights),
        tier,
      })
    )
  );

  const cities: LodgingCityGroup[] = bundles.map((b) => b.group);
  const emptyCities = cities.filter((c) => c.options.length === 0);
  if (emptyCities.length === cities.length) {
    throw new Error(st.noLodgingError(emptyCities.map((c) => c.city).join(', ')));
  }

  const sourceMap = new Map<string, SourceLink>();
  for (const b of bundles) {
    for (const s of b.sources) sourceMap.set(s.url, s);
  }

  const tb = classifyQueryTravelers(req.query);
  const roomsCount = bundles[0]?.roomsCount || tb.rooms;

  return {
    source: 'online',
    note: st.lodgingBanner(cities.length, cities[0].city, tb.totalGuests, roomsCount, tier),
    sources: Array.from(sourceMap.values()),
    roomsCount,
    tier,
    cities,
  };
}

/* ------------------------------------------------------------------ */
/* GUIA DE VIAGEM DETALHADO (IDA E VOLTA + MULTIDESTINO)               */
/* ------------------------------------------------------------------ */

function stationBuffer(mode: TransportMode, lang: AppLanguage = 'pt'): { arriveBefore: number; transfer: number; place: string } {
  const gs = GUIDE_STRINGS[lang] || GUIDE_STRINGS.pt;
  if (mode === 'aviao') return { arriveBefore: 120, transfer: 60, place: gs.places.aviao };
  if (mode === 'comboio') return { arriveBefore: 20, transfer: 25, place: gs.places.comboio };
  if (mode === 'autocarro') return { arriveBefore: 25, transfer: 25, place: gs.places.autocarro };
  if (mode === 'ferry') return { arriveBefore: 60, transfer: 40, place: gs.places.ferry };
  return { arriveBefore: 30, transfer: 30, place: gs.places.outro };
}

function transportItem(opt: TransportOption, lang: AppLanguage = 'pt'): GuideItem {
  const gs = GUIDE_STRINGS[lang] || GUIDE_STRINGS.pt;
  const nextDay = opt.arriveDate !== opt.date ? ` (${formatDateLocale(opt.arriveDate, lang)})` : '';
  return {
    time: opt.departTime,
    kind: 'transporte',
    title: gs.departureTitle(opt.from, opt.to, localizeDynamicText(opt.provider, lang)),
    details: gs.departureDetails(
      opt.arriveTime,
      nextDay,
      opt.durationLabel,
      localizeDynamicText(opt.stopsLabel, lang),
      opt.priceTotal
    ),
  };
}

export async function buildGuide(req: GuideRequest): Promise<TripGuide> {
  const lang: AppLanguage =
    req.query.lang && ['pt', 'en', 'es', 'fr', 'de'].includes(req.query.lang) ? req.query.lang : 'pt';
  const gs = GUIDE_STRINGS[lang];
  const fmtD = (d: string) => formatDateLocale(d, lang);

  const transports = [...req.selectedTransports].sort((a, b) => a.legIndex - b.legIndex);
  const stays = extractCityStays(req.query, transports, req.dateOverride);
  const lodgings = req.selectedLodgings;

  // Recolhe informação turística real e país/coordenadas de CADA cidade visitada em paralelo (no idioma escolhido)
  const [intels, cityGeos] = await Promise.all([
    Promise.all(stays.map((st) => fetchCityIntel(st.city, lang))),
    Promise.all(stays.map((st) => geocodeCity(st.city, lang))),
  ]);

  const isOneWay = req.query.tripType === 'oneway';
  const hasTransports = transports.length > 0;
  const hasLodgings = lodgings.length > 0;
  const lastStay = stays[stays.length - 1];
  const firstDate = hasTransports ? transports[0].date : stays[0]?.checkIn || todayStr();
  const lastLeg = hasTransports ? transports[transports.length - 1] : null;
  const lastDate = !hasTransports
    ? lastStay?.checkOut || firstDate
    : isOneWay
      ? lastStay?.checkOut || transports[0].arriveDate || firstDate
      : lastLeg && lastLeg.arriveDate > lastLeg.date
        ? lastLeg.arriveDate
        : lastLeg?.date || firstDate;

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
    const buf = stationBuffer(leg.mode, lang);
    const depMin = toMinutes(leg.departTime);
    const arrMin = toMinutes(leg.arriveTime);
    const isFirst = i === 0;
    const isLast = !isOneWay && i === transports.length - 1;

    // Se está a sair de uma cidade visitada (intercidades ou regresso) -> Check-out (se houver alojamento) + deslocação
    if (i > 0) {
      const prevLodging = lodgings[i - 1] || lodgings[0];
      const atStation = depMin - buf.arriveBefore;
      const leave = atStation - buf.transfer;

      if (prevLodging) {
        const checkOutMin = toMinutes(prevLodging.checkOutTime);
        if (leave < 0) {
          warnings.push(gs.earlyDepWarn(leg.from, leg.departTime, prevLodging.name));
        }

        const coTime = Math.max(0, Math.min(checkOutMin, leave - 15));
        push(leg.date, {
          time: fromMinutes(coTime),
          kind: 'alojamento',
          title: `Check-out: ${prevLodging.name} (${stays[i - 1]?.city || leg.from})`,
          details:
            leave - 15 < checkOutMin
              ? gs.checkOutEarly(prevLodging.checkOutTime)
              : gs.checkOutNormal(prevLodging.checkOutTime),
        });
      }
      push(leg.date, {
        time: fromMinutes(Math.max(0, leave)),
        kind: 'transporte',
        title: gs.headToPlace(buf.place, leg.from),
        details: gs.transferEst(buf.transfer),
      });
      push(leg.date, {
        time: fromMinutes(Math.max(0, atStation)),
        kind: 'transporte',
        title: gs.checkInStation(buf.place),
        details: gs.arriveBeforeDetail(buf.arriveBefore, false),
      });

      const w = windows.get(leg.date);
      if (w) w.end = Math.max(0, Math.min(w.end, leave - 15));
    } else if (depMin - buf.arriveBefore >= 0) {
      push(leg.date, {
        time: fromMinutes(depMin - buf.arriveBefore),
        kind: 'transporte',
        title: gs.checkInStation(buf.place, leg.from),
        details: gs.arriveBeforeDetail(buf.arriveBefore, true),
      });
      if (isFirst && leg.arriveDate === leg.date) {
        windows.set(leg.date, { start: 0, end: 0, city: intels[0]?.cityName || req.query.destination });
      }
    }

    if (leg.segments && leg.segments.length >= 2) {
      const isSeparateTickets = leg.segments.some((s) => s.priceTotal > 0);
      for (let sIdx = 0; sIdx < leg.segments.length; sIdx++) {
        const s = leg.segments[sIdx];
        const priceBit = s.priceTotal > 0 ? ` ${gs.ticketWord} ${sIdx + 1}: ${s.priceTotal} EUR.` : '';
        const nextDayArr = s.arriveDate !== s.date ? ` (${fmtD(s.arriveDate)})` : '';
        push(s.date, {
          time: s.departTime,
          kind: 'transporte',
          title: `${gs.flightWord} ${sIdx + 1}: ${s.from} → ${s.to} (${s.provider}${s.flightNumber ? ` ${s.flightNumber}` : ''})`,
          details: `${gs.expectedArrival(s.arriveTime, nextDayArr)}${priceBit}`,
        });
        const nextSeg = leg.segments[sIdx + 1];
        if (nextSeg) {
          const nextSegDate = nextSeg.date !== s.arriveDate ? ` (${fmtD(nextSeg.date)})` : '';
          push(s.arriveDate, {
            time: s.arriveTime,
            kind: isSeparateTickets ? 'aviso' : 'transporte',
            title: isSeparateTickets ? gs.layoverSelfTitle(s.to) : gs.layoverTitle(s.to),
            details: isSeparateTickets
              ? gs.layoverSelfDesc(s.provider, nextSeg.provider, sIdx + 2, nextSeg.departTime, nextSegDate)
              : gs.layoverStdDesc(sIdx + 2, nextSeg.provider, nextSeg.departTime, nextSegDate),
          });
        }
      }
      if (isSeparateTickets) {
        const providersLabel = Array.from(new Set(leg.segments.map((s) => s.provider))).join(' + ');
        warnings.push(
          gs.selfTransferWarn(
            leg.segments.length,
            providersLabel,
            leg.segments[0].from,
            leg.segments[0].to,
            leg.segments[leg.segments.length - 1].to
          )
        );
      }
    } else {
      push(leg.date, transportItem(leg, lang));
    }

    // Se está a chegar a uma cidade do roteiro -> Chegada (+ Check-in quando houver alojamento)
    if (!isLast && stays[i]) {
      const nextLodging = lodgings[i] || lodgings[lodgings.length - 1];
      const cityLabel = intels[i]?.cityName || stays[i].city;
      const ready = Math.min(arrMin + buf.transfer, 23 * 60 + 59);

      if (nextLodging) {
        const checkInMin = toMinutes(nextLodging.checkInTime);
        push(leg.arriveDate, {
          time: leg.arriveTime,
          kind: 'transporte',
          title: gs.arrivalTitle(cityLabel, leg.to),
          details: gs.arrivalDetails(leg.provider, nextLodging.name, buf.transfer),
        });

        if (arrMin >= 22 * 60) {
          warnings.push(gs.lateArrivalWarn(cityLabel, leg.arriveTime, nextLodging.name));
        } else if (arrMin < 6 * 60) {
          warnings.push(gs.earlyArrivalWarn(cityLabel, leg.arriveTime, nextLodging.checkInTime, nextLodging.name));
        }

        let windowStart: number;
        if (ready >= checkInMin) {
          push(leg.arriveDate, {
            time: fromMinutes(ready),
            kind: 'alojamento',
            title: `Check-in: ${nextLodging.name} (${cityLabel})`,
            details: gs.checkInFrom(nextLodging.area, nextLodging.checkInTime),
          });
          windowStart = ready + 30;
        } else {
          push(leg.arriveDate, {
            time: fromMinutes(ready),
            kind: 'alojamento',
            title: gs.dropLuggageTitle(nextLodging.name, cityLabel),
            details: gs.dropLuggageDesc(nextLodging.checkInTime, cityLabel),
          });
          push(leg.arriveDate, {
            time: nextLodging.checkInTime,
            kind: 'alojamento',
            title: gs.roomCheckInTitle(nextLodging.name),
            details: gs.roomCheckInDesc(nextLodging.area, nextLodging.checkInTime),
          });
          windowStart = ready + 20;
        }

        windows.set(leg.arriveDate, { start: windowStart, end: 22 * 60, city: cityLabel });
      } else {
        // Viagem de 0 noites / sem alojamento: chega diretamente ao centro e aproveita a janela livre até ao regresso!
        push(leg.arriveDate, {
          time: leg.arriveTime,
          kind: 'transporte',
          title: gs.arrivalTitle(cityLabel, leg.to),
          details: `${localizeDynamicText(leg.provider, lang)}. ${gs.transferEst(buf.transfer)}`,
        });
        windows.set(leg.arriveDate, { start: Math.min(ready + 15, 22 * 60), end: 22 * 60, city: cityLabel });
      }
    } else if (isLast) {
      push(leg.arriveDate, {
        time: leg.arriveTime,
        kind: 'transporte',
        title: gs.homeArrivalTitle(leg.to),
        details: gs.endOfTrip(leg.provider),
      });
      if (leg.arriveDate > leg.date) {
        windows.set(leg.arriveDate, { start: 0, end: 0, city: req.query.origin });
      }
    }
  }

  // Quando o utilizador avançou sem transporte mas escolheu alojamento(s), insere check-in e check-out no roteiro
  if (!hasTransports && hasLodgings) {
    for (let i = 0; i < stays.length; i++) {
      const st = stays[i];
      const lodg = lodgings[i] || lodgings[0];
      const cityLabel = intels[i]?.cityName || st.city;
      if (!lodg) continue;
      push(st.checkIn, {
        time: lodg.checkInTime,
        kind: 'alojamento',
        title: `Check-in: ${lodg.name} (${cityLabel})`,
        details: gs.checkInFrom(lodg.area, lodg.checkInTime),
      });
      if (st.checkOut > st.checkIn) {
        push(st.checkOut, {
          time: lodg.checkOutTime,
          kind: 'alojamento',
          title: `Check-out: ${lodg.name} (${cityLabel})`,
          details: gs.checkOutNormal(lodg.checkOutTime),
        });
      }
    }
  }

  // Em viagem apenas de ida com transporte, adiciona o check-out no último dia da estadia
  if (hasTransports && isOneWay && lastStay && lodgings[0]) {
    const coLodging = lodgings[0];
    push(lastStay.checkOut, {
      time: coLodging.checkOutTime,
      kind: 'alojamento',
      title: `Check-out: ${coLodging.name} (${lastStay.city})`,
      details: gs.oneWayCheckOutDesc(coLodging.checkOutTime),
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

  const slots: Array<{ t: number; kind: 'atividade' | 'refeicao'; isDinner?: boolean; label?: string; need: number }> = [
    { t: 9 * 60 + 30, kind: 'atividade', need: 105 },
    { t: 11 * 60 + 30, kind: 'atividade', need: 75 },
    { t: 13 * 60, kind: 'refeicao', label: gs.lunch, isDinner: false, need: 60 },
    { t: 15 * 60, kind: 'atividade', need: 105 },
    { t: 17 * 60 + 15, kind: 'atividade', need: 90 },
    { t: 20 * 60, kind: 'refeicao', label: gs.dinner, isDinner: true, need: 60 },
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
          title: gs.mealIn(slot.label || gs.lunch, win.city),
          details: foodHint && slot.isDinner ? foodHint.slice(0, 220) : gs.mealFallback(win.city),
        });
      } else {
        const idx = attrCursors.get(win.city) || 0;
        if (idx < cityAttrs.length) {
          const a = cityAttrs[idx];
          attrCursors.set(win.city, idx + 1);
          const meta = [a.category, a.distanceKm != null ? `${a.distanceKm} ${gs.kmFromCenter}` : null]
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
      items.push({ time: '—', kind: 'transporte', title: gs.inTransit, details: gs.travelDay });
    }
    days.push({
      date: d,
      city: cName,
      heading: `${gs.dayWord} ${n}${cName ? ` (${cName})` : ''} — ${formatDayHeadingLocale(d, lang)}`,
      items,
    });
    n++;
  }

  const transportCost = hasTransports
    ? Math.round(transports.reduce((s, t) => s + t.priceTotal, 0) * 100) / 100
    : null;
  const knownLodging =
    hasLodgings && lodgings.every((l) => l.priceTotal != null)
      ? Math.round(lodgings.reduce((s, l) => s + (l.priceTotal ?? 0), 0) * 100) / 100
      : null;
  const totalKnown = Math.round(((transportCost ?? 0) + (knownLodging ?? 0)) * 100) / 100;
  const totalNights = stays.reduce((s, st) => s + st.nights, 0);
  const routeCities = intels.map((x) => x.cityName);
  const routeLabel = isOneWay
    ? `${req.query.origin.trim()} → ${routeCities[0]} (${gs.oneWayTag})`
    : `${req.query.origin.trim()} → ${routeCities.join(' → ')} → ${req.query.origin.trim()}`;

  const groupDesc = describeGroup(req.query, lang);
  const nightWord = totalNights === 1 ? gs.night[0] : gs.night[1];
  const noTransportSummaryMap: Record<AppLanguage, string> = {
    pt: 'Sem transporte selecionado (deslocação própria / já reservado)',
    en: 'No transport selected (own transport / already booked)',
    es: 'Sin transporte seleccionado (desplazamiento propio / ya reservado)',
    fr: 'Sans transport sélectionné (trajet propre / déjà réservé)',
    de: 'Ohne ausgewählten Transport (eigene Anreise / bereits gebucht)',
  };
  const noLodgingSummaryMap: Record<AppLanguage, string> =
    totalNights === 0
      ? {
          pt: 'Sem alojamento (0 noites / bate-volta)',
          en: 'No accommodation (0 nights / day trip)',
          es: 'Sin alojamiento (0 noches / ida y vuelta en el día)',
          fr: 'Sans hébergement (0 nuit / aller-retour journée)',
          de: 'Ohne Unterkunft (0 Nächte / Tagesausflug)',
        }
      : {
          pt: 'Sem alojamento selecionado (alojamento próprio / já reservado)',
          en: 'No accommodation selected (own stay / already booked)',
          es: 'Sin alojamiento seleccionado (alojamiento propio / ya reservado)',
          fr: 'Sans hébergement sélectionné (logement propre / déjà réservé)',
          de: 'Ohne ausgewählte Unterkunft (eigene Unterkunft / bereits gebucht)',
        };

  const summaryLines = [
    `${gs.routePrefix}: ${routeLabel}`,
    gs.datesRange(fmtD(firstDate), fmtD(lastDate), totalNights, nightWord),
    `${gs.travelersPrefix}: ${groupDesc}`,
    ...(hasTransports
      ? transports.flatMap((t, idx) =>
          t.segments && t.segments.length >= 2
            ? t.segments.map(
                (s, sIdx) =>
                  `${gs.transportWord} ${idx + 1}.${sIdx + 1}: ${localizeDynamicText(s.provider, lang)}${s.flightNumber ? ` ${s.flightNumber}` : ''} (${s.from} → ${s.to}) · ${fmtD(s.date)} ${s.departTime}→${s.arriveTime}${s.priceTotal > 0 ? ` · ${s.priceTotal} EUR` : ''}`
              )
            : [
                `${gs.transportWord} ${idx + 1}: ${localizeDynamicText(t.provider, lang)} (${t.from} → ${t.to}) · ${fmtD(t.date)} ${t.departTime}→${t.arriveTime} · ${t.priceTotal} EUR`,
              ]
        )
      : [`${gs.transportWord}: ${noTransportSummaryMap[lang]}`]),
    ...(hasLodgings
      ? lodgings.map(
          (l) =>
            `${gs.lodgingWord} (${l.city}): ${l.name} · Check-in ${l.checkInTime} / Check-out ${l.checkOutTime}${l.priceTotal != null ? ` · ${l.priceTotal} EUR` : ''}`
        )
      : [`${gs.lodgingWord}: ${noLodgingSummaryMap[lang]}`]),
    ...(hasTransports || hasLodgings ? [gs.estimatedTotal(totalKnown)] : []),
  ];

  const bookingLinks: SourceLink[] = [
    ...transports.flatMap((t, idx) =>
      t.segments && t.segments.length >= 2 && t.segments.some((s) => s.priceTotal > 0)
        ? t.segments.map((s, sIdx) => ({
            title: `${gs.transportWord} ${idx + 1} · ${gs.flightWord} ${sIdx + 1} — ${localizeDynamicText(s.provider, lang)} (${s.from.split('(')[0].trim()} → ${s.to.split('(')[0].trim()}, ${s.date})`,
            url: s.bookingUrl,
          }))
        : [
            {
              title: `${gs.transportWord} ${idx + 1} — ${localizeDynamicText(t.provider, lang)} (${t.date})`,
              url: t.bookingUrl,
            },
          ]
    ),
    ...lodgings.map((l) => ({
      title: `${gs.lodgingWord} (${l.city}) — ${l.name}`,
      url: l.bookingUrl,
    })),
  ];

  const tips = [...gs.tips];
  if (transports.some((t) => t.mode === 'aviao')) tips.push(gs.flightTip);
  if (transports.some((t) => t.mode === 'autocarro')) tips.push(gs.busTip);

  const extras = buildContextualExtras({
    cities: intels.map((intel, idx) => ({
      name: intel.cityName,
      countryCode: cityGeos[idx]?.countryCode,
      country: cityGeos[idx]?.country,
    })),
    transports,
    lang,
  });

  return {
    title: routeCities.length > 1 ? gs.guideMultiTitle(routeCities.join(' + ')) : gs.guideSingleTitle(routeCities[0]),
    subtitle: gs.subtitleRange(fmtD(firstDate), fmtD(lastDate), groupDesc),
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
    sourceNote: gs.sourceNote(routeCities.join(', ')),
    costs: { transport: transportCost, lodging: knownLodging },
  };
}
