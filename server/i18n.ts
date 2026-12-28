import type { AppLanguage, LodgingTier } from '../src/types/trip.js';

export function safeLang(raw?: string | null): AppLanguage {
  const l = (raw || 'pt').toLowerCase().slice(0, 2);
  if (l === 'en' || l === 'es' || l === 'fr' || l === 'de') return l;
  return 'pt';
}

export interface ServerI18n {
  direct: string;
  stopSingle: string;
  stopPlural: string;
  stopIn: (hub: string, details: string) => string;
  overnightLayover: string;
  transferSingle: string;
  transferPlural: string;
  legOut: (from: string, to: string) => string;
  legIn: (from: string, to: string) => string;
  legStageOut: (from: string, to: string) => string;
  legStage: (n: number, from: string, to: string) => string;
  legStageReturn: (n: number, from: string, to: string) => string;
  transportBanner: (providers: string, missing: string, ptNote: string) => string;
  transportMissingLegs: (legs: string) => string;
  transportPtNote: string;
  noTransportError: (route: string) => string;
  lodgingBanner: (citiesCount: number, firstCity: string, guests: number, rooms: number, tier?: LodgingTier) => string;
  noLodgingError: (cities: string) => string;
  selectTransportFirst: string;
  guestWord: (n: number) => string;
  roomWord: (n: number) => string;
  nightWord: (n: number) => string;
  personWord: (n: number) => string;
  reviewsWord: (n: number) => string;
  perNightShort: string;
  perRoomShort: string;
  confirmedAvailable: string;
  confirmedVia: (source: string) => string;
  comparedPrefix: string;
  longStayNote: (nights: number, chunks: number) => string;
  accommTypes: {
    hostel: string;
    bnb: string;
    guestHouse: string;
    apartment: string;
    boutique: string;
    resort: string;
    vacationRental: string;
    hotel: string;
  };
  platforms: {
    googleHotels: string;
    booking: string;
    airbnb: string;
    hostelworld: string;
    vrbo: string;
  };
  googleHotelsSource: (city: string) => string;
  bookingSource: (city: string, guests: number) => string;
  nearbyAirportDest: (km: number, city: string) => string;
  nearbyAirportOrigin: (km: number, city: string) => string;
  liveFarePrefix: (provider: string, perPax: string, pax: number, total: string) => string;
  selfTransferNote: (p1: string, p2: string, sum: string, pax: number, total: string, provider: string) => string;
}

const DICTS: Record<AppLanguage, ServerI18n> = {
  pt: {
    direct: 'Direto',
    stopSingle: '1 escala',
    stopPlural: 'escalas',
    stopIn: (hub, details) => `1 escala em ${hub}${details}`,
    overnightLayover: 'escala noturna',
    transferSingle: '1 transbordo',
    transferPlural: 'transbordos',
    legOut: (f, t) => `Ida: ${f} → ${t}`,
    legIn: (f, t) => `Volta: ${f} → ${t}`,
    legStageOut: (f, t) => `Etapa 1 (Ida): ${f} → ${t}`,
    legStage: (n, f, t) => `Etapa ${n}: ${f} → ${t}`,
    legStageReturn: (n, f, t) => `Etapa ${n} (Regresso): ${f} → ${t}`,
    transportBanner: (p, m, pt) => `Consultadas todas as operadoras disponíveis (${p}) e ordenadas por preço crescente.${m}${pt}`,
    transportMissingLegs: (l) => ` Nota: sem tarifas automáticas na(s) etapa(s) ${l} — use os links diretos dessas etapas.`,
    transportPtNote: ' Também pode consultar Rede Expressos ou CP nos links abaixo.',
    noTransportError: (r) =>
      `Não foram encontrados transportes automáticos disponíveis para ${r} nas datas escolhidas. Consulte os links diretos abaixo ou experimente datas flexíveis.`,
    lodgingBanner: (cnt, first, g, r, tier = 'budget') => {
      const tierLabel =
        tier === 'luxury'
          ? 'de alta gama (Premium · 4–5★)'
          : tier === 'midrange'
            ? 'de gama média (Conforto · 3–4★)'
            : 'mais baratos (Económico)';
      return `Top 6 alojamentos ${tierLabel} com disponibilidade confirmada${cnt > 1 ? ` em cada uma das ${cnt} cidades` : ` em ${first}`} (${g} ${g === 1 ? 'hóspede' : 'hóspedes'} · ${r} ${r === 1 ? 'quarto' : 'quartos'}), com fotografias, mapa interativo e comparação entre Google Hotels, Booking.com, Agoda, Expedia e Vio.`;
    },
    noLodgingError: (c) =>
      `Não foram encontrados alojamentos com disponibilidade confirmada online em ${c} para as datas escolhidas. Experimente outras datas ou consulte o Google Hotels.`,
    selectTransportFirst: 'Selecione um transporte para cada etapa antes de pesquisar alojamento.',
    guestWord: (n) => (n === 1 ? 'hóspede' : 'hóspedes'),
    roomWord: (n) => (n === 1 ? 'quarto' : 'quartos'),
    nightWord: (n) => (n === 1 ? 'noite' : 'noites'),
    personWord: (n) => (n === 1 ? 'pessoa' : 'pessoas'),
    reviewsWord: (n) => `${n} avaliações`,
    perNightShort: '/noite',
    perRoomShort: '/quarto',
    confirmedAvailable: 'Disponível confirmado',
    confirmedVia: (s) => `Disponibilidade confirmada via ${s}.`,
    comparedPrefix: 'Comparado',
    longStayNote: (n, c) => ` Estadia longa (${n} noites) verificada em ${c} blocos consecutivos.`,
    accommTypes: {
      hostel: 'Hostel',
      bnb: 'Alojamento Local / B&B',
      guestHouse: 'Guest House',
      apartment: 'Aparthotel / Apartamento',
      boutique: 'Hotel Boutique',
      resort: 'Resort',
      vacationRental: 'Apartamento / Alojamento Local',
      hotel: 'Hotel',
    },
    platforms: {
      googleHotels: 'Google Hotels (comparar todas)',
      booking: 'Booking.com (menor preço)',
      airbnb: 'Airbnb (alojamento local)',
      hostelworld: 'Hostelworld (hostels baratos)',
      vrbo: 'Vrbo (apartamentos e casas)',
    },
    googleHotelsSource: (city) => `Google Hotels — ${city} (Booking, Airbnb, Expedia, Agoda)`,
    bookingSource: (city, g) => `Booking.com — ${city} (${g} ${g === 1 ? 'hóspede' : 'hóspedes'}, menor preço)`,
    nearbyAirportDest: (km, city) => `Aeroporto próximo a ${km} km de ${city}.`,
    nearbyAirportOrigin: (km, city) => `Aeroporto de partida a ${km} km de ${city}.`,
    liveFarePrefix: (prov, pp, pax, tot) =>
      `Tarifa real ${prov}: ${pp}€/pessoa × ${pax} ${pax === 1 ? 'pessoa' : 'pessoas'} = ${tot}€ total.`,
    selfTransferNote: (p1, p2, sum, pax, tot, prov) =>
      `Combinação self-transfer de 2 voos ${prov} (${p1}€ + ${p2}€ = ${sum}€/pessoa × ${pax} = ${tot}€). Reserve os 2 bilhetes separados nos links abaixo.`,
  },
  en: {
    direct: 'Direct',
    stopSingle: '1 stop',
    stopPlural: 'stops',
    stopIn: (hub, details) => `1 stop in ${hub}${details}`,
    overnightLayover: 'overnight layover',
    transferSingle: '1 transfer',
    transferPlural: 'transfers',
    legOut: (f, t) => `Outbound: ${f} → ${t}`,
    legIn: (f, t) => `Return: ${f} → ${t}`,
    legStageOut: (f, t) => `Leg 1 (Outbound): ${f} → ${t}`,
    legStage: (n, f, t) => `Leg ${n}: ${f} → ${t}`,
    legStageReturn: (n, f, t) => `Leg ${n} (Return): ${f} → ${t}`,
    transportBanner: (p, m, pt) => `Checked all available operators (${p}) sorted by lowest price.${m}${pt}`,
    transportMissingLegs: (l) => ` Note: no automated fares for leg(s) ${l} — use the direct links below.`,
    transportPtNote: ' You can also check Rede Expressos or CP in the links below.',
    noTransportError: (r) =>
      `No automated transport options were found for ${r} on the selected dates. Check the direct links below or try flexible dates.`,
    lodgingBanner: (cnt, first, g, r, tier = 'budget') => {
      const tierLabel =
        tier === 'luxury'
          ? 'upscale stays (Premium · 4–5★)'
          : tier === 'midrange'
            ? 'mid-range stays (Comfort · 3–4★)'
            : 'cheapest stays (Budget)';
      return `Top 6 ${tierLabel} with confirmed availability${cnt > 1 ? ` in each of the ${cnt} cities` : ` in ${first}`} (${g} ${g === 1 ? 'guest' : 'guests'} · ${r} ${r === 1 ? 'room' : 'rooms'}), with photos, interactive map and Google Hotels, Booking.com, Agoda, Expedia & Vio comparison.`;
    },
    noLodgingError: (c) =>
      `No stays with confirmed online availability were found in ${c} for the selected dates. Try different dates or check Google Hotels.`,
    selectTransportFirst: 'Select a transport option for every leg before searching for stays.',
    guestWord: (n) => (n === 1 ? 'guest' : 'guests'),
    roomWord: (n) => (n === 1 ? 'room' : 'rooms'),
    nightWord: (n) => (n === 1 ? 'night' : 'nights'),
    personWord: (n) => (n === 1 ? 'person' : 'people'),
    reviewsWord: (n) => `${n} reviews`,
    perNightShort: '/night',
    perRoomShort: '/room',
    confirmedAvailable: 'Confirmed available',
    confirmedVia: (s) => `Confirmed availability via ${s}.`,
    comparedPrefix: 'Compared',
    longStayNote: (n, c) => ` Long stay (${n} nights) verified in ${c} consecutive blocks.`,
    accommTypes: {
      hostel: 'Hostel',
      bnb: 'B&B / Guesthouse',
      guestHouse: 'Guest House',
      apartment: 'Aparthotel / Apartment',
      boutique: 'Boutique Hotel',
      resort: 'Resort',
      vacationRental: 'Apartment / Vacation Rental',
      hotel: 'Hotel',
    },
    platforms: {
      googleHotels: 'Google Hotels (compare all)',
      booking: 'Booking.com (lowest price)',
      airbnb: 'Airbnb (vacation rentals)',
      hostelworld: 'Hostelworld (budget hostels)',
      vrbo: 'Vrbo (apartments & homes)',
    },
    googleHotelsSource: (city) => `Google Hotels — ${city} (Booking, Airbnb, Expedia, Agoda)`,
    bookingSource: (city, g) => `Booking.com — ${city} (${g} ${g === 1 ? 'guest' : 'guests'}, lowest price)`,
    nearbyAirportDest: (km, city) => `Nearby airport ${km} km from ${city}.`,
    nearbyAirportOrigin: (km, city) => `Departure airport ${km} km from ${city}.`,
    liveFarePrefix: (prov, pp, pax, tot) =>
      `Live ${prov} fare: ${pp}€/person × ${pax} ${pax === 1 ? 'person' : 'people'} = ${tot}€ total.`,
    selfTransferNote: (p1, p2, sum, pax, tot, prov) =>
      `2-flight ${prov} self-transfer (${p1}€ + ${p2}€ = ${sum}€/person × ${pax} = ${tot}€). Book both separate tickets via the links below.`,
  },
  es: {
    direct: 'Directo',
    stopSingle: '1 escala',
    stopPlural: 'escalas',
    stopIn: (hub, details) => `1 escala en ${hub}${details}`,
    overnightLayover: 'escala nocturna',
    transferSingle: '1 transbordo',
    transferPlural: 'transbordos',
    legOut: (f, t) => `Ida: ${f} → ${t}`,
    legIn: (f, t) => `Vuelta: ${f} → ${t}`,
    legStageOut: (f, t) => `Etapa 1 (Ida): ${f} → ${t}`,
    legStage: (n, f, t) => `Etapa ${n}: ${f} → ${t}`,
    legStageReturn: (n, f, t) => `Etapa ${n} (Regreso): ${f} → ${t}`,
    transportBanner: (p, m, pt) => `Consultadas todas las operadoras disponibles (${p}) ordenadas por precio ascendente.${m}${pt}`,
    transportMissingLegs: (l) => ` Nota: sin tarifas automáticas en la(s) etapa(s) ${l} — usa los enlaces directos.`,
    transportPtNote: ' También puedes consultar Rede Expressos o CP en los enlaces de abajo.',
    noTransportError: (r) =>
      `No se encontraron transportes automáticos disponibles para ${r} en las fechas elegidas. Consulta los enlaces directos o prueba fechas flexibles.`,
    lodgingBanner: (cnt, first, g, r, tier = 'budget') => {
      const tierLabel =
        tier === 'luxury'
          ? 'de alta gama (Premium · 4–5★)'
          : tier === 'midrange'
            ? 'de gama media (Confort · 3–4★)'
            : 'más baratos (Económico)';
      return `Top 6 alojamientos ${tierLabel} con disponibilidad confirmada${cnt > 1 ? ` en cada una de las ${cnt} ciudades` : ` en ${first}`} (${g} ${g === 1 ? 'huésped' : 'huéspedes'} · ${r} ${r === 1 ? 'habitación' : 'habitaciones'}), con fotos, mapa interactivo y comparación entre Google Hotels, Booking.com, Agoda, Expedia y Vio.`;
    },
    noLodgingError: (c) =>
      `No se encontraron alojamientos con disponibilidad confirmada online en ${c} para esas fechas. Prueba otras fechas o consulta Google Hotels.`,
    selectTransportFirst: 'Selecciona un transporte para cada etapa antes de buscar alojamiento.',
    guestWord: (n) => (n === 1 ? 'huésped' : 'huéspedes'),
    roomWord: (n) => (n === 1 ? 'habitación' : 'habitaciones'),
    nightWord: (n) => (n === 1 ? 'noche' : 'noches'),
    personWord: (n) => (n === 1 ? 'persona' : 'personas'),
    reviewsWord: (n) => `${n} reseñas`,
    perNightShort: '/noche',
    perRoomShort: '/hab.',
    confirmedAvailable: 'Disponible confirmado',
    confirmedVia: (s) => `Disponibilidad confirmada vía ${s}.`,
    comparedPrefix: 'Comparado',
    longStayNote: (n, c) => ` Estancia larga (${n} noches) verificada en ${c} bloques consecutivos.`,
    accommTypes: {
      hostel: 'Hostal / Albergue',
      bnb: 'Alojamiento Local / B&B',
      guestHouse: 'Casa de Huéspedes',
      apartment: 'Apartahotel / Apartamento',
      boutique: 'Hotel Boutique',
      resort: 'Resort',
      vacationRental: 'Apartamento / Alquiler Vacacional',
      hotel: 'Hotel',
    },
    platforms: {
      googleHotels: 'Google Hotels (comparar todas)',
      booking: 'Booking.com (precio más bajo)',
      airbnb: 'Airbnb (alojamiento local)',
      hostelworld: 'Hostelworld (hostales baratos)',
      vrbo: 'Vrbo (apartamentos y casas)',
    },
    googleHotelsSource: (city) => `Google Hotels — ${city} (Booking, Airbnb, Expedia, Agoda)`,
    bookingSource: (city, g) => `Booking.com — ${city} (${g} ${g === 1 ? 'huésped' : 'huéspedes'}, precio más bajo)`,
    nearbyAirportDest: (km, city) => `Aeropuerto cercano a ${km} km de ${city}.`,
    nearbyAirportOrigin: (km, city) => `Aeropuerto de salida a ${km} km de ${city}.`,
    liveFarePrefix: (prov, pp, pax, tot) =>
      `Tarifa real ${prov}: ${pp}€/persona × ${pax} ${pax === 1 ? 'persona' : 'personas'} = ${tot}€ total.`,
    selfTransferNote: (p1, p2, sum, pax, tot, prov) =>
      `Combinación self-transfer de 2 vuelos ${prov} (${p1}€ + ${p2}€ = ${sum}€/persona × ${pax} = ${tot}€). Reserva ambos billetes por separado abajo.`,
  },
  fr: {
    direct: 'Direct',
    stopSingle: '1 escale',
    stopPlural: 'escales',
    stopIn: (hub, details) => `1 escale à ${hub}${details}`,
    overnightLayover: 'escale nocturne',
    transferSingle: '1 correspondance',
    transferPlural: 'correspondances',
    legOut: (f, t) => `Aller : ${f} → ${t}`,
    legIn: (f, t) => `Retour : ${f} → ${t}`,
    legStageOut: (f, t) => `Étape 1 (Aller) : ${f} → ${t}`,
    legStage: (n, f, t) => `Étape ${n} : ${f} → ${t}`,
    legStageReturn: (n, f, t) => `Étape ${n} (Retour) : ${f} → ${t}`,
    transportBanner: (p, m, pt) => `Tous les opérateurs disponibles consultés (${p}) triés par prix croissant.${m}${pt}`,
    transportMissingLegs: (l) => ` Note : pas de tarif automatique sur l'étape ${l} — utilisez les liens directs ci-dessous.`,
    transportPtNote: ' Vous pouvez aussi consulter Rede Expressos ou CP ci-dessous.',
    noTransportError: (r) =>
      `Aucun transport automatique trouvé pour ${r} aux dates choisies. Consultez les liens directs ou essayez des dates flexibles.`,
    lodgingBanner: (cnt, first, g, r, tier = 'budget') => {
      const tierLabel =
        tier === 'luxury'
          ? 'haut de gamme (Premium · 4–5★)'
          : tier === 'midrange'
            ? 'milieu de gamme (Confort · 3–4★)'
            : 'les moins chers (Économique)';
      return `Top 6 des hébergements ${tierLabel} avec disponibilité confirmée${cnt > 1 ? ` dans chacune des ${cnt} villes` : ` à ${first}`} (${g} ${g === 1 ? 'voyageur' : 'voyageurs'} · ${r} ${r === 1 ? 'chambre' : 'chambres'}), avec photos, carte interactive et comparaison Google Hotels, Booking.com, Agoda, Expedia et Vio.`;
    },
    noLodgingError: (c) =>
      `Aucun hébergement disponible confirmé en ligne à ${c} pour ces dates. Essayez d'autres dates ou consultez Google Hotels.`,
    selectTransportFirst: "Sélectionnez un transport pour chaque étape avant de chercher l'hébergement.",
    guestWord: (n) => (n === 1 ? 'voyageur' : 'voyageurs'),
    roomWord: (n) => (n === 1 ? 'chambre' : 'chambres'),
    nightWord: (n) => (n === 1 ? 'nuit' : 'nuits'),
    personWord: (n) => (n === 1 ? 'personne' : 'personnes'),
    reviewsWord: (n) => `${n} avis`,
    perNightShort: '/nuit',
    perRoomShort: '/ch.',
    confirmedAvailable: 'Disponibilité confirmée',
    confirmedVia: (s) => `Disponibilité confirmée via ${s}.`,
    comparedPrefix: 'Comparé',
    longStayNote: (n, c) => ` Long séjour (${n} nuits) vérifié en ${c} blocs consécutifs.`,
    accommTypes: {
      hostel: 'Auberge de jeunesse',
      bnb: "Chambre d'hôtes / B&B",
      guestHouse: "Maison d'hôtes",
      apartment: 'Appart-hôtel / Appartement',
      boutique: 'Hôtel Boutique',
      resort: 'Resort',
      vacationRental: 'Appartement / Location',
      hotel: 'Hôtel',
    },
    platforms: {
      googleHotels: 'Google Hotels (tout comparer)',
      booking: 'Booking.com (prix le plus bas)',
      airbnb: 'Airbnb (locations locales)',
      hostelworld: 'Hostelworld (auberges pas chères)',
      vrbo: 'Vrbo (appartements et maisons)',
    },
    googleHotelsSource: (city) => `Google Hotels — ${city} (Booking, Airbnb, Expedia, Agoda)`,
    bookingSource: (city, g) => `Booking.com — ${city} (${g} ${g === 1 ? 'voyageur' : 'voyageurs'}, prix le plus bas)`,
    nearbyAirportDest: (km, city) => `Aéroport voisin à ${km} km de ${city}.`,
    nearbyAirportOrigin: (km, city) => `Aéroport de départ à ${km} km de ${city}.`,
    liveFarePrefix: (prov, pp, pax, tot) =>
      `Tarif réel ${prov} : ${pp}€/pers. × ${pax} = ${tot}€ au total.`,
    selfTransferNote: (p1, p2, sum, pax, tot, prov) =>
      `Combinaison self-transfer 2 vols ${prov} (${p1}€ + ${p2}€ = ${sum}€/pers. × ${pax} = ${tot}€). Réservez les 2 billets séparément ci-dessous.`,
  },
  de: {
    direct: 'Direkt',
    stopSingle: '1 Stopp',
    stopPlural: 'Stopps',
    stopIn: (hub, details) => `1 Stopp in ${hub}${details}`,
    overnightLayover: 'Übernachtungsstopp',
    transferSingle: '1 Umstieg',
    transferPlural: 'Umstiege',
    legOut: (f, t) => `Hinfahrt: ${f} → ${t}`,
    legIn: (f, t) => `Rückfahrt: ${f} → ${t}`,
    legStageOut: (f, t) => `Etappe 1 (Hinfahrt): ${f} → ${t}`,
    legStage: (n, f, t) => `Etappe ${n}: ${f} → ${t}`,
    legStageReturn: (n, f, t) => `Etappe ${n} (Rückfahrt): ${f} → ${t}`,
    transportBanner: (p, m, pt) => `Alle verfügbaren Anbieter geprüft (${p}) und nach günstigstem Preis sortiert.${m}${pt}`,
    transportMissingLegs: (l) => ` Hinweis: keine automatischen Tarife für Etappe(n) ${l} — nutze die Direktlinks.`,
    transportPtNote: ' Du kannst auch Rede Expressos oder CP über die Links unten prüfen.',
    noTransportError: (r) =>
      `Für ${r} wurden an diesen Daten keine automatischen Verbindungen gefunden. Nutze die Direktlinks oder probiere flexible Daten.`,
    lodgingBanner: (cnt, first, g, r, tier = 'budget') => {
      const tierLabel =
        tier === 'luxury'
          ? 'gehobene Unterkünfte (Premium · 4–5★)'
          : tier === 'midrange'
            ? 'Mittelklasse-Unterkünfte (Komfort · 3–4★)'
            : 'günstigste Unterkünfte (Günstig)';
      return `Top 6 ${tierLabel} mit bestätigter Verfügbarkeit${cnt > 1 ? ` in jeder der ${cnt} Städte` : ` in ${first}`} (${g} ${g === 1 ? 'Gast' : 'Gäste'} · ${r} ${r === 1 ? 'Zimmer' : 'Zimmer'}), mit Fotos, interaktiver Karte und Vergleich über Google Hotels, Booking.com, Agoda, Expedia & Vio.`;
    },
    noLodgingError: (c) =>
      `Keine online bestätigten Unterkünfte in ${c} für die gewählten Daten gefunden. Probiere andere Daten oder prüfe Google Hotels.`,
    selectTransportFirst: 'Wähle zuerst einen Transport für jede Etappe aus.',
    guestWord: (n) => (n === 1 ? 'Gast' : 'Gäste'),
    roomWord: () => 'Zimmer',
    nightWord: (n) => (n === 1 ? 'Nacht' : 'Nächte'),
    personWord: (n) => (n === 1 ? 'Person' : 'Personen'),
    reviewsWord: (n) => `${n} Bewertungen`,
    perNightShort: '/Nacht',
    perRoomShort: '/Zi.',
    confirmedAvailable: 'Verfügbar bestätigt',
    confirmedVia: (s) => `Verfügbarkeit bestätigt über ${s}.`,
    comparedPrefix: 'Verglichen',
    longStayNote: (n, c) => ` Langzeitaufenthalt (${n} Nächte) in ${c} Blöcken geprüft.`,
    accommTypes: {
      hostel: 'Hostel',
      bnb: 'Pension / B&B',
      guestHouse: 'Gästehaus',
      apartment: 'Aparthotel / Apartment',
      boutique: 'Boutique-Hotel',
      resort: 'Resort',
      vacationRental: 'Ferienwohnung / Apartment',
      hotel: 'Hotel',
    },
    platforms: {
      googleHotels: 'Google Hotels (alle vergleichen)',
      booking: 'Booking.com (günstigster Preis)',
      airbnb: 'Airbnb (Ferienwohnungen)',
      hostelworld: 'Hostelworld (günstige Hostels)',
      vrbo: 'Vrbo (Apartments & Häuser)',
    },
    googleHotelsSource: (city) => `Google Hotels — ${city} (Booking, Airbnb, Expedia, Agoda)`,
    bookingSource: (city, g) => `Booking.com — ${city} (${g} ${g === 1 ? 'Gast' : 'Gäste'}, günstigster Preis)`,
    nearbyAirportDest: (km, city) => `Flughafen in ${km} km Entfernung zu ${city}.`,
    nearbyAirportOrigin: (km, city) => `Abflughafen in ${km} km Entfernung zu ${city}.`,
    liveFarePrefix: (prov, pp, pax, tot) =>
      `Live-Tarif ${prov}: ${pp}€/Person × ${pax} = ${tot}€ gesamt.`,
    selfTransferNote: (p1, p2, sum, pax, tot, prov) =>
      `2-Flug-Self-Transfer ${prov} (${p1}€ + ${p2}€ = ${sum}€/Person × ${pax} = ${tot}€). Beide Tickets separat unten buchen.`,
  },
};

export function serverT(lang?: AppLanguage | string): ServerI18n {
  return DICTS[safeLang(lang)];
}

export function googleHl(lang?: AppLanguage | string): string {
  const l = safeLang(lang);
  if (l === 'en') return 'en';
  if (l === 'es') return 'es';
  if (l === 'fr') return 'fr';
  if (l === 'de') return 'de';
  return 'pt-PT';
}
