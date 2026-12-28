import type { AppLanguage } from '../types/trip';

export const LANGUAGE_META: Record<AppLanguage, { label: string; native: string; code: string }> = {
  pt: { label: 'Português', native: 'PT', code: 'pt-PT' },
  en: { label: 'English', native: 'EN', code: 'en-GB' },
  es: { label: 'Español', native: 'ES', code: 'es-ES' },
  fr: { label: 'Français', native: 'FR', code: 'fr-FR' },
  de: { label: 'Deutsch', native: 'DE', code: 'de-DE' },
};

export const MONTH_NAMES_BY_LANG: Record<AppLanguage, string[]> = {
  pt: ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  es: ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'],
  fr: ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'],
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
};

export interface Translations {
  // Topbar & Hero
  tagline: string;
  navPlanner: string;
  navSupport: string;
  navLogin: string;
  navRegister: string;
  navLogout: string;
  heroPill: string;
  heroTitlePlanner: string;
  heroDescPlanner: string;
  heroTitleProfile: string;
  heroDescProfile: string;
  heroTitleSupport: string;
  heroDescSupport: string;
  footerDesc: string;

  // Stepper
  stepTrip: string;
  stepTransport: string;
  stepLodging: string;
  stepGuide: string;

  // Loading
  loadingTransportTitle: string;
  loadingTransportDetail: string;
  loadingExploreTitle: string;
  loadingExploreDetail: string;
  loadingLodgingTitle: string;
  loadingLodgingDetail: string;
  loadingGuideTitle: string;
  loadingGuideDetail: string;

  // SearchStep
  whereTo: string;
  multicityTitle: string;
  tripRoundtrip: string;
  tripOneway: string;
  tripMulticity: string;
  swap: string;
  originLabel: string;
  originMultiLabel: string;
  destinationLabel: string;
  originPlaceholder: string;
  destinationPlaceholder: string;
  cityLabel: string;
  nightsLabel: string;
  nightSingular: string;
  nightPlural: string;
  addCity: string;
  removeCity: string;
  routePreview: string;
  howManyPeople: string;
  travelerSingular: string;
  travelerPlural: string;
  adults: string;
  adultsHint: string;
  children: string;
  childrenHint: string;
  childAgesTitle: string;
  childAgesHint: string;
  childNumberLabel: string;
  ageUnderOne: string;
  ageOneYear: string;
  ageYearsSuffix: string;
  ageBandInfant: string;
  ageBandChild: string;
  ageBandTeen: string;
  whenLabel: string;
  exactDates: string;
  flexibleDates: string;
  departureDate: string;
  returnDate: string;
  calculatedReturn: string;
  stayNightsOneway: string;
  stayNightsHint: string;
  monthLabel: string;
  depMonthLabel: string;
  retMonthLabel: string;
  nightsCountLabel: string;
  zeroNightsBadge: string;
  zeroNightsHint: string;
  crossMonthHint: string;
  crossMonthMinNightsHint: string;
  totalNightsLabel: string;
  distributedAcross: string;
  flexibleHint: string;
  step1Footer: string;
  searchTransportsBtn: string;
  searchLegsBtn: string;

  // TransportStep
  transportsHeading: string;
  transportsSubRoundtrip: string;
  transportsSubOneway: string;
  transportsSubMulticity: string;
  bestPriceByMode: string;
  bestPriceByModeOneway: string;
  cheapest: string;
  cheapestInMode: string;
  selectCheapestMode: string;
  selectedMode: string;
  perPerson: string;
  groupTotal: string;
  arrivesOn: string;
  goDirectTo: string;
  compareGoogleFlights: string;
  stagesTitle: string;
  stagesHint: string;
  selectCheapestAll: string;
  stageWord: string;
  optionsCount: string;
  otherOperators: string;
  allModesAscending: string;
  modeAviao: string;
  modeAutocarro: string;
  modeComboio: string;
  modeFerry: string;
  modeOutro: string;
  waitFlexibleOut: string;
  noOptionsFilter: string;
  noAutoFares: string;
  bookExternalBtn: string;
  bookedExternalDone: string;
  changeTrip: string;
  transportsTotal: string;
  chooseStagesToContinue: string;
  chooseOutboundToContinue: string;
  searchLodgingBtn: string;
  skipLodgingGuideBtn: string;
  infantShortSingular: string;
  infantShortPlural: string;
  seatShortSingular: string;
  seatShortPlural: string;

  // LodgingStep & Map
  lodgingIn: string;
  lodgingInCities: string;
  lodgingMultiSub: string;
  lodgingSingleSub: string;
  citiesChosen: string;
  showingCity: string;
  searchAlsoIn: string;
  personSingular: string;
  personPlural: string;
  noAutoLodging: string;
  available: string;
  checkInFrom: string;
  checkOutUntil: string;
  goDirectBooking: string;
  viewOnMap: string;
  viewOffers: string;
  perNight: string;
  roomsWord: string;
  priceOnSite: string;
  mapTitle: string;
  mapSub: string;
  mapClickHint: string;
  mapSelected: string;
  mapNoCoords: string;
  mapShowingPartial: string;
  mapTooltipCta: string;
  changeTransports: string;
  lodgingLabel: string;
  tripTotalLabel: string;
  chooseLodgingHint: string;
  chosenLodgingsCount: string;
  generateGuideBtn: string;

  // GuideStep
  downloadPdfFull: string;
  downloadPdfShort: string;
  savedToFavoritesView: string;
  saveToFavorites: string;
  savingLabel: string;
  loginToSaveFavorites: string;
  aboutDestination: string;
  tripSummaryReserves: string;
  importantWarnings: string;
  detailedAttractions: string;
  kmFromCenter: string;
  localPracticalInfo: string;
  gettingAround: string;
  gastronomy: string;
  usefulTips: string;
  changeLodging: string;
  newTrip: string;
  kindTransporte: string;
  kindAlojamento: string;
  kindAtividade: string;
  kindRefeicao: string;
  kindAviso: string;
  extrasTitle: string;
  extrasSub: string;
  extrasZeroFeesNote: string;
  findTickets: string;

  // AuthModal & Registration Rules
  authWelcomeBack: string;
  authCreateTitle: string;
  authDefaultSub: string;
  authLoginTab: string;
  authRegisterTab: string;
  authNameLabel: string;
  authEmailLabel: string;
  authPasswordLabel: string;
  authConfirmPasswordLabel: string;
  authPasswordPlaceholder: string;
  authConfirmPlaceholder: string;
  authLoginBtn: string;
  authRegisterBtn: string;
  authProcessing: string;
  rulesHeading: string;
  ruleMin8: string;
  ruleUpper: string;
  ruleLower: string;
  ruleNumber: string;
  ruleSpecial: string;
  rulePasswordsMatch: string;
  rulePasswordsMismatch: string;
  ruleAcceptTerms: string;
  ruleViewTerms: string;
  ruleHideTerms: string;
  termsBody: string;

  // ProfileView
  savedTripSingular: string;
  savedTripPlural: string;
  backToPlanner: string;
  yourFavoritesTitle: string;
  yourFavoritesSub: string;
  loadingFavorites: string;
  loadingFavoritesSub: string;
  noFavoritesTitle: string;
  noFavoritesSub: string;
  planFirstTrip: string;
  savedOn: string;
  estimatedTotal: string;
  transportsWord: string;
  lodgingsWord: string;
  bookLink: string;
  lodgingLink: string;
  openFullGuide: string;
  removeBtn: string;

  // SupportView
  supportTitle: string;
  supportSub: string;
  supportDirectEmail: string;
  supportDirectHint: string;
  supportCategory: string;
  supportCatBooking: string;
  supportCatTech: string;
  supportCatSuggestion: string;
  supportCatPartnership: string;
  supportCatOther: string;
  supportSubject: string;
  supportSubjectPh: string;
  supportMessage: string;
  supportMessagePh: string;
  supportSendBtn: string;
  supportSending: string;
  supportSuccessTitle: string;
  supportSuccessBody: string;
  supportSendAnother: string;
  supportFaqTitle: string;
  supportFaq1Q: string;
  supportFaq1A: string;
  supportFaq2Q: string;
  supportFaq2A: string;
  supportFaq3Q: string;
  supportFaq3A: string;

  // Shared
  liveSearchHeader: string;
  sourcesConsulted: string;
  errorOriginRequired: string;
  errorDestinationRequired: string;
  errorReturnAfterDep: string;
  errorMulticityStops: string;
  shareTrip: string;
  shareWhatsApp: string;
  shareCopyLink: string;
  shareCopied: string;
  shareTripBannerTitle: string;
  shareTripBannerCta: string;
  gygExploreTitle: string;
  gygExploreSub: string;
  gygDestWidgetTitle: string;
  popularPlacesHeading: string;
  installAppBtn: string;
  installAppFooterBtn: string;
  installMobileBannerTitle: string;
  installMobileBannerSub: string;
  installModalTitle: string;
  installModalSub: string;
  installBenefitFast: string;
  installBenefitFree: string;
  installBenefitNoStore: string;
  installDirectBtn: string;
  installAlreadyDone: string;
  installIosStep1: string;
  installIosStep2: string;
  installIosStep3: string;
  installAndroidStep1: string;
  installAndroidStep2: string;
  installAndroidStep3: string;
  installQrTitle: string;
  installQrDesc: string;
  heroBadgeZeroFees: string;
  heroBadgeAllModes: string;
  heroBadgeRyanair: string;
  heroBadgePdf: string;
  featuredRoutesTitle: string;
  featuredRoutesSub: string;
  featuredRoutesCta: string;
  compareGoogleHotels: string;
  featuredTagRyanair: string;
  featuredTagPlaneBus: string;
  featuredTagCityBreak: string;
  featuredTagWeekend: string;
  featuredTagTrainBus: string;
  featuredTagMulti: string;
  manualOperator: string;
  manualTotalPrice: string;
  manualOutbound: string;
  manualReturn: string;
  manualFlightFallback: string;
  manualAsTicket: string;
  externalBooking: string;
  closeLabel: string;
  errorUnexpected: string;
  errorAuthFailed: string;
  errorSaveFav: string;
  errorRemoveFav: string;
  flexBestDatesTitle: string;
  flexBestDatesSub: string;
  flexBestDatesMultiSub: string;
  flexSelectBestPair: string;
  flexSelectedBestPair: string;
  flexShowAllDates: string;
  flexBackToBestDates: string;
  flexShowingWindow: string;
  exploreAllOption: string;
  exploreAllOptionSub: string;
  exploreHeading: string;
  exploreCountryHeading: string;
  exploreBackCountries: string;
  exploreTabCountries: string;
  exploreTabCities: string;
  exploreOnlyDirect: string;
  exploreFilterPlaceholder: string;
  exploreFlightsFrom: string;
  exploreDirectLabel: string;
  exploreStopsLabel: string;
  exploreCityCountSingular: string;
  exploreCityCountPlural: string;
  exploreNoResults: string;
  exploreBackToExplore: string;
  heroPanelBadge: string;
  heroPanelTitle: string;
  heroStatFeesVal: string;
  heroStatFeesLabel: string;
  heroStatExploreVal: string;
  heroStatExploreLabel: string;
  heroStatModesVal: string;
  heroStatModesLabel: string;
  heroStatPdfVal: string;
  heroStatPdfLabel: string;
  heroPanelCta: string;
  howItWorksTitle: string;
  howItWorksSub: string;
  howStep1Title: string;
  howStep1Desc: string;
  howStep2Title: string;
  howStep2Desc: string;
  howStep3Title: string;
  howStep3Desc: string;
  howStep4Title: string;
  howStep4Desc: string;
  continueWithoutTransport: string;
  continueWithoutTransportHint: string;
  continueWithoutLodging: string;
  continueWithoutLodgingHint: string;
  lodgingTierLabel: string;
  lodgingTierBudget: string;
  lodgingTierBudgetDesc: string;
  lodgingTierMidrange: string;
  lodgingTierMidrangeDesc: string;
  lodgingTierLuxury: string;
  lodgingTierLuxuryDesc: string;
  lodgingTierLoading: string;
  mapStyleMap: string;
  mapStyleSatellite: string;
  mapResetView: string;
  mapStaysCount: string;
  mapAvailable: string;
  mapOpenStayBtn: string;
  mapSelectStayBtn: string;
  mapSelectedStayBtn: string;
  noTransportIncluded: string;
  noLodgingIncluded: string;
}

const pt: Translations = {
  tagline: 'fairtryp.com · Flights & Stays · Zero Fees',
  navPlanner: 'Planeador',
  navSupport: 'Suporte',
  navLogin: 'Entrar',
  navRegister: 'Registar',
  navLogout: 'Sair',
  heroPill: 'FairTryp · Pesquisa online em tempo real',
  heroTitlePlanner: 'Diga para onde quer ir. Nós encontramos o mais barato.',
  heroDescPlanner:
    'Ida e volta, apenas ida ou multidestino — todas as operadoras ordenadas por preço crescente, alojamentos com fotos e mapa de preços, e guia em PDF.',
  heroTitleProfile: 'O seu perfil e viagens favoritas.',
  heroDescProfile:
    'Aceda a todas as viagens completas que guardou — transportes, alojamentos e guias em PDF prontos a levar.',
  heroTitleSupport: 'Como podemos ajudar?',
  heroDescSupport:
    'Envie a sua questão diretamente para a equipa FairTryp em support@fairtryp.com.',
  footerDesc: 'Pesquisa online de transportes, alojamentos com mapa de preços e guias de viagem em PDF.',

  stepTrip: 'Viagem',
  stepTransport: 'Transportes',
  stepLodging: 'Alojamento',
  stepGuide: 'Guia PDF',

  loadingTransportTitle: 'A pesquisar todas as operadoras online…',
  loadingTransportDetail:
    'A consultar horários e tarifas reais ao vivo em autocarro, comboio e avião, ordenados por preço crescente.',
  loadingExploreTitle: 'A explorar todos os destinos mais baratos…',
  loadingExploreDetail:
    'A comparar tarifas reais em dezenas de países e cidades a partir da sua origem, ordenados por preço crescente.',
  loadingLodgingTitle: 'A pesquisar os 6 alojamentos mais baratos com fotos e mapa…',
  loadingLodgingDetail:
    'A comparar tarifas reais em Booking.com, Google Hotels, Agoda, Expedia e Vio com disponibilidade confirmada.',
  loadingGuideTitle: 'A preparar o guia de viagem detalhado…',
  loadingGuideDetail:
    'A recolher pontos turísticos reais e a cruzar todos os transportes com check-in e check-out.',

  whereTo: 'Para onde quer ir?',
  multicityTitle: 'Roteiro multidestino',
  tripRoundtrip: 'Ida e volta',
  tripOneway: 'Apenas ida',
  tripMulticity: 'Multidestino',
  swap: 'Trocar',
  originLabel: 'Partida de',
  originMultiLabel: 'Cidade de partida (e regresso final)',
  destinationLabel: 'Destino',
  originPlaceholder: 'Ex: Lisboa',
  destinationPlaceholder: 'Ex: Porto, Madrid, Roma, Paris...',
  cityLabel: 'Cidade',
  nightsLabel: 'Noites',
  nightSingular: 'noite',
  nightPlural: 'noites',
  addCity: 'Adicionar cidade',
  removeCity: 'Remover cidade',
  routePreview: 'Rota',
  howManyPeople: 'Quantas pessoas?',
  travelerSingular: 'viajante',
  travelerPlural: 'viajantes',
  adults: 'Adultos',
  adultsHint: '18 anos ou mais',
  children: 'Crianças',
  childrenHint: '0 a 17 anos (idade altera o preço)',
  childAgesTitle: 'Idades das crianças na data da viagem',
  childAgesHint: 'As idades ajustam tarifas de bebés (<2), crianças (2–11), jovens (12–17) e quartos de hotel.',
  childNumberLabel: 'Criança',
  ageUnderOne: '< 1 ano',
  ageOneYear: '1 ano',
  ageYearsSuffix: 'anos',
  ageBandInfant: 'Bebé',
  ageBandChild: 'Criança',
  ageBandTeen: 'Jovem',
  whenLabel: 'Quando?',
  exactDates: 'Datas exatas',
  flexibleDates: 'Datas flexíveis',
  departureDate: 'Data de partida',
  returnDate: 'Regresso',
  calculatedReturn: 'Regresso calculado',
  stayNightsOneway: 'Noites de alojamento no destino',
  stayNightsHint: 'Use 0 noites se não precisar de alojamento (passa diretamente para o guia PDF).',
  monthLabel: 'Mês',
  depMonthLabel: 'Mês de ida',
  retMonthLabel: 'Mês de volta',
  nightsCountLabel: 'Número de noites',
  zeroNightsBadge: '0 noites · sem alojamento',
  zeroNightsHint: 'Com 0 noites (bate-volta / sem hotel), o passo de alojamento é saltado automaticamente para o guia em PDF.',
  crossMonthHint: 'Ida em {dep} e volta em {ret}: calculamos automaticamente as datas mais baratas entre os dois meses.',
  crossMonthMinNightsHint: 'Entre {dep} e {ret} o mínimo são {min} noites (o nº de noites escolhido é inferior — ajuste as noites ou emparelhamos as datas mais baratas entre os dois meses).',
  totalNightsLabel: 'Total de noites',
  distributedAcross: 'noites distribuídas por',
  flexibleHint:
    'O agente consulta automaticamente as operadoras nesse mês e ordena os resultados do mais barato para o mais caro.',
  step1Footer:
    'Passo 1 de 4 · Pesquisa online em todas as operadoras (autocarro, comboio, avião) ordenadas por preço crescente.',
  searchTransportsBtn: 'Pesquisar transportes',
  searchLegsBtn: 'Pesquisar {n} etapas',

  transportsHeading: 'Transportes',
  transportsSubRoundtrip:
    'Todas as operadoras disponíveis ordenadas por preço crescente. Escolha uma ida e uma volta.',
  transportsSubOneway:
    'Viagem apenas de ida · todas as operadoras ordenadas por preço crescente. Escolha o seu transporte.',
  transportsSubMulticity:
    'Todas as operadoras ordenadas por preço crescente. Escolha 1 transporte em cada uma das {n} etapas.',
  bestPriceByMode: 'Melhor preço real por meio de transporte disponível (ida + volta)',
  bestPriceByModeOneway: 'Melhor preço real por meio de transporte disponível (apenas ida)',
  cheapest: 'Mais barata',
  cheapestInMode: 'Mais barata em {mode}',
  selectCheapestMode: 'Selecionar {mode} mais barato',
  selectedMode: '✓ {mode} selecionado',
  perPerson: '/pessoa',
  groupTotal: 'total do grupo',
  arrivesOn: 'chega a',
  goDirectTo: 'Ir direto para',
  compareGoogleFlights: 'Comparar no Google Voos',
  stagesTitle: 'Etapas da viagem ({done}/{total} escolhidas)',
  stagesHint: 'Escolha a opção mais conveniente em cada percurso ou selecione automaticamente a mais barata em todas.',
  selectCheapestAll: 'Selecionar mais barata em todas as etapas',
  stageWord: 'Etapa',
  optionsCount: '{n} opções',
  otherOperators: 'Consultar também outras operadoras nesta rota:',
  allModesAscending: 'Todos os meios (preço crescente)',
  modeAviao: 'Avião',
  modeAutocarro: 'Autocarro',
  modeComboio: 'Comboio',
  modeFerry: 'Ferry',
  modeOutro: 'Outro',
  waitFlexibleOut: 'Escolha primeiro a ida: a volta mostra automaticamente os dias com {n} noites de estadia.',
  noOptionsFilter: 'Sem opções para o filtro de meio de transporte escolhido.',
  noAutoFares: 'Sem tarifas automáticas encontradas nesta etapa ({from} → {to}) para {date}.',
  bookExternalBtn: 'Vou reservar esta etapa à parte (continuar para alojamento)',
  bookedExternalDone: '✓ Etapa marcada como reserva externa',
  changeTrip: 'Alterar viagem',
  transportsTotal: 'Total transportes',
  chooseStagesToContinue: 'Escolhidas {done} de {total} etapas para continuar',
  chooseOutboundToContinue: 'Escolha um transporte de ida para continuar',
  searchLodgingBtn: 'Procurar alojamento',
  skipLodgingGuideBtn: 'Gerar guia PDF (sem alojamento)',
  infantShortSingular: 'bebé',
  infantShortPlural: 'bebés',
  seatShortSingular: 'lugar',
  seatShortPlural: 'lugares',

  lodgingIn: 'Alojamento em {city}',
  lodgingInCities: 'Alojamento nas {n} cidades',
  lodgingMultiSub:
    'Escolha 1 alojamento em cada cidade. Em baixo pode ver todos no mapa interativo e clicar nos pins de preço para abrir cada alojamento.',
  lodgingSingleSub: 'Check-in a {in} · check-out a {out} ({nights}) · as datas seguem o transporte escolhido.',
  citiesChosen: 'Cidades da viagem ({done}/{total} alojamentos escolhidos)',
  showingCity: 'A mostrar {city}: check-in {in} → check-out {out} ({nights}).',
  searchAlsoIn: 'Pesquisar também em {city} ({guests}):',
  personSingular: 'pessoa',
  personPlural: 'pessoas',
  noAutoLodging: 'Não foram encontrados alojamentos automáticos disponíveis em {city} para estas datas.',
  available: 'Disponível',
  checkInFrom: 'Check-in a partir das',
  checkOutUntil: 'check-out até às',
  goDirectBooking: 'Ir direto para reserva',
  viewOnMap: 'Ver no mapa',
  viewOffers: 'Ver ofertas',
  perNight: '/noite',
  roomsWord: 'quartos',
  priceOnSite: 'Preço no site',
  mapTitle: 'Mapa dos alojamentos em {city}',
  mapSub: 'Cada pin mostra a localização real e o preço total da estadia.',
  mapClickHint: 'Clique em qualquer pin para ir diretamente para a página do alojamento.',
  mapSelected: 'Selecionado',
  mapNoCoords: 'Coordenadas exatas indisponíveis para estes alojamentos; abra diretamente no Google Maps ou na página de reserva.',
  mapShowingPartial: 'A mostrar {shown} de {total} alojamentos com coordenadas GPS confirmadas.',
  mapTooltipCta: 'Clique no pin para abrir a página do alojamento ↗',
  changeTransports: 'Alterar transportes',
  lodgingLabel: 'Alojamento',
  tripTotalLabel: 'Total viagem',
  chooseLodgingHint: 'Escolha um dos 6 alojamentos para gerar o guia em PDF',
  chosenLodgingsCount: 'Escolhidos {done} de {total} alojamentos',
  generateGuideBtn: 'Gerar guia de viagem',

  downloadPdfFull: 'Descarregar guia completo em PDF',
  downloadPdfShort: 'Descarregar PDF',
  savedToFavoritesView: 'Guardada nos favoritos · Ver perfil',
  saveToFavorites: 'Guardar viagem nos favoritos',
  savingLabel: 'A guardar…',
  loginToSaveFavorites: 'Entrar para guardar nos favoritos',
  aboutDestination: 'Sobre o destino',
  tripSummaryReserves: 'Resumo da viagem e reservas',
  importantWarnings: 'Avisos importantes',
  detailedAttractions: 'Pontos turísticos detalhados ({n})',
  kmFromCenter: 'km do centro',
  localPracticalInfo: 'Informação prática local',
  gettingAround: 'Como circular:',
  gastronomy: 'Gastronomia:',
  usefulTips: 'Dicas úteis',
  changeLodging: 'Alterar alojamento',
  newTrip: 'Nova viagem',
  kindTransporte: 'Transporte',
  kindAlojamento: 'Alojamento',
  kindAtividade: 'Ponto Turístico',
  kindRefeicao: 'Refeição',
  kindAviso: 'Aviso',
  extrasTitle: 'Extras recomendados para a sua viagem',
  extrasSub: 'Sugestões úteis adaptadas ao seu destino e tipo de ligação — sem qualquer taxa extra.',
  extrasZeroFeesNote: 'Zero taxas adicionais: paga exatamente o mesmo preço dos sites oficiais (parceiros FairTryp).',
  findTickets: 'Ver bilhetes',

  authWelcomeBack: 'Bem-vindo de volta',
  authCreateTitle: 'Criar conta FairTryp',
  authDefaultSub: 'Guarde viagens completas (transportes, alojamentos e guia PDF) nos favoritos do seu perfil.',
  authLoginTab: 'Entrar',
  authRegisterTab: 'Registar',
  authNameLabel: 'Nome completo',
  authEmailLabel: 'Email',
  authPasswordLabel: 'Palavra-passe',
  authConfirmPasswordLabel: 'Confirmar palavra-passe',
  authPasswordPlaceholder: 'Mínimo 8 caracteres fortes',
  authConfirmPlaceholder: 'Repita a palavra-passe',
  authLoginBtn: 'Entrar na minha conta',
  authRegisterBtn: 'Criar conta gratuita',
  authProcessing: 'A processar…',
  rulesHeading: 'Regras da conta e segurança da palavra-passe:',
  ruleMin8: 'Pelo menos 8 caracteres',
  ruleUpper: '1 letra maiúscula (A–Z)',
  ruleLower: '1 letra minúscula (a–z)',
  ruleNumber: '1 número (0–9)',
  ruleSpecial: '1 caráter especial (!@#$%...)',
  rulePasswordsMatch: 'As palavras-passe coincidem',
  rulePasswordsMismatch: 'As palavras-passe não coincidem',
  ruleAcceptTerms: 'Li e aceito as Regras de Utilização e a Política de Privacidade da FairTryp',
  ruleViewTerms: 'Ver regras',
  ruleHideTerms: 'Ocultar regras',
  termsBody:
    '1) A FairTryp compara preços online sem taxas adicionais — todas as reservas são feitas diretamente nos sites oficiais das operadoras e plataformas de alojamento. 2) A conta destina-se a uso pessoal para guardar viagens favoritas. 3) Os dados fornecidos (nome e email) são usados exclusivamente para autenticação e suporte em support@fairtryp.com.',

  savedTripSingular: 'viagem guardada',
  savedTripPlural: 'viagens guardadas',
  backToPlanner: 'Voltar ao planeador',
  yourFavoritesTitle: 'As suas viagens favoritas',
  yourFavoritesSub:
    'Cada viagem guardada conserva os transportes escolhidos, os alojamentos com links diretos e o guia completo em PDF.',
  loadingFavorites: 'A carregar favoritos…',
  loadingFavoritesSub: 'A obter as suas viagens guardadas.',
  noFavoritesTitle: 'Ainda não tem viagens guardadas',
  noFavoritesSub:
    'Pesquise transportes e alojamentos no planeador FairTryp, gere o guia em PDF e clique em Guardar nos favoritos.',
  planFirstTrip: 'Planear primeira viagem',
  savedOn: 'Guardada a',
  estimatedTotal: 'total estimado',
  transportsWord: 'Transportes',
  lodgingsWord: 'Alojamentos',
  bookLink: 'Reservar',
  lodgingLink: 'Alojamento',
  openFullGuide: 'Ver guia completo',
  removeBtn: 'Remover',

  supportTitle: 'Suporte FairTryp',
  supportSub: 'Tem uma dúvida, problema técnico ou sugestão? A sua mensagem é enviada diretamente para support@fairtryp.com.',
  supportDirectEmail: 'Email direto de suporte',
  supportDirectHint: 'Respondemos habitualmente em menos de 24 horas úteis.',
  supportCategory: 'Tipo de pedido',
  supportCatBooking: 'Dúvida sobre transportes ou alojamentos',
  supportCatTech: 'Problema técnico no site',
  supportCatSuggestion: 'Sugestão de melhoria',
  supportCatPartnership: 'Parcerias / Comercial',
  supportCatOther: 'Outro assunto',
  supportSubject: 'Assunto',
  supportSubjectPh: 'Ex: Dúvida sobre ligação de comboio ou reserva',
  supportMessage: 'Mensagem',
  supportMessagePh: 'Descreva a sua questão com o máximo de detalhe possível…',
  supportSendBtn: 'Enviar para support@fairtryp.com',
  supportSending: 'A enviar…',
  supportSuccessTitle: 'Mensagem enviada com sucesso!',
  supportSuccessBody: 'Recebemos o seu pedido em support@fairtryp.com e entraremos em contacto para {email}.',
  supportSendAnother: 'Enviar outra mensagem',
  supportFaqTitle: 'Perguntas frequentes',
  supportFaq1Q: 'A FairTryp cobra alguma comissão?',
  supportFaq1A: 'Não. A FairTryp compara preços reais online com zero taxas adicionais e redireciona-o diretamente para o site oficial da operadora ou plataforma de alojamento.',
  supportFaq2Q: 'Como altero ou cancelo uma reserva?',
  supportFaq2A: 'Como a reserva é concluída diretamente na companhia aérea, operadora de autocarro/comboio ou plataforma de alojamento, alterações e cancelamentos são geridos com essa entidade.',
  supportFaq3Q: 'Posso guardar os meus roteiros e guias PDF?',
  supportFaq3A: 'Sim! Crie uma conta gratuita e clique em "Guardar viagem nos favoritos" no Passo 4 para manter transportes, alojamentos e guia PDF sempre disponíveis no seu perfil.',

  liveSearchHeader: 'Pesquisa online em tempo real',
  sourcesConsulted: 'Fontes consultadas:',
  errorOriginRequired: 'Indique o local de partida.',
  errorDestinationRequired: 'Indique o destino.',
  errorReturnAfterDep: 'A data de regresso tem de ser depois da data de ida.',
  errorMulticityStops: 'Em viagens multidestino, preencha pelo menos 2 cidades de destino.',
  shareTrip: 'Partilhar viagem',
  shareWhatsApp: 'WhatsApp',
  shareCopyLink: 'Copiar link',
  shareCopied: 'Link copiado!',
  shareTripBannerTitle: 'Viagem partilhada pronta a pesquisar',
  shareTripBannerCta: 'Pesquisar preços agora',
  gygExploreTitle: 'Experiências e bilhetes sem filas em destaque',
  gygExploreSub: 'Explore tours, entradas prioritárias e atividades reais com cancelamento gratuito até 24h (via GetYourGuide).',
  gygDestWidgetTitle: 'Tours e bilhetes disponíveis em {city}',
  popularPlacesHeading: 'Destinos populares',
  installAppBtn: 'Instalar App',
  installAppFooterBtn: 'Descarregar para telemóvel (Android & iOS)',
  installMobileBannerTitle: 'Leve o FairTryp no telemóvel',
  installMobileBannerSub: 'Instale grátis no ecrã inicial — sem taxas nem loja de apps.',
  installModalTitle: 'Instalar FairTryp no telemóvel',
  installModalSub: 'Acesso instantâneo em ecrã inteiro no Android e iPhone.',
  installBenefitFast: 'Abertura instantânea em ecrã inteiro',
  installBenefitFree: '100% gratuito e zero taxas',
  installBenefitNoStore: 'Sem ocupar espaço (não precisa de loja)',
  installDirectBtn: 'Instalar App FairTryp agora',
  installAlreadyDone: 'A App FairTryp já está instalada neste dispositivo!',
  installIosStep1: 'Toque no botão Partilhar na barra inferior do Safari',
  installIosStep2: 'Deslize e escolha "Adicionar ao ecrã principal"',
  installIosStep3: 'Toque em "Adicionar" no canto superior direito',
  installAndroidStep1: 'Toque no menu (⋮) no canto superior direito do Chrome',
  installAndroidStep2: 'Escolha "Instalar aplicação" ou "Adicionar ao ecrã inicial"',
  installAndroidStep3: 'Confirme em "Instalar" — o ícone FairTryp aparece logo',
  installQrTitle: 'Está no computador? Instale já no telemóvel',
  installQrDesc: 'Aponte a câmara do smartphone para o QR Code para abrir o FairTryp e instalar em 5 segundos.',
  heroBadgeZeroFees: '0€ Taxas escondidas',
  heroBadgeAllModes: 'Avião · Comboio · Autocarro',
  heroBadgeRyanair: 'Ligações Ryanair 1 escala',
  heroBadgePdf: 'Mapa + Guia PDF grátis',
  featuredRoutesTitle: 'Rotas populares para testar agora',
  featuredRoutesSub: 'Clique numa ideia de viagem para preencher automaticamente a pesquisa.',
  featuredRoutesCta: 'Preencher rota',
  compareGoogleHotels: 'Google Hotels',
  featuredTagRyanair: 'Ryanair 1 escala',
  featuredTagPlaneBus: 'Avião · Autocarro',
  featuredTagCityBreak: 'Escapadinha',
  featuredTagWeekend: 'Fim de semana',
  featuredTagTrainBus: 'Comboio · FlixBus',
  featuredTagMulti: 'Multidestino',
  manualOperator: 'Operadora',
  manualTotalPrice: 'Preço total (€)',
  manualOutbound: 'Ida',
  manualReturn: 'Volta',
  manualFlightFallback: 'Voo escolhido',
  manualAsTicket: 'Conforme bilhete',
  externalBooking: 'Reserva externa',
  closeLabel: 'Fechar',
  errorUnexpected: 'Erro inesperado.',
  errorAuthFailed: 'Não foi possível autenticar.',
  errorSaveFav: 'Não foi possível guardar nos favoritos.',
  errorRemoveFav: 'Não foi possível remover dos favoritos.',
  flexBestDatesTitle: 'Datas mais baratas calculadas em {month} ({nights})',
  flexBestDatesSub: 'Analisámos o mês inteiro para {nights} e encontrámos as combinações mais baratas. Clique noutra data para comparar as opções desse período.',
  flexBestDatesMultiSub: 'Comparamos várias datas de partida ao longo de {month} para {nights} e carregámos abaixo o itinerário mais barato.',
  flexSelectBestPair: 'Selecionar mais barata nestas datas',
  flexSelectedBestPair: '✓ Mais barata selecionada',
  flexShowAllDates: 'Ver todas as datas do mês',
  flexBackToBestDates: 'Voltar à data mais barata',
  flexShowingWindow: 'A mostrar as opções mais baratas para {range}',
  exploreAllOption: 'Explorar todos os destinos',
  exploreAllOptionSub: 'Ver os países e cidades mais baratos a partir da sua origem',
  exploreHeading: 'Explorar todos os destinos a partir de {origin}',
  exploreCountryHeading: '{country} — cidades mais baratas a partir de {origin}',
  exploreBackCountries: 'Todos os países',
  exploreTabCountries: 'Países',
  exploreTabCities: 'Cidades',
  exploreOnlyDirect: 'Apenas diretos',
  exploreFilterPlaceholder: 'Filtrar país ou cidade…',
  exploreFlightsFrom: 'Voos a partir de',
  exploreDirectLabel: 'Direto',
  exploreStopsLabel: 'Transferências: uma ou mais',
  exploreCityCountSingular: '1 cidade',
  exploreCityCountPlural: '{n} cidades',
  exploreNoResults: 'Nenhum destino encontrado para este filtro.',
  exploreBackToExplore: 'Voltar a explorar destinos',
  heroPanelBadge: 'Tudo numa só plataforma',
  heroPanelTitle: 'Do voo ao guia PDF sem taxas',
  heroStatFeesVal: '0 €',
  heroStatFeesLabel: 'Taxas FairTryp',
  heroStatExploreVal: '40+',
  heroStatExploreLabel: 'Países ao vivo',
  heroStatModesVal: '3 meios',
  heroStatModesLabel: 'Avião · Bus · Comboio',
  heroStatPdfVal: 'PDF',
  heroStatPdfLabel: 'Roteiro + Mapa grátis',
  heroPanelCta: 'Explorar destinos mais baratos',
  howItWorksTitle: 'Como funciona o FairTryp',
  howItWorksSub: 'Planeia toda a viagem em 4 passos simples — sempre com links diretos e 0 € de comissões.',
  howStep1Title: '1. Escolhe ou explora',
  howStep1Desc: 'Define datas exatas ou flexíveis (0 a 60 noites), idades das crianças, ou explora todos os países mais baratos.',
  howStep2Title: '2. Compara transportes',
  howStep2Desc: 'Vê avião (incluindo combinações Ryanair 1 escala), autocarro e comboio ao vivo por preço crescente.',
  howStep3Title: '3. Hotéis + Mapa',
  howStep3Desc: 'Encontra os 6 alojamentos mais baratos disponíveis com fotos reais e pins de preço no mapa.',
  howStep4Title: '4. Guia completo PDF',
  howStep4Desc: 'Descarrega um roteiro dia a dia com monumentos reais e os teus horários de check-in sincronizados.',
  continueWithoutTransport: 'Continuar sem transporte',
  continueWithoutTransportHint: 'Já tem bilhete ou viaja de carro? Avance diretamente sem escolher transporte.',
  continueWithoutLodging: 'Continuar sem alojamento',
  continueWithoutLodgingHint: 'Já tem estadia ou fica em casa de família/amigos? Gere o guia PDF diretamente.',
  lodgingTierLabel: 'Gama de alojamento',
  lodgingTierBudget: 'Económico',
  lodgingTierBudgetDesc: 'Melhor preço',
  lodgingTierMidrange: 'Conforto',
  lodgingTierMidrangeDesc: 'Gama média · 3–4★',
  lodgingTierLuxury: 'Premium',
  lodgingTierLuxuryDesc: 'Alta gama · 4–5★',
  lodgingTierLoading: 'A pesquisar alojamentos na gama {tier}…',
  mapStyleMap: 'Mapa',
  mapStyleSatellite: 'Satélite',
  mapResetView: 'Centrar',
  mapStaysCount: '{n} no mapa',
  mapAvailable: 'Disponível',
  mapOpenStayBtn: 'Abrir alojamento',
  mapSelectStayBtn: 'Selecionar',
  mapSelectedStayBtn: 'Selecionado',
  noTransportIncluded: 'Sem transporte incluído (deslocação própria)',
  noLodgingIncluded: 'Sem alojamento incluído',
};

const en: Translations = {
  tagline: 'fairtryp.com · Flights & Stays · Zero Fees',
  navPlanner: 'Planner',
  navSupport: 'Support',
  navLogin: 'Sign in',
  navRegister: 'Register',
  navLogout: 'Sign out',
  heroPill: 'FairTryp · Live online travel search',
  heroTitlePlanner: 'Tell us where you want to go. We find the cheapest way.',
  heroDescPlanner:
    'Round-trip, one-way or multi-city — all operators sorted by ascending price, stays with photos & price map, plus a custom PDF travel guide.',
  heroTitleProfile: 'Your profile & favorite trips.',
  heroDescProfile:
    'Access all your saved complete trips — transports, stays and PDF travel guides ready to download.',
  heroTitleSupport: 'How can we help?',
  heroDescSupport: 'Send your question directly to the FairTryp team at support@fairtryp.com.',
  footerDesc: 'Live search for trains, buses & flights, stays with interactive price map, and PDF travel guides.',

  stepTrip: 'Trip',
  stepTransport: 'Transport',
  stepLodging: 'Stays',
  stepGuide: 'PDF Guide',

  loadingTransportTitle: 'Searching all operators live…',
  loadingTransportDetail:
    'Checking live schedules and fares across buses, trains and flights, sorted by ascending price.',
  loadingExploreTitle: 'Exploring all cheapest destinations…',
  loadingExploreDetail:
    'Comparing live fares across dozens of countries and cities from your departure city, sorted by lowest price.',
  loadingLodgingTitle: 'Finding the 6 cheapest stays with photos & map…',
  loadingLodgingDetail:
    'Comparing confirmed live rates on Booking.com, Google Hotels, Agoda, Expedia and Vio.',
  loadingGuideTitle: 'Building your detailed travel guide…',
  loadingGuideDetail:
    'Gathering real attractions and syncing your transport times with hotel check-in and check-out.',

  whereTo: 'Where do you want to go?',
  multicityTitle: 'Multi-city itinerary',
  tripRoundtrip: 'Round-trip',
  tripOneway: 'One-way',
  tripMulticity: 'Multi-city',
  swap: 'Swap',
  originLabel: 'Departure from',
  originMultiLabel: 'Starting city (and final return)',
  destinationLabel: 'Destination',
  originPlaceholder: 'e.g. Lisbon',
  destinationPlaceholder: 'e.g. Porto, Madrid, Rome, Paris...',
  cityLabel: 'City',
  nightsLabel: 'Nights',
  nightSingular: 'night',
  nightPlural: 'nights',
  addCity: 'Add city',
  removeCity: 'Remove city',
  routePreview: 'Route',
  howManyPeople: 'How many travelers?',
  travelerSingular: 'traveler',
  travelerPlural: 'travelers',
  adults: 'Adults',
  adultsHint: '18 years and older',
  children: 'Children',
  childrenHint: 'Ages 0–17 (age affects price)',
  childAgesTitle: 'Children ages at travel date',
  childAgesHint: 'Exact ages adjust infant (<2), child (2–11), teen (12–17) fares and hotel rooms.',
  childNumberLabel: 'Child',
  ageUnderOne: 'Under 1 yr',
  ageOneYear: '1 yr',
  ageYearsSuffix: 'yrs',
  ageBandInfant: 'Infant',
  ageBandChild: 'Child',
  ageBandTeen: 'Teen',
  whenLabel: 'When?',
  exactDates: 'Exact dates',
  flexibleDates: 'Flexible dates',
  departureDate: 'Departure date',
  returnDate: 'Return date',
  calculatedReturn: 'Calculated return',
  stayNightsOneway: 'Accommodation nights at destination',
  stayNightsHint: 'Set 0 nights if you do not need accommodation (skips straight to the PDF guide).',
  monthLabel: 'Month',
  depMonthLabel: 'Departure month',
  retMonthLabel: 'Return month',
  nightsCountLabel: 'Number of nights',
  zeroNightsBadge: '0 nights · no stay',
  zeroNightsHint: 'With 0 nights (day trip / no hotel), the accommodation step is skipped straight to your PDF guide.',
  crossMonthHint: 'Outbound in {dep} and return in {ret}: we automatically calculate the cheapest dates across both months.',
  crossMonthMinNightsHint: 'Between {dep} and {ret} the minimum stay is {min} nights (fewer nights were selected — increase nights or we will pair the cheapest dates across both months).',
  totalNightsLabel: 'Total nights',
  distributedAcross: 'nights across',
  flexibleHint: 'The agent automatically checks operators in that month and sorts results from cheapest to highest.',
  step1Footer: 'Step 1 of 4 · Live search across buses, trains & flights sorted by ascending price.',
  searchTransportsBtn: 'Search transport',
  searchLegsBtn: 'Search {n} legs',

  transportsHeading: 'Transport',
  transportsSubRoundtrip: 'All available operators sorted by ascending price. Pick an outbound and a return.',
  transportsSubOneway: 'One-way trip · all operators sorted by ascending price. Pick your transport.',
  transportsSubMulticity: 'All operators sorted by ascending price. Pick 1 transport for each of the {n} legs.',
  bestPriceByMode: 'Best live price per transport mode (round-trip)',
  bestPriceByModeOneway: 'Best live price per transport mode (one-way)',
  cheapest: 'Cheapest',
  cheapestInMode: 'Cheapest {mode}',
  selectCheapestMode: 'Select cheapest {mode}',
  selectedMode: '✓ {mode} selected',
  perPerson: '/person',
  groupTotal: 'group total',
  arrivesOn: 'arrives on',
  goDirectTo: 'Go direct to',
  compareGoogleFlights: 'Compare on Google Flights',
  stagesTitle: 'Trip legs ({done}/{total} selected)',
  stagesHint: 'Pick the best option for each leg or auto-select the cheapest across all legs.',
  selectCheapestAll: 'Select cheapest on all legs',
  stageWord: 'Leg',
  optionsCount: '{n} options',
  otherOperators: 'Also check other operators on this route:',
  allModesAscending: 'All modes (price ascending)',
  modeAviao: 'Flight',
  modeAutocarro: 'Bus',
  modeComboio: 'Train',
  modeFerry: 'Ferry',
  modeOutro: 'Other',
  waitFlexibleOut: 'Choose your outbound first: return shows matching dates for {n} nights.',
  noOptionsFilter: 'No options match this transport mode filter.',
  noAutoFares: 'No automatic live fares found on this leg ({from} → {to}) for {date}.',
  bookExternalBtn: 'I will book this leg separately (continue to stays)',
  bookedExternalDone: '✓ Leg marked as external booking',
  changeTrip: 'Edit trip',
  transportsTotal: 'Transport total',
  chooseStagesToContinue: 'Selected {done} of {total} legs to continue',
  chooseOutboundToContinue: 'Pick a transport option to continue',
  searchLodgingBtn: 'Find accommodation',
  skipLodgingGuideBtn: 'Generate PDF guide (no stay)',
  infantShortSingular: 'infant',
  infantShortPlural: 'infants',
  seatShortSingular: 'seat',
  seatShortPlural: 'seats',

  lodgingIn: 'Accommodation in {city}',
  lodgingInCities: 'Accommodation in {n} cities',
  lodgingMultiSub: 'Pick 1 stay per city. Below you can explore the interactive map and click any price pin to open the stay.',
  lodgingSingleSub: 'Check-in {in} · check-out {out} ({nights}) · synced with your selected transport.',
  citiesChosen: 'Trip cities ({done}/{total} stays selected)',
  showingCity: 'Showing {city}: check-in {in} → check-out {out} ({nights}).',
  searchAlsoIn: 'Also search in {city} ({guests}):',
  personSingular: 'guest',
  personPlural: 'guests',
  noAutoLodging: 'No automatic available stays found in {city} for these dates.',
  available: 'Available',
  checkInFrom: 'Check-in from',
  checkOutUntil: 'check-out until',
  goDirectBooking: 'Go direct to booking',
  viewOnMap: 'View on map',
  viewOffers: 'View offers',
  perNight: '/night',
  roomsWord: 'rooms',
  priceOnSite: 'Check price on site',
  mapTitle: 'Accommodation map in {city}',
  mapSub: 'Each pin shows the real location and total stay price.',
  mapClickHint: 'Click any pin to open the accommodation page directly.',
  mapSelected: 'Selected',
  mapNoCoords: 'Exact coordinates were unavailable for these stays; open via Google Maps or the booking link.',
  mapShowingPartial: 'Showing {shown} of {total} stays with confirmed GPS coordinates.',
  mapTooltipCta: 'Click pin to open accommodation page ↗',
  changeTransports: 'Edit transport',
  lodgingLabel: 'Stay',
  tripTotalLabel: 'Trip total',
  chooseLodgingHint: 'Pick one of the 6 stays to generate your PDF travel guide',
  chosenLodgingsCount: 'Selected {done} of {total} stays',
  generateGuideBtn: 'Generate travel guide',

  downloadPdfFull: 'Download full PDF guide',
  downloadPdfShort: 'Download PDF',
  savedToFavoritesView: 'Saved in favorites · View profile',
  saveToFavorites: 'Save trip to favorites',
  savingLabel: 'Saving…',
  loginToSaveFavorites: 'Sign in to save to favorites',
  aboutDestination: 'About the destination',
  tripSummaryReserves: 'Trip summary & bookings',
  importantWarnings: 'Important notices',
  detailedAttractions: 'Top attractions ({n})',
  kmFromCenter: 'km from center',
  localPracticalInfo: 'Local practical info',
  gettingAround: 'Getting around:',
  gastronomy: 'Food & drink:',
  usefulTips: 'Useful tips',
  changeLodging: 'Edit stay',
  newTrip: 'New trip',
  kindTransporte: 'Transport',
  kindAlojamento: 'Stay',
  kindAtividade: 'Attraction',
  kindRefeicao: 'Meal',
  kindAviso: 'Notice',
  extrasTitle: 'Recommended extras for your trip',
  extrasSub: 'Hand-picked travel essentials tailored to your destination and flights — zero extra fees.',
  extrasZeroFeesNote: 'Zero extra fees: same price as official partner websites (FairTryp partners).',
  findTickets: 'Check tickets',

  authWelcomeBack: 'Welcome back',
  authCreateTitle: 'Create FairTryp account',
  authDefaultSub: 'Save complete trips (transports, stays and PDF guide) to your profile favorites.',
  authLoginTab: 'Sign in',
  authRegisterTab: 'Register',
  authNameLabel: 'Full name',
  authEmailLabel: 'Email',
  authPasswordLabel: 'Password',
  authConfirmPasswordLabel: 'Confirm password',
  authPasswordPlaceholder: 'At least 8 strong characters',
  authConfirmPlaceholder: 'Repeat your password',
  authLoginBtn: 'Sign in',
  authRegisterBtn: 'Create free account',
  authProcessing: 'Processing…',
  rulesHeading: 'Account & password security rules:',
  ruleMin8: 'At least 8 characters',
  ruleUpper: '1 uppercase letter (A–Z)',
  ruleLower: '1 lowercase letter (a–z)',
  ruleNumber: '1 number (0–9)',
  ruleSpecial: '1 special character (!@#$%...)',
  rulePasswordsMatch: 'Passwords match',
  rulePasswordsMismatch: 'Passwords do not match',
  ruleAcceptTerms: 'I have read and accept the FairTryp Terms of Use and Privacy Policy',
  ruleViewTerms: 'View rules',
  ruleHideTerms: 'Hide rules',
  termsBody:
    '1) FairTryp compares live online prices with zero hidden fees — all bookings are completed directly on official carrier and stay websites. 2) Your account is for personal use to save favorite trips. 3) Your name and email are used solely for authentication and support via support@fairtryp.com.',

  savedTripSingular: 'saved trip',
  savedTripPlural: 'saved trips',
  backToPlanner: 'Back to planner',
  yourFavoritesTitle: 'Your favorite trips',
  yourFavoritesSub: 'Every saved trip keeps your chosen transports, direct accommodation links and complete PDF guide.',
  loadingFavorites: 'Loading favorites…',
  loadingFavoritesSub: 'Fetching your saved trips.',
  noFavoritesTitle: 'No saved trips yet',
  noFavoritesSub: 'Search transports and stays on FairTryp, generate your PDF guide and click Save to favorites.',
  planFirstTrip: 'Plan first trip',
  savedOn: 'Saved on',
  estimatedTotal: 'estimated total',
  transportsWord: 'Transports',
  lodgingsWord: 'Stays',
  bookLink: 'Book',
  lodgingLink: 'Stay',
  openFullGuide: 'Open full guide',
  removeBtn: 'Remove',

  supportTitle: 'FairTryp Support',
  supportSub: 'Have a question, technical issue or suggestion? Your message goes straight to support@fairtryp.com.',
  supportDirectEmail: 'Direct support email',
  supportDirectHint: 'We usually reply within 24 business hours.',
  supportCategory: 'Topic',
  supportCatBooking: 'Question about transport or stays',
  supportCatTech: 'Technical issue on the site',
  supportCatSuggestion: 'Feature suggestion',
  supportCatPartnership: 'Partnerships / Business',
  supportCatOther: 'Other inquiry',
  supportSubject: 'Subject',
  supportSubjectPh: 'e.g. Question about train route or booking',
  supportMessage: 'Message',
  supportMessagePh: 'Describe your question in detail…',
  supportSendBtn: 'Send to support@fairtryp.com',
  supportSending: 'Sending…',
  supportSuccessTitle: 'Message sent successfully!',
  supportSuccessBody: 'We received your message at support@fairtryp.com and will reply to {email}.',
  supportSendAnother: 'Send another message',
  supportFaqTitle: 'Frequently asked questions',
  supportFaq1Q: 'Does FairTryp charge any fees?',
  supportFaq1A: 'No. FairTryp compares real online prices with zero extra fees and sends you directly to the official carrier or accommodation site.',
  supportFaq2Q: 'How do I change or cancel a booking?',
  supportFaq2A: 'Since bookings are completed directly with the airline, bus/train carrier or hotel platform, changes and cancellations are handled directly with them.',
  supportFaq3Q: 'Can I save my trips and PDF guides?',
  supportFaq3A: 'Yes! Create a free account and click "Save trip to favorites" on Step 4 to keep transports, stays and PDF guides in your profile.',

  liveSearchHeader: 'Live online search',
  sourcesConsulted: 'Sources checked:',
  errorOriginRequired: 'Please enter a departure city.',
  errorDestinationRequired: 'Please enter a destination.',
  errorReturnAfterDep: 'Return date must be after departure date.',
  errorMulticityStops: 'For multi-city trips, enter at least 2 destination cities.',
  shareTrip: 'Share trip',
  shareWhatsApp: 'WhatsApp',
  shareCopyLink: 'Copy link',
  shareCopied: 'Link copied!',
  shareTripBannerTitle: 'Shared trip ready to search',
  shareTripBannerCta: 'Search live prices now',
  gygExploreTitle: 'Featured experiences & skip-the-line tickets',
  gygExploreSub: 'Explore live tours, priority tickets and activities with free cancellation up to 24h (powered by GetYourGuide).',
  gygDestWidgetTitle: 'Live tours & tickets in {city}',
  popularPlacesHeading: 'Popular places',
  installAppBtn: 'Install App',
  installAppFooterBtn: 'Download for Mobile (Android & iOS)',
  installMobileBannerTitle: 'Get FairTryp on your phone',
  installMobileBannerSub: 'Install free on your home screen — fast & zero fees.',
  installModalTitle: 'Install FairTryp on Mobile',
  installModalSub: 'Instant full-screen app on Android and iPhone.',
  installBenefitFast: 'Instant full-screen launch',
  installBenefitFree: '100% free with zero booking fees',
  installBenefitNoStore: 'Lightweight — no app store needed',
  installDirectBtn: 'Install FairTryp App now',
  installAlreadyDone: 'FairTryp App is already installed on this device!',
  installIosStep1: 'Tap the Share button at the bottom of Safari',
  installIosStep2: 'Scroll down and tap "Add to Home Screen"',
  installIosStep3: 'Tap "Add" in the top-right corner',
  installAndroidStep1: 'Tap the menu (⋮) in the top-right corner of Chrome',
  installAndroidStep2: 'Select "Install app" or "Add to Home screen"',
  installAndroidStep3: 'Confirm "Install" — the FairTryp icon appears right away',
  installQrTitle: 'On desktop? Install on your phone',
  installQrDesc: 'Point your phone camera at the QR Code to open FairTryp and install in 5 seconds.',
  heroBadgeZeroFees: 'Zero hidden fees',
  heroBadgeAllModes: 'Flight · Train · Bus',
  heroBadgeRyanair: '1-stop Ryanair combos',
  heroBadgePdf: 'Price map + free PDF guide',
  featuredRoutesTitle: 'Popular routes to try now',
  featuredRoutesSub: 'Click any trip idea to auto-fill the search form instantly.',
  featuredRoutesCta: 'Fill route',
  compareGoogleHotels: 'Google Hotels',
  featuredTagRyanair: 'Ryanair 1-stop',
  featuredTagPlaneBus: 'Flight · Bus',
  featuredTagCityBreak: 'City break',
  featuredTagWeekend: 'Weekend trip',
  featuredTagTrainBus: 'Train · FlixBus',
  featuredTagMulti: 'Multi-city',
  manualOperator: 'Carrier / Airline',
  manualTotalPrice: 'Total price (€)',
  manualOutbound: 'Outbound',
  manualReturn: 'Return',
  manualFlightFallback: 'Selected flight',
  manualAsTicket: 'As per ticket',
  externalBooking: 'External booking',
  closeLabel: 'Close',
  errorUnexpected: 'Unexpected error.',
  errorAuthFailed: 'Authentication failed.',
  errorSaveFav: 'Could not save to favorites.',
  errorRemoveFav: 'Could not remove from favorites.',
  flexBestDatesTitle: 'Cheapest dates calculated in {month} ({nights})',
  flexBestDatesSub: 'We scanned the whole month for {nights} and ranked the cheapest travel dates. Click any date card to browse its cheapest options.',
  flexBestDatesMultiSub: 'We compared departure dates across {month} for {nights} and loaded the cheapest multi-city itinerary below.',
  flexSelectBestPair: 'Select cheapest for these dates',
  flexSelectedBestPair: '✓ Cheapest selected',
  flexShowAllDates: 'View all dates in month',
  flexBackToBestDates: 'Back to cheapest dates',
  flexShowingWindow: 'Showing cheapest options for {range}',
  exploreAllOption: 'Explore all destinations',
  exploreAllOptionSub: 'Discover the cheapest countries & cities from your origin',
  exploreHeading: 'Explore all destinations from {origin}',
  exploreCountryHeading: '{country} — cheapest cities from {origin}',
  exploreBackCountries: 'All countries',
  exploreTabCountries: 'Countries',
  exploreTabCities: 'Cities',
  exploreOnlyDirect: 'Direct only',
  exploreFilterPlaceholder: 'Filter country or city…',
  exploreFlightsFrom: 'Flights from',
  exploreDirectLabel: 'Direct',
  exploreStopsLabel: 'Stops: one or more',
  exploreCityCountSingular: '1 city',
  exploreCityCountPlural: '{n} cities',
  exploreNoResults: 'No destinations match this filter.',
  exploreBackToExplore: 'Back to explore destinations',
  heroPanelBadge: 'All-in-one trip planner',
  heroPanelTitle: 'From flights to PDF guide, zero fees',
  heroStatFeesVal: '0 €',
  heroStatFeesLabel: 'FairTryp fees',
  heroStatExploreVal: '40+',
  heroStatExploreLabel: 'Live countries',
  heroStatModesVal: '3 modes',
  heroStatModesLabel: 'Plane · Bus · Train',
  heroStatPdfVal: 'PDF',
  heroStatPdfLabel: 'Free itinerary & map',
  heroPanelCta: 'Explore cheapest destinations',
  howItWorksTitle: 'How FairTryp works',
  howItWorksSub: 'Plan your entire trip in 4 effortless steps — direct links to providers and zero hidden markups.',
  howStep1Title: '1. Pick or explore',
  howStep1Desc: 'Choose exact or flexible dates (0–60 nights), child ages, or explore every destination sorted by price.',
  howStep2Title: '2. Compare live transport',
  howStep2Desc: 'Compare flights (including 1-stop Ryanair combos), buses and trains live from lowest to highest price.',
  howStep3Title: '3. Top 6 stays & map',
  howStep3Desc: 'See the 6 cheapest available stays with real photos and clickable price pins on an interactive map.',
  howStep4Title: '4. Free PDF travel guide',
  howStep4Desc: 'Download a day-by-day itinerary with real landmarks synced with your transport and check-in times.',
  continueWithoutTransport: 'Continue without transport',
  continueWithoutTransportHint: 'Already booked tickets or driving yourself? Skip transport and continue directly.',
  continueWithoutLodging: 'Continue without lodging',
  continueWithoutLodgingHint: 'Already have a place to stay? Skip hotels and generate your PDF guide.',
  lodgingTierLabel: 'Accommodation tier',
  lodgingTierBudget: 'Budget',
  lodgingTierBudgetDesc: 'Lowest prices',
  lodgingTierMidrange: 'Comfort',
  lodgingTierMidrangeDesc: 'Mid-range · 3–4★',
  lodgingTierLuxury: 'Premium',
  lodgingTierLuxuryDesc: 'Upscale · 4–5★',
  lodgingTierLoading: 'Searching {tier} stays live…',
  mapStyleMap: 'Map',
  mapStyleSatellite: 'Satellite',
  mapResetView: 'Center',
  mapStaysCount: '{n} on map',
  mapAvailable: 'Available',
  mapOpenStayBtn: 'View stay',
  mapSelectStayBtn: 'Select',
  mapSelectedStayBtn: 'Selected',
  noTransportIncluded: 'No transport included (own travel)',
  noLodgingIncluded: 'No accommodation included',
};

const es: Translations = {
  tagline: 'fairtryp.com · Vuelos y Estancias · 0€ Comisiones',
  navPlanner: 'Planificador',
  navSupport: 'Soporte',
  navLogin: 'Entrar',
  navRegister: 'Registrarse',
  navLogout: 'Salir',
  heroPill: 'FairTryp · Búsqueda online en tiempo real',
  heroTitlePlanner: 'Dinos adónde quieres ir. Encontramos lo más barato.',
  heroDescPlanner:
    'Ida y vuelta, solo ida o multidestino — todas las operadoras ordenadas por precio creciente, alojamientos con fotos y mapa de precios, y guía en PDF.',
  heroTitleProfile: 'Tu perfil y viajes favoritos.',
  heroDescProfile: 'Accede a todos tus viajes completos guardados: transportes, alojamientos y guías PDF.',
  heroTitleSupport: '¿Cómo podemos ayudarte?',
  heroDescSupport: 'Envía tu consulta directamente al equipo de FairTryp en support@fairtryp.com.',
  footerDesc: 'Búsqueda online de transportes, alojamientos con mapa de precios y guías de viaje en PDF.',
  stepTrip: 'Viaje',
  stepTransport: 'Transportes',
  stepLodging: 'Alojamiento',
  stepGuide: 'Guía PDF',
  loadingTransportTitle: 'Buscando en todas las operadoras en vivo…',
  loadingTransportDetail: 'Consultando horarios y tarifas reales en autobús, tren y avión ordenados por precio.',
  loadingExploreTitle: 'Explorando todos los destinos más baratos…',
  loadingExploreDetail: 'Comparando tarifas reales en decenas de países y ciudades desde tu origen ordenados por precio.',
  loadingLodgingTitle: 'Buscando los 6 alojamientos más baratos con fotos y mapa…',
  loadingLodgingDetail: 'Comparando tarifas reales en Google Hotels, Booking.com, Agoda, Expedia y Vio.',
  loadingGuideTitle: 'Preparando tu guía de viaje detallada…',
  loadingGuideDetail: 'Recopilando puntos turísticos reales y sincronizando horarios con check-in y check-out.',
  whereTo: '¿Adónde quieres ir?',
  multicityTitle: 'Ruta multidestino',
  tripRoundtrip: 'Ida y vuelta',
  tripOneway: 'Solo ida',
  tripMulticity: 'Multidestino',
  swap: 'Cambiar',
  originLabel: 'Salida desde',
  originMultiLabel: 'Ciudad de salida (y regreso final)',
  destinationLabel: 'Destino',
  originPlaceholder: 'Ej: Madrid',
  destinationPlaceholder: 'Ej: Barcelona, Lisboa, Roma, París...',
  cityLabel: 'Ciudad',
  nightsLabel: 'Noches',
  nightSingular: 'noche',
  nightPlural: 'noches',
  addCity: 'Añadir ciudad',
  removeCity: 'Eliminar ciudad',
  routePreview: 'Ruta',
  howManyPeople: '¿Cuántas personas?',
  travelerSingular: 'viajero',
  travelerPlural: 'viajeros',
  adults: 'Adultos',
  adultsHint: '18 años o más',
  children: 'Niños',
  childrenHint: '0 a 17 años (la edad cambia el precio)',
  childAgesTitle: 'Edades de los niños en la fecha del viaje',
  childAgesHint: 'Las edades ajustan tarifas de bebés (<2), niños (2–11), jóvenes (12–17) y hoteles.',
  childNumberLabel: 'Niño',
  ageUnderOne: '< 1 año',
  ageOneYear: '1 año',
  ageYearsSuffix: 'años',
  ageBandInfant: 'Bebé',
  ageBandChild: 'Niño',
  ageBandTeen: 'Joven',
  whenLabel: '¿Cuándo?',
  exactDates: 'Fechas exactas',
  flexibleDates: 'Fechas flexibles',
  departureDate: 'Fecha de salida',
  returnDate: 'Regreso',
  calculatedReturn: 'Regreso calculado',
  stayNightsOneway: 'Noches de alojamiento en destino',
  stayNightsHint: 'Pon 0 noches si no necesitas alojamiento (salta directamente a la guía PDF).',
  monthLabel: 'Mes',
  depMonthLabel: 'Mes de ida',
  retMonthLabel: 'Mes de vuelta',
  nightsCountLabel: 'Número de noches',
  zeroNightsBadge: '0 noches · sin alojamiento',
  zeroNightsHint: 'Con 0 noches (ida y vuelta en el día / sin hotel), se salta el paso de alojamiento hacia la guía PDF.',
  crossMonthHint: 'Ida en {dep} y vuelta en {ret}: calculamos automáticamente las fechas más baratas entre ambos meses.',
  crossMonthMinNightsHint: 'Entre {dep} y {ret} el mínimo son {min} noches (has elegido menos noches: ajústalas o combinaremos las fechas más baratas entre ambos meses).',
  totalNightsLabel: 'Total de noches',
  distributedAcross: 'noches distribuidas en',
  flexibleHint: 'El agente compara días en ese mes y ordena del más barato al más caro.',
  step1Footer: 'Paso 1 de 4 · Búsqueda online en todas las operadoras ordenadas por precio creciente.',
  searchTransportsBtn: 'Buscar transportes',
  searchLegsBtn: 'Buscar {n} tramos',
  transportsHeading: 'Transportes',
  transportsSubRoundtrip: 'Todas las operadoras ordenadas por precio creciente. Elige ida y vuelta.',
  transportsSubOneway: 'Viaje solo de ida · todas las operadoras ordenadas por precio creciente.',
  transportsSubMulticity: 'Todas las operadoras ordenadas por precio creciente. Elige 1 transporte en cada tramo ({n}).',
  bestPriceByMode: 'Mejor precio real por medio de transporte (ida y vuelta)',
  bestPriceByModeOneway: 'Mejor precio real por medio de transporte (solo ida)',
  cheapest: 'Más barata',
  cheapestInMode: 'Más barata en {mode}',
  selectCheapestMode: 'Elegir {mode} más barato',
  selectedMode: '✓ {mode} seleccionado',
  perPerson: '/persona',
  groupTotal: 'total del grupo',
  arrivesOn: 'llega el',
  goDirectTo: 'Ir directo a',
  compareGoogleFlights: 'Comparar en Google Vuelos',
  stagesTitle: 'Tramos del viaje ({done}/{total} elegidos)',
  stagesHint: 'Elige la mejor opción en cada tramo o selecciona automáticamente lo más barato en todos.',
  selectCheapestAll: 'Elegir más barato en todos los tramos',
  stageWord: 'Tramo',
  optionsCount: '{n} opciones',
  otherOperators: 'Consultar también otras operadoras:',
  allModesAscending: 'Todos los medios (precio creciente)',
  modeAviao: 'Avión',
  modeAutocarro: 'Autobús',
  modeComboio: 'Tren',
  modeFerry: 'Ferry',
  modeOutro: 'Otro',
  waitFlexibleOut: 'Elige primero la ida: la vuelta muestra las fechas compatibles para {n} noches.',
  noOptionsFilter: 'No hay opciones para este filtro de transporte.',
  noAutoFares: 'Sin tarifas automáticas en este tramo ({from} → {to}) para {date}.',
  bookExternalBtn: 'Reservaré este tramo aparte (continuar a alojamientos)',
  bookedExternalDone: '✓ Tramo marcado como reserva externa',
  changeTrip: 'Cambiar viaje',
  transportsTotal: 'Total transportes',
  chooseStagesToContinue: 'Elegidos {done} de {total} tramos para continuar',
  chooseOutboundToContinue: 'Elige un transporte para continuar',
  searchLodgingBtn: 'Buscar alojamiento',
  skipLodgingGuideBtn: 'Generar guía PDF (sin alojamiento)',
  infantShortSingular: 'bebé',
  infantShortPlural: 'bebés',
  seatShortSingular: 'plaza',
  seatShortPlural: 'plazas',
  lodgingIn: 'Alojamiento en {city}',
  lodgingInCities: 'Alojamiento en {n} ciudades',
  lodgingMultiSub: 'Elige 1 alojamiento por ciudad. Abajo puedes explorar el mapa y hacer clic en cualquier pin.',
  lodgingSingleSub: 'Check-in {in} · check-out {out} ({nights}) · sincronizado con tu transporte.',
  citiesChosen: 'Ciudades del viaje ({done}/{total} elegidas)',
  showingCity: 'Mostrando {city}: check-in {in} → check-out {out} ({nights}).',
  searchAlsoIn: 'Buscar también en {city} ({guests}):',
  personSingular: 'huésped',
  personPlural: 'huéspedes',
  noAutoLodging: 'No se encontraron alojamientos automáticos en {city} para estas fechas.',
  available: 'Disponible',
  checkInFrom: 'Check-in desde las',
  checkOutUntil: 'check-out hasta las',
  goDirectBooking: 'Ir directo a reservar',
  viewOnMap: 'Ver en el mapa',
  viewOffers: 'Ver ofertas',
  perNight: '/noche',
  roomsWord: 'habitaciones',
  priceOnSite: 'Ver precio en la web',
  mapTitle: 'Mapa de alojamientos en {city}',
  mapSub: 'Cada pin muestra la ubicación real y el precio total.',
  mapClickHint: 'Haz clic en cualquier pin para abrir directamente la página del alojamiento.',
  mapSelected: 'Seleccionado',
  mapNoCoords: 'Coordenadas exactas no disponibles; abre en Google Maps o el enlace de reserva.',
  mapShowingPartial: 'Mostrando {shown} de {total} alojamientos con coordenadas GPS confirmadas.',
  mapTooltipCta: 'Haz clic en el pin para abrir el alojamiento ↗',
  changeTransports: 'Cambiar transportes',
  lodgingLabel: 'Alojamiento',
  tripTotalLabel: 'Total viaje',
  chooseLodgingHint: 'Elige uno de los 6 alojamientos para generar tu guía de viaje en PDF',
  chosenLodgingsCount: 'Elegidos {done} de {total} alojamientos',
  generateGuideBtn: 'Generar guía de viaje',
  downloadPdfFull: 'Descargar guía completa en PDF',
  downloadPdfShort: 'Descargar PDF',
  savedToFavoritesView: 'Guardado en favoritos · Ver perfil',
  saveToFavorites: 'Guardar viaje en favoritos',
  savingLabel: 'Guardando…',
  loginToSaveFavorites: 'Entrar para guardar en favoritos',
  aboutDestination: 'Sobre el destino',
  tripSummaryReserves: 'Resumen del viaje y reservas',
  importantWarnings: 'Avisos importantes',
  detailedAttractions: 'Puntos turísticos destacados ({n})',
  kmFromCenter: 'km del centro',
  localPracticalInfo: 'Información práctica local',
  gettingAround: 'Cómo moverse:',
  gastronomy: 'Gastronomía:',
  usefulTips: 'Consejos útiles',
  changeLodging: 'Cambiar alojamiento',
  newTrip: 'Nuevo viaje',
  kindTransporte: 'Transporte',
  kindAlojamento: 'Alojamiento',
  kindAtividade: 'Atracción',
  kindRefeicao: 'Comida',
  kindAviso: 'Aviso',
  extrasTitle: 'Extras recomendados para tu viaje',
  extrasSub: 'Sugerencias útiles adaptadas a tu destino y vuelos — sin comisiones extra.',
  extrasZeroFeesNote: 'Cero tarifas adicionales: pagas exactamente el mismo precio que en las webs oficiales.',
  findTickets: 'Ver entradas',
  authWelcomeBack: 'Bienvenido de nuevo',
  authCreateTitle: 'Crear cuenta FairTryp',
  authDefaultSub: 'Guarda viajes completos (transportes, alojamientos y guía PDF) en tus favoritos.',
  authLoginTab: 'Entrar',
  authRegisterTab: 'Registrarse',
  authNameLabel: 'Nombre completo',
  authEmailLabel: 'Correo electrónico',
  authPasswordLabel: 'Contraseña',
  authConfirmPasswordLabel: 'Confirmar contraseña',
  authPasswordPlaceholder: 'Mínimo 8 caracteres seguros',
  authConfirmPlaceholder: 'Repite tu contraseña',
  authLoginBtn: 'Iniciar sesión',
  authRegisterBtn: 'Crear cuenta gratuita',
  authProcessing: 'Procesando…',
  rulesHeading: 'Reglas de cuenta y seguridad de la contraseña:',
  ruleMin8: 'Al menos 8 caracteres',
  ruleUpper: '1 letra mayúscula (A–Z)',
  ruleLower: '1 letra minúscula (a–z)',
  ruleNumber: '1 número (0–9)',
  ruleSpecial: '1 carácter especial (!@#$%...)',
  rulePasswordsMatch: 'Las contraseñas coinciden',
  rulePasswordsMismatch: 'Las contraseñas no coinciden',
  ruleAcceptTerms: 'He leído y acepto las Reglas de Uso y la Política de Privacidad de FairTryp',
  ruleViewTerms: 'Ver reglas',
  ruleHideTerms: 'Ocultar reglas',
  termsBody:
    '1) FairTryp compara precios reales online sin comisiones ocultas — todas las reservas se realizan directamente en las webs oficiales. 2) Tu cuenta es de uso personal para guardar viajes favoritos. 3) Tu nombre y correo solo se usan para autenticación y soporte vía support@fairtryp.com.',
  savedTripSingular: 'viaje guardado',
  savedTripPlural: 'viajes guardados',
  backToPlanner: 'Volver al planificador',
  yourFavoritesTitle: 'Tus viajes favoritos',
  yourFavoritesSub: 'Cada viaje guardado conserva tus transportes, enlaces de alojamiento y guía PDF completa.',
  loadingFavorites: 'Cargando favoritos…',
  loadingFavoritesSub: 'Obteniendo tus viajes guardados.',
  noFavoritesTitle: 'Aún no tienes viajes guardados',
  noFavoritesSub: 'Busca transportes y alojamientos en FairTryp, genera tu guía PDF y pulsa Guardar en favoritos.',
  planFirstTrip: 'Planear primer viaje',
  savedOn: 'Guardado el',
  estimatedTotal: 'total estimado',
  transportsWord: 'Transportes',
  lodgingsWord: 'Alojamientos',
  bookLink: 'Reservar',
  lodgingLink: 'Alojamiento',
  openFullGuide: 'Ver guía completa',
  removeBtn: 'Eliminar',
  supportTitle: 'Soporte FairTryp',
  supportSub: '¿Tienes una duda, problema técnico o sugerencia? Tu mensaje se envía directamente a support@fairtryp.com.',
  supportDirectEmail: 'Correo directo de soporte',
  supportDirectHint: 'Solemos responder en menos de 24 horas laborables.',
  supportCategory: 'Categoría',
  supportCatBooking: 'Duda sobre transportes o alojamientos',
  supportCatTech: 'Problema técnico en la web',
  supportCatSuggestion: 'Sugerencia de mejora',
  supportCatPartnership: 'Colaboraciones / Empresas',
  supportCatOther: 'Otro asunto',
  supportSubject: 'Asunto',
  supportSubjectPh: 'Ej: Duda sobre ruta en tren o reserva',
  supportMessage: 'Mensaje',
  supportMessagePh: 'Describe tu consulta con detalle…',
  supportSendBtn: 'Enviar a support@fairtryp.com',
  supportSending: 'Enviando…',
  supportSuccessTitle: '¡Mensaje enviado con éxito!',
  supportSuccessBody: 'Recibimos tu mensaje en support@fairtryp.com y te responderemos a {email}.',
  supportSendAnother: 'Enviar otro mensaje',
  supportFaqTitle: 'Preguntas frecuentes',
  supportFaq1Q: '¿FairTryp cobra comisiones?',
  supportFaq1A: 'No. FairTryp compara precios reales online sin tasas extra y te lleva directamente a la web oficial del operador o alojamiento.',
  supportFaq2Q: '¿Cómo cambio o cancelo una reserva?',
  supportFaq2A: 'Como las reservas se completan directamente en la aerolínea, empresa de bus/tren o plataforma hotelera, los cambios se gestionan con ellos.',
  supportFaq3Q: '¿Puedo guardar mis viajes y guías PDF?',
  supportFaq3A: '¡Sí! Crea una cuenta gratuita y pulsa «Guardar viaje en favoritos» en el Paso 4 para tener todo en tu perfil.',
  liveSearchHeader: 'Búsqueda online en tiempo real',
  sourcesConsulted: 'Fuentes consultadas:',
  errorOriginRequired: 'Indica la ciudad de salida.',
  errorDestinationRequired: 'Indica el destino.',
  errorReturnAfterDep: 'La fecha de regreso debe ser posterior a la ida.',
  errorMulticityStops: 'En viajes multidestino, indica al menos 2 ciudades.',
  shareTrip: 'Compartir viaje',
  shareWhatsApp: 'WhatsApp',
  shareCopyLink: 'Copiar enlace',
  shareCopied: '¡Enlace copiado!',
  shareTripBannerTitle: 'Viaje compartido listo para buscar',
  shareTripBannerCta: 'Buscar precios ahora',
  gygExploreTitle: 'Experiencias y entradas sin colas destacadas',
  gygExploreSub: 'Explora tours, entradas prioritarias y actividades reales con cancelación gratuita hasta 24h (vía GetYourGuide).',
  gygDestWidgetTitle: 'Tours y entradas disponibles en {city}',
  popularPlacesHeading: 'Destinos populares',
  installAppBtn: 'Instalar App',
  installAppFooterBtn: 'Descargar para móvil (Android & iOS)',
  installMobileBannerTitle: 'Lleva FairTryp en tu móvil',
  installMobileBannerSub: 'Instálalo gratis en tu pantalla de inicio.',
  installModalTitle: 'Instalar FairTryp en el móvil',
  installModalSub: 'Acceso instantáneo a pantalla completa en Android y iPhone.',
  installBenefitFast: 'Acceso instantáneo a pantalla completa',
  installBenefitFree: '100% gratis y sin comisiones',
  installBenefitNoStore: 'Ligera — sin pasar por tiendas de apps',
  installDirectBtn: 'Instalar App FairTryp ahora',
  installAlreadyDone: '¡La App FairTryp ya está instalada en este dispositivo!',
  installIosStep1: 'Toca el botón Compartir en la parte inferior de Safari',
  installIosStep2: 'Baja y pulsa «Añadir a pantalla de inicio»',
  installIosStep3: 'Pulsa «Añadir» arriba a la derecha',
  installAndroidStep1: 'Toca el menú (⋮) arriba a la derecha en Chrome',
  installAndroidStep2: 'Elige «Instalar aplicación» o «Añadir a pantalla de inicio»',
  installAndroidStep3: 'Confirma «Instalar» — el icono de FairTryp aparece al instante',
  installQrTitle: '¿En el ordenador? Instálala en tu móvil',
  installQrDesc: 'Escanea el código QR con tu móvil para abrir FairTryp e instalarla en 5 segundos.',
  heroBadgeZeroFees: '0€ Comisiones',
  heroBadgeAllModes: 'Avión · Tren · Autobús',
  heroBadgeRyanair: 'Escalas Ryanair automáticas',
  heroBadgePdf: 'Mapa + Guía PDF gratis',
  featuredRoutesTitle: 'Rutas populares para probar ahora',
  featuredRoutesSub: 'Haz clic en cualquier idea para rellenar la búsqueda al instante.',
  featuredRoutesCta: 'Rellenar ruta',
  compareGoogleHotels: 'Google Hotels',
  featuredTagRyanair: 'Ryanair 1 escala',
  featuredTagPlaneBus: 'Avión · Autobús',
  featuredTagCityBreak: 'Escapada',
  featuredTagWeekend: 'Fin de semana',
  featuredTagTrainBus: 'Tren · FlixBus',
  featuredTagMulti: 'Multidestino',
  manualOperator: 'Operadora',
  manualTotalPrice: 'Precio total (€)',
  manualOutbound: 'Ida',
  manualReturn: 'Vuelta',
  manualFlightFallback: 'Vuelo elegido',
  manualAsTicket: 'Según billete',
  externalBooking: 'Reserva externa',
  closeLabel: 'Cerrar',
  errorUnexpected: 'Error inesperado.',
  errorAuthFailed: 'No se pudo autenticar.',
  errorSaveFav: 'No se pudo guardar en favoritos.',
  errorRemoveFav: 'No se pudo eliminar de favoritos.',
  flexBestDatesTitle: 'Fechas más baratas calculadas en {month} ({nights})',
  flexBestDatesSub: 'Analizamos todo el mes para {nights} y calculamos las combinaciones más baratas. Haz clic en otra fecha para ver sus opciones.',
  flexBestDatesMultiSub: 'Comparamos varias fechas de salida en {month} para {nights} y cargamos abajo el itinerario más barato.',
  flexSelectBestPair: 'Seleccionar la más barata en estas fechas',
  flexSelectedBestPair: '✓ Más barata seleccionada',
  flexShowAllDates: 'Ver todas las fechas del mes',
  flexBackToBestDates: 'Volver a las fechas más baratas',
  flexShowingWindow: 'Mostrando las opciones más baratas para {range}',
  exploreAllOption: 'Explorar todos los destinos',
  exploreAllOptionSub: 'Descubre los países y ciudades más baratos desde tu origen',
  exploreHeading: 'Explorar todos los destinos desde {origin}',
  exploreCountryHeading: '{country} — ciudades más baratas desde {origin}',
  exploreBackCountries: 'Todos los países',
  exploreTabCountries: 'Países',
  exploreTabCities: 'Ciudades',
  exploreOnlyDirect: 'Solo directos',
  exploreFilterPlaceholder: 'Filtrar país o ciudad…',
  exploreFlightsFrom: 'Vuelos desde',
  exploreDirectLabel: 'Directo',
  exploreStopsLabel: 'Escalas: una o más',
  exploreCityCountSingular: '1 ciudad',
  exploreCityCountPlural: '{n} ciudades',
  exploreNoResults: 'Ningún destino coincide con este filtro.',
  exploreBackToExplore: 'Volver a explorar destinos',
  heroPanelBadge: 'Todo en una plataforma',
  heroPanelTitle: 'Del vuelo a la guía PDF sin comisiones',
  heroStatFeesVal: '0 €',
  heroStatFeesLabel: 'Comisiones',
  heroStatExploreVal: '40+',
  heroStatExploreLabel: 'Países en vivo',
  heroStatModesVal: '3 medios',
  heroStatModesLabel: 'Avión · Bus · Tren',
  heroStatPdfVal: 'PDF',
  heroStatPdfLabel: 'Guía y mapa gratis',
  heroPanelCta: 'Explorar destinos más baratos',
  howItWorksTitle: 'Cómo funciona FairTryp',
  howItWorksSub: 'Planifica todo tu viaje en 4 pasos sencillos, con enlaces oficiales directos y 0 € de tasas.',
  howStep1Title: '1. Elige o explora',
  howStep1Desc: 'Selecciona fechas exactas o flexibles (0–60 noches), edades de niños o explora todos los destinos.',
  howStep2Title: '2. Compara transportes',
  howStep2Desc: 'Compara avión (incl. combinaciones Ryanair 1 escala), autobús y tren en vivo por precio creciente.',
  howStep3Title: '3. Hoteles y mapa',
  howStep3Desc: 'Descubre los 6 alojamientos más baratos disponibles con fotos reales y mapa interactivo de precios.',
  howStep4Title: '4. Guía completa PDF',
  howStep4Desc: 'Descarga un itinerario día a día con monumentos reales y horarios de check-in sincronizados.',
  continueWithoutTransport: 'Continuar sin transporte',
  continueWithoutTransportHint: '¿Ya tienes billete o viajas en coche? Avanza directamente sin elegir transporte.',
  continueWithoutLodging: 'Continuar sin alojamiento',
  continueWithoutLodgingHint: '¿Ya tienes dónde dormir? Genera tu guía PDF directamente sin alojamiento.',
  lodgingTierLabel: 'Gama de alojamiento',
  lodgingTierBudget: 'Económico',
  lodgingTierBudgetDesc: 'Mejor precio',
  lodgingTierMidrange: 'Confort',
  lodgingTierMidrangeDesc: 'Gama media · 3–4★',
  lodgingTierLuxury: 'Premium',
  lodgingTierLuxuryDesc: 'Alta gama · 4–5★',
  lodgingTierLoading: 'Buscando alojamientos de gama {tier}…',
  mapStyleMap: 'Mapa',
  mapStyleSatellite: 'Satélite',
  mapResetView: 'Centrar',
  mapStaysCount: '{n} en el mapa',
  mapAvailable: 'Disponible',
  mapOpenStayBtn: 'Ver alojamiento',
  mapSelectStayBtn: 'Elegir',
  mapSelectedStayBtn: 'Elegido',
  noTransportIncluded: 'Sin transporte incluido (desplazamiento propio)',
  noLodgingIncluded: 'Sin alojamiento incluido',
};

const fr: Translations = {
  tagline: 'fairtryp.com · Vols & Séjours · Zéro Frais',
  navPlanner: 'Planificateur',
  navSupport: 'Support',
  navLogin: 'Connexion',
  navRegister: 'Inscription',
  navLogout: 'Déconnexion',
  heroPill: 'FairTryp · Recherche de voyages en temps réel',
  heroTitlePlanner: 'Dites-nous où vous allez. Nous trouvons le moins cher.',
  heroDescPlanner:
    'Aller-retour, aller simple ou multi-destinations — tous les opérateurs par prix croissant, hébergements avec photos & carte des prix, et guide PDF.',
  heroTitleProfile: 'Votre profil et voyages favoris.',
  heroDescProfile: 'Accédez à tous vos voyages complets enregistrés : transports, hébergements et guides PDF.',
  heroTitleSupport: 'Comment pouvons-nous aider ?',
  heroDescSupport: 'Envoyez votre question directement à l’équipe FairTryp à support@fairtryp.com.',
  footerDesc: 'Recherche en direct de transports, hébergements avec carte des prix et guides de voyage PDF.',
  stepTrip: 'Voyage',
  stepTransport: 'Transports',
  stepLodging: 'Hébergement',
  stepGuide: 'Guide PDF',
  loadingTransportTitle: 'Recherche en direct chez tous les opérateurs…',
  loadingTransportDetail: 'Comparaison des horaires et tarifs réels en bus, train et avion par prix croissant.',
  loadingExploreTitle: 'Exploration de toutes les destinations les moins chères…',
  loadingExploreDetail: 'Comparaison des tarifs réels vers des dizaines de pays et villes depuis votre départ.',
  loadingLodgingTitle: 'Recherche des 6 hébergements les moins chers avec photos & carte…',
  loadingLodgingDetail: 'Comparaison des tarifs confirmés sur Google Hotels, Booking.com, Agoda, Expedia et Vio.',
  loadingGuideTitle: 'Création de votre guide de voyage détaillé…',
  loadingGuideDetail: 'Sélection des vrais lieux à visiter et synchronisation avec vos horaires de check-in/check-out.',
  whereTo: 'Où souhaitez-vous aller ?',
  multicityTitle: 'Itinéraire multi-destinations',
  tripRoundtrip: 'Aller-retour',
  tripOneway: 'Aller simple',
  tripMulticity: 'Multi-destinations',
  swap: 'Inverser',
  originLabel: 'Départ de',
  originMultiLabel: 'Ville de départ (et retour final)',
  destinationLabel: 'Destination',
  originPlaceholder: 'Ex : Paris',
  destinationPlaceholder: 'Ex : Lisbonne, Madrid, Rome, Londres…',
  cityLabel: 'Ville',
  nightsLabel: 'Nuits',
  nightSingular: 'nuit',
  nightPlural: 'nuits',
  addCity: 'Ajouter une ville',
  removeCity: 'Supprimer la ville',
  routePreview: 'Itinéraire',
  howManyPeople: 'Combien de voyageurs ?',
  travelerSingular: 'voyageur',
  travelerPlural: 'voyageurs',
  adults: 'Adultes',
  adultsHint: '18 ans et plus',
  children: 'Enfants',
  childrenHint: '0 à 17 ans (l’âge modifie le prix)',
  childAgesTitle: 'Âges des enfants à la date du voyage',
  childAgesHint: 'Les âges ajustent les tarifs bébés (<2), enfants (2–11), ados (12–17) et chambres d’hôtel.',
  childNumberLabel: 'Enfant',
  ageUnderOne: '< 1 an',
  ageOneYear: '1 an',
  ageYearsSuffix: 'ans',
  ageBandInfant: 'Bébé',
  ageBandChild: 'Enfant',
  ageBandTeen: 'Ado',
  whenLabel: 'Quand ?',
  exactDates: 'Dates exactes',
  flexibleDates: 'Dates flexibles',
  departureDate: 'Date de départ',
  returnDate: 'Retour',
  calculatedReturn: 'Retour calculé',
  stayNightsOneway: 'Nuits d’hébergement à destination',
  stayNightsHint: 'Mettez 0 nuit si vous n’avez pas besoin d’hôtel (passe directement au guide PDF).',
  monthLabel: 'Mois',
  depMonthLabel: 'Mois d’aller',
  retMonthLabel: 'Mois de retour',
  nightsCountLabel: 'Nombre de nuits',
  zeroNightsBadge: '0 nuit · sans hébergement',
  zeroNightsHint: 'Avec 0 nuit (aller-retour journée / sans hôtel), l’étape hébergement est sautée directement vers le guide PDF.',
  crossMonthHint: 'Aller en {dep} et retour en {ret} : nous calculons les dates les moins chères entre les deux mois.',
  crossMonthMinNightsHint: 'Entre {dep} et {ret}, le minimum est de {min} nuits (votre durée est inférieure : ajustez ou nous associerons les dates les moins chères entre les deux mois).',
  totalNightsLabel: 'Total de nuits',
  distributedAcross: 'nuits réparties sur',
  flexibleHint: 'L’agent compare les jours disponibles dans ce mois et trie du moins cher au plus cher.',
  step1Footer: 'Étape 1 sur 4 · Recherche en direct sur bus, trains et vols par prix croissant.',
  searchTransportsBtn: 'Rechercher les transports',
  searchLegsBtn: 'Rechercher {n} trajets',
  transportsHeading: 'Transports',
  transportsSubRoundtrip: 'Tous les opérateurs triés par prix croissant. Choisissez votre aller et votre retour.',
  transportsSubOneway: 'Aller simple · tous les opérateurs triés par prix croissant.',
  transportsSubMulticity: 'Tous les opérateurs par prix croissant. Choisissez 1 transport par étape ({n}).',
  bestPriceByMode: 'Meilleur prix réel par moyen de transport (aller-retour)',
  bestPriceByModeOneway: 'Meilleur prix réel par moyen de transport (aller simple)',
  cheapest: 'Moins cher',
  cheapestInMode: 'Moins cher en {mode}',
  selectCheapestMode: 'Choisir le {mode} moins cher',
  selectedMode: '✓ {mode} sélectionné',
  perPerson: '/pers.',
  groupTotal: 'total du groupe',
  arrivesOn: 'arrive le',
  goDirectTo: 'Aller directement sur',
  compareGoogleFlights: 'Comparer sur Google Flights',
  stagesTitle: 'Étapes du voyage ({done}/{total} choisies)',
  stagesHint: 'Choisissez la meilleure option pour chaque étape ou sélectionnez le moins cher partout.',
  selectCheapestAll: 'Choisir le moins cher pour chaque trajet',
  stageWord: 'Étape',
  optionsCount: '{n} options',
  otherOperators: 'Vérifier aussi d’autres opérateurs sur cet itinéraire :',
  allModesAscending: 'Tous les moyens (prix croissant)',
  modeAviao: 'Avion',
  modeAutocarro: 'Bus',
  modeComboio: 'Train',
  modeFerry: 'Ferry',
  modeOutro: 'Autre',
  waitFlexibleOut: 'Choisissez d’abord l’aller : le retour affichera les dates correspondant à {n} nuits.',
  noOptionsFilter: 'Aucune option ne correspond à ce filtre de transport.',
  noAutoFares: 'Aucun tarif automatique trouvé pour cette étape ({from} → {to}) le {date}.',
  bookExternalBtn: 'Je réserve cette étape séparément (passer à l’hébergement)',
  bookedExternalDone: '✓ Étape marquée en réservation externe',
  changeTrip: 'Modifier le voyage',
  transportsTotal: 'Total transports',
  chooseStagesToContinue: '{done} sur {total} étapes choisies pour continuer',
  chooseOutboundToContinue: 'Choisissez un transport pour continuer',
  searchLodgingBtn: 'Trouver un hébergement',
  skipLodgingGuideBtn: 'Générer le guide PDF (sans hôtel)',
  infantShortSingular: 'bébé',
  infantShortPlural: 'bébés',
  seatShortSingular: 'place',
  seatShortPlural: 'places',
  lodgingIn: 'Hébergement à {city}',
  lodgingInCities: 'Hébergement dans {n} villes',
  lodgingMultiSub: 'Choisissez 1 hébergement par ville. Explorez la carte ci-dessous et cliquez sur un prix.',
  lodgingSingleSub: 'Check-in {in} · check-out {out} ({nights}) · synchronisé avec votre transport.',
  citiesChosen: 'Villes du voyage ({done}/{total} hébergements choisis)',
  showingCity: 'Affichage pour {city} : check-in {in} → check-out {out} ({nights}).',
  searchAlsoIn: 'Rechercher aussi à {city} ({guests}) :',
  personSingular: 'voyageur',
  personPlural: 'voyageurs',
  noAutoLodging: 'Aucun hébergement automatique disponible à {city} pour ces dates.',
  available: 'Disponible',
  checkInFrom: 'Check-in dès',
  checkOutUntil: 'check-out jusqu’à',
  goDirectBooking: 'Réserver directement',
  viewOnMap: 'Voir sur la carte',
  viewOffers: 'Voir les offres',
  perNight: '/nuit',
  roomsWord: 'chambres',
  priceOnSite: 'Voir le prix sur le site',
  mapTitle: 'Carte des hébergements à {city}',
  mapSub: 'Chaque pin indique l’emplacement réel et le prix total du séjour.',
  mapClickHint: 'Cliquez sur un pin de prix pour ouvrir directement la page de l’hébergement.',
  mapSelected: 'Sélectionné',
  mapNoCoords: 'Coordonnées exactes indisponibles ; ouvrez via Google Maps ou le lien de réservation.',
  mapShowingPartial: '{shown} sur {total} hébergements affichés avec coordonnées GPS confirmées.',
  mapTooltipCta: 'Cliquez sur le pin pour ouvrir l’hébergement ↗',
  changeTransports: 'Modifier les transports',
  lodgingLabel: 'Hébergement',
  tripTotalLabel: 'Total voyage',
  chooseLodgingHint: 'Choisissez l’un des 6 hébergements pour générer votre guide PDF',
  chosenLodgingsCount: '{done} sur {total} hébergements choisis',
  generateGuideBtn: 'Générer le guide PDF',
  downloadPdfFull: 'Télécharger le guide complet PDF',
  downloadPdfShort: 'Télécharger PDF',
  savedToFavoritesView: 'Enregistré · Voir le profil',
  saveToFavorites: 'Enregistrer dans les favoris',
  savingLabel: 'Enregistrement…',
  loginToSaveFavorites: 'Se connecter pour enregistrer',
  aboutDestination: 'À propos de la destination',
  tripSummaryReserves: 'Résumé du voyage et réservations',
  importantWarnings: 'Avis importants',
  detailedAttractions: 'Lieux incontournables ({n})',
  kmFromCenter: 'km du centre',
  localPracticalInfo: 'Infos pratiques sur place',
  gettingAround: 'Se déplacer :',
  gastronomy: 'Gastronomie :',
  usefulTips: 'Conseils utiles',
  changeLodging: 'Modifier l’hébergement',
  newTrip: 'Nouveau voyage',
  kindTransporte: 'Transport',
  kindAlojamento: 'Hébergement',
  kindAtividade: 'Visite',
  kindRefeicao: 'Repas',
  kindAviso: 'Avis',
  extrasTitle: 'Extras recommandés pour votre voyage',
  extrasSub: 'Suggestions utiles adaptées à votre destination et à vos vols — sans frais supplémentaires.',
  extrasZeroFeesNote: 'Zéro frais supplémentaires : exactement le même prix que sur les sites officiels.',
  findTickets: 'Voir les billets',
  authWelcomeBack: 'Bon retour',
  authCreateTitle: 'Créer un compte FairTryp',
  authDefaultSub: 'Enregistrez vos voyages complets (transports, hébergements et guide PDF) dans vos favoris.',
  authLoginTab: 'Connexion',
  authRegisterTab: 'Inscription',
  authNameLabel: 'Nom complet',
  authEmailLabel: 'E-mail',
  authPasswordLabel: 'Mot de passe',
  authConfirmPasswordLabel: 'Confirmer le mot de passe',
  authPasswordPlaceholder: 'Au moins 8 caractères sécurisés',
  authConfirmPlaceholder: 'Répétez votre mot de passe',
  authLoginBtn: 'Se connecter',
  authRegisterBtn: 'Créer un compte gratuit',
  authProcessing: 'Traitement…',
  rulesHeading: 'Règles d’inscription et sécurité du mot de passe :',
  ruleMin8: 'Au moins 8 caractères',
  ruleUpper: '1 lettre majuscule (A–Z)',
  ruleLower: '1 lettre minuscule (a–z)',
  ruleNumber: '1 chiffre (0–9)',
  ruleSpecial: '1 caractère spécial (!@#$%...)',
  rulePasswordsMatch: 'Les mots de passe correspondent',
  rulePasswordsMismatch: 'Les mots de passe ne correspondent pas',
  ruleAcceptTerms: 'J’accepte les Conditions d’utilisation et la Politique de confidentialité de FairTryp',
  ruleViewTerms: 'Voir les règles',
  ruleHideTerms: 'Masquer les règles',
  termsBody:
    '1) FairTryp compare les prix en direct sans frais cachés — toutes les réservations se font directement sur les sites officiels. 2) Votre compte est personnel pour sauvegarder vos voyages favoris. 3) Votre nom et e-mail servent uniquement à l’authentification et au support via support@fairtryp.com.',
  savedTripSingular: 'voyage enregistré',
  savedTripPlural: 'voyages enregistrés',
  backToPlanner: 'Retour au planificateur',
  yourFavoritesTitle: 'Vos voyages favoris',
  yourFavoritesSub: 'Chaque voyage enregistré conserve vos transports, liens d’hébergement et guide PDF complet.',
  loadingFavorites: 'Chargement des favoris…',
  loadingFavoritesSub: 'Récupération de vos voyages enregistrés.',
  noFavoritesTitle: 'Aucun voyage enregistré',
  noFavoritesSub: 'Recherchez transports et hébergements sur FairTryp, générez le guide PDF et cliquez sur Enregistrer.',
  planFirstTrip: 'Planifier un premier voyage',
  savedOn: 'Enregistré le',
  estimatedTotal: 'total estimé',
  transportsWord: 'Transports',
  lodgingsWord: 'Hébergements',
  bookLink: 'Réserver',
  lodgingLink: 'Hébergement',
  openFullGuide: 'Ouvrir le guide complet',
  removeBtn: 'Supprimer',
  supportTitle: 'Support FairTryp',
  supportSub: 'Une question ou un souci ? Votre message est envoyé directement à support@fairtryp.com.',
  supportDirectEmail: 'E-mail direct du support',
  supportDirectHint: 'Nous répondons généralement sous 24 heures ouvrées.',
  supportCategory: 'Catégorie',
  supportCatBooking: 'Question sur les transports ou hébergements',
  supportCatTech: 'Problème technique sur le site',
  supportCatSuggestion: 'Suggestion d’amélioration',
  supportCatPartnership: 'Partenariats / Entreprises',
  supportCatOther: 'Autre sujet',
  supportSubject: 'Objet',
  supportSubjectPh: 'Ex : Question sur un trajet en train ou une réservation',
  supportMessage: 'Message',
  supportMessagePh: 'Décrivez votre demande en détail…',
  supportSendBtn: 'Envoyer à support@fairtryp.com',
  supportSending: 'Envoi en cours…',
  supportSuccessTitle: 'Message envoyé !',
  supportSuccessBody: 'Nous avons bien reçu votre message sur support@fairtryp.com et répondrons à {email}.',
  supportSendAnother: 'Envoyer un autre message',
  supportFaqTitle: 'Questions fréquentes',
  supportFaq1Q: 'FairTryp facture-t-il des frais ?',
  supportFaq1A: 'Non. FairTryp compare les vrais prix en direct sans frais cachés et vous redirige directement vers les sites officiels.',
  supportFaq2Q: 'Comment modifier ou annuler une réservation ?',
  supportFaq2A: 'Les réservations étant faites directement auprès de la compagnie ou plateforme hôtelière, les modifications se font auprès d’eux.',
  supportFaq3Q: 'Puis-je sauvegarder mes voyages et guides PDF ?',
  supportFaq3A: 'Oui ! Créez un compte gratuit et cliquez sur « Enregistrer dans les favoris » à l’Étape 4.',
  liveSearchHeader: 'Recherche en ligne en temps réel',
  sourcesConsulted: 'Sources consultées :',
  errorOriginRequired: 'Indiquez une ville de départ.',
  errorDestinationRequired: 'Indiquez une destination.',
  errorReturnAfterDep: 'La date de retour doit être postérieure au départ.',
  errorMulticityStops: 'Pour un multi-destinations, indiquez au moins 2 villes.',
  shareTrip: 'Partager le voyage',
  shareWhatsApp: 'WhatsApp',
  shareCopyLink: 'Copier le lien',
  shareCopied: 'Lien copié !',
  shareTripBannerTitle: 'Voyage partagé prêt à rechercher',
  shareTripBannerCta: 'Voir les prix maintenant',
  gygExploreTitle: 'Expériences et billets coupe-file en vedette',
  gygExploreSub: 'Découvrez des visites, billets prioritaires et activités avec annulation gratuite jusqu’à 24h (via GetYourGuide).',
  gygDestWidgetTitle: 'Visites et billets disponibles à {city}',
  popularPlacesHeading: 'Destinations populaires',
  installAppBtn: 'Installer l’App',
  installAppFooterBtn: 'Télécharger sur mobile (Android & iOS)',
  installMobileBannerTitle: 'FairTryp sur votre mobile',
  installMobileBannerSub: 'Installation gratuite sur l’écran d’accueil.',
  installModalTitle: 'Installer FairTryp sur mobile',
  installModalSub: 'Application plein écran instantanée sur Android et iPhone.',
  installBenefitFast: 'Lancement instantané en plein écran',
  installBenefitFree: '100% gratuit sans frais de réservation',
  installBenefitNoStore: 'Léger — sans passer par un store',
  installDirectBtn: 'Installer l’app FairTryp maintenant',
  installAlreadyDone: 'L’app FairTryp est déjà installée sur cet appareil !',
  installIosStep1: 'Appuyez sur le bouton Partager en bas de Safari',
  installIosStep2: 'Faites défiler et touchez « Sur l’écran d’accueil »',
  installIosStep3: 'Appuyez sur « Ajouter » en haut à droite',
  installAndroidStep1: 'Ouvrez le menu (⋮) en haut à droite dans Chrome',
  installAndroidStep2: 'Choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil »',
  installAndroidStep3: 'Confirmez « Installer » — l’icône FairTryp apparaît aussitôt',
  installQrTitle: 'Sur ordinateur ? Installez sur votre mobile',
  installQrDesc: 'Scannez le QR Code avec votre téléphone pour installer FairTryp en 5 secondes.',
  heroBadgeZeroFees: '0€ Frais cachés',
  heroBadgeAllModes: 'Avion · Train · Bus',
  heroBadgeRyanair: 'Escales Ryanair 1 arrêt',
  heroBadgePdf: 'Carte + Guide PDF gratuit',
  featuredRoutesTitle: 'Itinéraires populaires à essayer',
  featuredRoutesSub: 'Cliquez sur une idée pour pré-remplir la recherche.',
  featuredRoutesCta: 'Remplir l’itinéraire',
  compareGoogleHotels: 'Google Hotels',
  featuredTagRyanair: 'Ryanair 1 escale',
  featuredTagPlaneBus: 'Avion · Bus',
  featuredTagCityBreak: 'City break',
  featuredTagWeekend: 'Week-end',
  featuredTagTrainBus: 'Train · FlixBus',
  featuredTagMulti: 'Multi-destinations',
  manualOperator: 'Compagnie / Opérateur',
  manualTotalPrice: 'Prix total (€)',
  manualOutbound: 'Aller',
  manualReturn: 'Retour',
  manualFlightFallback: 'Vol choisi',
  manualAsTicket: 'Selon billet',
  externalBooking: 'Réservation externe',
  closeLabel: 'Fermer',
  errorUnexpected: 'Erreur inattendue.',
  errorAuthFailed: 'Échec de l’authentification.',
  errorSaveFav: 'Impossible d’enregistrer dans les favoris.',
  errorRemoveFav: 'Impossible de supprimer des favoris.',
  flexBestDatesTitle: 'Dates les moins chères calculées en {month} ({nights})',
  flexBestDatesSub: 'Nous avons analysé tout le mois pour {nights} et classé les dates les moins chères. Cliquez sur une autre date pour comparer ses options.',
  flexBestDatesMultiSub: 'Nous avons comparé plusieurs dates de départ en {month} pour {nights} et chargé ci-dessous l’itinéraire le moins cher.',
  flexSelectBestPair: 'Choisir le moins cher pour ces dates',
  flexSelectedBestPair: '✓ Moins cher sélectionné',
  flexShowAllDates: 'Voir toutes les dates du mois',
  flexBackToBestDates: 'Retour aux dates les moins chères',
  flexShowingWindow: 'Options les moins chères pour {range}',
  exploreAllOption: 'Explorer toutes les destinations',
  exploreAllOptionSub: 'Découvrez les pays et villes les moins chers depuis votre départ',
  exploreHeading: 'Explorer toutes les destinations depuis {origin}',
  exploreCountryHeading: '{country} — villes les moins chères depuis {origin}',
  exploreBackCountries: 'Tous les pays',
  exploreTabCountries: 'Pays',
  exploreTabCities: 'Villes',
  exploreOnlyDirect: 'Directs uniquement',
  exploreFilterPlaceholder: 'Filtrer un pays ou une ville…',
  exploreFlightsFrom: 'Vols à partir de',
  exploreDirectLabel: 'Direct',
  exploreStopsLabel: 'Correspondances : une ou plus',
  exploreCityCountSingular: '1 ville',
  exploreCityCountPlural: '{n} villes',
  exploreNoResults: 'Aucune destination trouvée pour ce filtre.',
  exploreBackToExplore: 'Retour à l’exploration',
  heroPanelBadge: 'Tout-en-un sans frais',
  heroPanelTitle: 'Du vol au guide PDF, zéro commission',
  heroStatFeesVal: '0 €',
  heroStatFeesLabel: 'Frais FairTryp',
  heroStatExploreVal: '40+',
  heroStatExploreLabel: 'Pays en direct',
  heroStatModesVal: '3 modes',
  heroStatModesLabel: 'Avion · Bus · Train',
  heroStatPdfVal: 'PDF',
  heroStatPdfLabel: 'Guide & carte gratuits',
  heroPanelCta: 'Explorer les destinations pas chères',
  howItWorksTitle: 'Comment fonctionne FairTryp',
  howItWorksSub: 'Organisez tout votre voyage en 4 étapes simples — liens officiels directs et 0 € de frais.',
  howStep1Title: '1. Choisissez ou explorez',
  howStep1Desc: 'Dates exactes ou flexibles (0–60 nuits), âges des enfants, ou explorez tous les pays par prix.',
  howStep2Title: '2. Comparez les transports',
  howStep2Desc: 'Comparez avion (y compris correspondances Ryanair), bus et train en direct par prix croissant.',
  howStep3Title: '3. Top 6 hôtels & carte',
  howStep3Desc: 'Découvrez les 6 hébergements les moins chers disponibles avec photos réelles et carte des prix.',
  howStep4Title: '4. Guide complet PDF',
  howStep4Desc: 'Téléchargez un itinéraire jour par jour avec vrais monuments et horaires synchronisés.',
  continueWithoutTransport: 'Continuer sans transport',
  continueWithoutTransportHint: 'Vous avez déjà vos billets ou voyagez en voiture ? Passez cette étape.',
  continueWithoutLodging: 'Continuer sans hébergement',
  continueWithoutLodgingHint: 'Vous avez déjà un logement ? Générez directement votre guide PDF.',
  lodgingTierLabel: 'Gamme d’hébergement',
  lodgingTierBudget: 'Économique',
  lodgingTierBudgetDesc: 'Meilleur prix',
  lodgingTierMidrange: 'Confort',
  lodgingTierMidrangeDesc: 'Milieu de gamme · 3–4★',
  lodgingTierLuxury: 'Premium',
  lodgingTierLuxuryDesc: 'Haut de gamme · 4–5★',
  lodgingTierLoading: 'Recherche des hébergements {tier}…',
  mapStyleMap: 'Plan',
  mapStyleSatellite: 'Satellite',
  mapResetView: 'Recentrer',
  mapStaysCount: '{n} sur la carte',
  mapAvailable: 'Disponible',
  mapOpenStayBtn: 'Voir l’hébergement',
  mapSelectStayBtn: 'Choisir',
  mapSelectedStayBtn: 'Sélectionné',
  noTransportIncluded: 'Sans transport inclus (trajet propre)',
  noLodgingIncluded: 'Sans hébergement inclus',
};

const de: Translations = {
  tagline: 'fairtryp.com · Flüge & Hotels · 0€ Gebühren',
  navPlanner: 'Planer',
  navSupport: 'Support',
  navLogin: 'Anmelden',
  navRegister: 'Registrieren',
  navLogout: 'Abmelden',
  heroPill: 'FairTryp · Echtzeit-Reisesuche',
  heroTitlePlanner: 'Sag uns dein Ziel. Wir finden den günstigsten Weg.',
  heroDescPlanner:
    'Hin & zurück, nur Hinfahrt oder Multistopp — alle Anbieter nach Preis sortiert, Unterkünfte mit Fotos & Preiskarte sowie PDF-Reiseführer.',
  heroTitleProfile: 'Dein Profil & gespeicherte Reisen.',
  heroDescProfile: 'Greife auf alle gespeicherten Reisen zu: Verbindungen, Unterkünfte und PDF-Reiseführer.',
  heroTitleSupport: 'Wie können wir helfen?',
  heroDescSupport: 'Sende deine Frage direkt an das FairTryp-Team unter support@fairtryp.com.',
  footerDesc: 'Live-Suche für Züge, Busse & Flüge, Unterkünfte mit Preiskarte und PDF-Reiseführer.',
  stepTrip: 'Reise',
  stepTransport: 'Transport',
  stepLodging: 'Unterkunft',
  stepGuide: 'PDF-Guide',
  loadingTransportTitle: 'Suche live bei allen Anbietern…',
  loadingTransportDetail: 'Prüfe echte Fahrpläne und Preise für Bus, Zug und Flug aufsteigend nach Preis.',
  loadingExploreTitle: 'Entdecke alle günstigsten Reiseziele…',
  loadingExploreDetail: 'Vergleiche Live-Preise für Dutzende Länder und Städte ab deinem Startort.',
  loadingLodgingTitle: 'Suche die 6 günstigsten Unterkünfte mit Fotos & Karte…',
  loadingLodgingDetail: 'Vergleiche echte Verfügbarkeit über Google Hotels, Booking.com, Agoda, Expedia und Vio.',
  loadingGuideTitle: 'Erstelle deinen detaillierten Reiseführer…',
  loadingGuideDetail: 'Sammle echte Sehenswürdigkeiten und stimme alle Zeiten auf Check-in & Check-out ab.',
  whereTo: 'Wohin möchtest du reisen?',
  multicityTitle: 'Multistopp-Route',
  tripRoundtrip: 'Hin & zurück',
  tripOneway: 'Nur Hinfahrt',
  tripMulticity: 'Multistopp',
  swap: 'Tauschen',
  originLabel: 'Abfahrt von',
  originMultiLabel: 'Startstadt (und Rückkehr)',
  destinationLabel: 'Reiseziel',
  originPlaceholder: 'z. B. Berlin',
  destinationPlaceholder: 'z. B. Lissabon, Madrid, Rom, Paris…',
  cityLabel: 'Stadt',
  nightsLabel: 'Nächte',
  nightSingular: 'Nacht',
  nightPlural: 'Nächte',
  addCity: 'Stadt hinzufügen',
  removeCity: 'Stadt entfernen',
  routePreview: 'Route',
  howManyPeople: 'Wie viele Reisende?',
  travelerSingular: 'Reisender',
  travelerPlural: 'Reisende',
  adults: 'Erwachsene',
  adultsHint: 'Ab 18 Jahren',
  children: 'Kinder',
  childrenHint: '0–17 Jahre (Alter beeinflusst Preis)',
  childAgesTitle: 'Alter der Kinder am Reisedatum',
  childAgesHint: 'Das Alter passt Baby- (<2), Kinder- (2–11), Jugendtarife (12–17) und Hotelzimmer an.',
  childNumberLabel: 'Kind',
  ageUnderOne: '< 1 Jahr',
  ageOneYear: '1 Jahr',
  ageYearsSuffix: 'Jahre',
  ageBandInfant: 'Baby',
  ageBandChild: 'Kind',
  ageBandTeen: 'Jugendl.',
  whenLabel: 'Wann?',
  exactDates: 'Genaue Daten',
  flexibleDates: 'Flexible Daten',
  departureDate: 'Abreisedatum',
  returnDate: 'Rückreise',
  calculatedReturn: 'Berechnete Rückreise',
  stayNightsOneway: 'Übernachtungen am Zielort',
  stayNightsHint: 'Wähle 0 Nächte, wenn du keine Unterkunft brauchst (springt direkt zum PDF-Guide).',
  monthLabel: 'Monat',
  depMonthLabel: 'Hinreisemonat',
  retMonthLabel: 'Rückreisemonat',
  nightsCountLabel: 'Anzahl Nächte',
  zeroNightsBadge: '0 Nächte · ohne Unterkunft',
  zeroNightsHint: 'Bei 0 Nächten (Tagesausflug / ohne Hotel) wird der Unterkunftsschritt direkt zum PDF-Guide übersprungen.',
  crossMonthHint: 'Hinfahrt im {dep} und Rückfahrt im {ret}: Wir berechnen automatisch die günstigsten Daten beider Monate.',
  crossMonthMinNightsHint: 'Zwischen {dep} und {ret} sind mindestens {min} Nächte nötig (passe die Nächte an oder wir kombinieren die günstigsten Daten beider Monate).',
  totalNightsLabel: 'Nächte gesamt',
  distributedAcross: 'Nächte verteilt auf',
  flexibleHint: 'Der Agent prüft verfügbare Tage in diesem Monat und sortiert vom günstigsten Preis an.',
  step1Footer: 'Schritt 1 von 4 · Live-Suche für Bus, Zug & Flug nach Preis sortiert.',
  searchTransportsBtn: 'Verbindungen suchen',
  searchLegsBtn: '{n} Strecken suchen',
  transportsHeading: 'Transport',
  transportsSubRoundtrip: 'Alle verfügbaren Anbieter aufsteigend sortiert. Wähle Hin- und Rückfahrt.',
  transportsSubOneway: 'Nur Hinfahrt · alle Anbieter aufsteigend nach Preis sortiert.',
  transportsSubMulticity: 'Alle Anbieter nach Preis sortiert. Wähle je 1 Verbindung pro Strecke ({n}).',
  bestPriceByMode: 'Bester Live-Preis je Verkehrsmittel (Hin & zurück)',
  bestPriceByModeOneway: 'Bester Live-Preis je Verkehrsmittel (Nur Hinfahrt)',
  cheapest: 'Günstigste',
  cheapestInMode: 'Günstigste ({mode})',
  selectCheapestMode: 'Günstigste {mode} wählen',
  selectedMode: '✓ {mode} ausgewählt',
  perPerson: '/Person',
  groupTotal: 'Gruppenpreis',
  arrivesOn: 'Ankunft am',
  goDirectTo: 'Direkt zu',
  compareGoogleFlights: 'Auf Google Flights vergleichen',
  stagesTitle: 'Reiseabschnitte ({done}/{total} gewählt)',
  stagesHint: 'Wähle die beste Option je Abschnitt oder automatisch die günstigste überall.',
  selectCheapestAll: 'Günstigste auf allen Strecken wählen',
  stageWord: 'Etappe',
  optionsCount: '{n} Optionen',
  otherOperators: 'Auch weitere Anbieter auf dieser Strecke prüfen:',
  allModesAscending: 'Alle Verkehrsmittel (aufsteigend)',
  modeAviao: 'Flug',
  modeAutocarro: 'Bus',
  modeComboio: 'Zug',
  modeFerry: 'Fähre',
  modeOutro: 'Andere',
  waitFlexibleOut: 'Wähle zuerst die Hinfahrt: die Rückfahrt zeigt passende Daten für {n} Nächte.',
  noOptionsFilter: 'Keine Optionen für diesen Filter.',
  noAutoFares: 'Keine automatischen Tarife für {from} → {to} am {date} gefunden.',
  bookExternalBtn: 'Ich buche diese Etappe separat (weiter zu Unterkünften)',
  bookedExternalDone: '✓ Etappe als externe Buchung markiert',
  changeTrip: 'Reise ändern',
  transportsTotal: 'Transport gesamt',
  chooseStagesToContinue: '{done} von {total} Strecken gewählt',
  chooseOutboundToContinue: 'Wähle eine Verbindung, um fortzufahren',
  searchLodgingBtn: 'Unterkunft suchen',
  skipLodgingGuideBtn: 'PDF-Guide erstellen (ohne Unterkunft)',
  infantShortSingular: 'Baby',
  infantShortPlural: 'Babys',
  seatShortSingular: 'Sitz',
  seatShortPlural: 'Sitze',
  lodgingIn: 'Unterkünfte in {city}',
  lodgingInCities: 'Unterkünfte in {n} Städten',
  lodgingMultiSub: 'Wähle 1 Unterkunft pro Stadt. Unten kannst du die Karte nutzen und Preis-Pins anklicken.',
  lodgingSingleSub: 'Check-in {in} · Check-out {out} ({nights}) · abgestimmt auf deine Verbindung.',
  citiesChosen: 'Reisestädte ({done}/{total} Unterkünfte gewählt)',
  showingCity: 'Anzeige für {city}: Check-in {in} → Check-out {out} ({nights}).',
  searchAlsoIn: 'Auch suchen in {city} ({guests}):',
  personSingular: 'Gast',
  personPlural: 'Gäste',
  noAutoLodging: 'Keine automatisch bestätigten Unterkünfte in {city} für diese Daten gefunden.',
  available: 'Verfügbar',
  checkInFrom: 'Check-in ab',
  checkOutUntil: 'Check-out bis',
  goDirectBooking: 'Direkt buchen',
  viewOnMap: 'Auf Karte zeigen',
  viewOffers: 'Angebote ansehen',
  perNight: '/Nacht',
  roomsWord: 'Zimmer',
  priceOnSite: 'Preis auf Website prüfen',
  mapTitle: 'Unterkunftskarte in {city}',
  mapSub: 'Jeder Pin zeigt den echten Standort und den Gesamtpreis.',
  mapClickHint: 'Klicke auf einen Preis-Pin, um die Unterkunft direkt zu öffnen.',
  mapSelected: 'Ausgewählt',
  mapNoCoords: 'Exakte Koordinaten nicht verfügbar; nutze Google Maps oder den Buchungslink.',
  mapShowingPartial: '{shown} von {total} Unterkünften mit bestätigten GPS-Daten angezeigt.',
  mapTooltipCta: 'Pin anklicken, um die Unterkunft zu öffnen ↗',
  changeTransports: 'Transport ändern',
  lodgingLabel: 'Unterkunft',
  tripTotalLabel: 'Reise gesamt',
  chooseLodgingHint: 'Wähle eine der 6 Unterkünfte, um deinen PDF-Reiseführer zu erstellen',
  chosenLodgingsCount: '{done} von {total} Unterkünften gewählt',
  generateGuideBtn: 'PDF-Reiseführer erstellen',
  downloadPdfFull: 'Kompletten PDF-Guide herunterladen',
  downloadPdfShort: 'PDF herunterladen',
  savedToFavoritesView: 'Gespeichert · Profil ansehen',
  saveToFavorites: 'Reise als Favorit speichern',
  savingLabel: 'Speichern…',
  loginToSaveFavorites: 'Anmelden zum Speichern',
  aboutDestination: 'Über das Reiseziel',
  tripSummaryReserves: 'Reiseübersicht & Buchungen',
  importantWarnings: 'Wichtige Hinweise',
  detailedAttractions: 'Top-Sehenswürdigkeiten ({n})',
  kmFromCenter: 'km vom Zentrum',
  localPracticalInfo: 'Praktische Tipps vor Ort',
  gettingAround: 'Unterwegs vor Ort:',
  gastronomy: 'Essen & Trinken:',
  usefulTips: 'Nützliche Tipps',
  changeLodging: 'Unterkunft ändern',
  newTrip: 'Neue Reise',
  kindTransporte: 'Transport',
  kindAlojamento: 'Unterkunft',
  kindAtividade: 'Highlight',
  kindRefeicao: 'Essen',
  kindAviso: 'Hinweis',
  extrasTitle: 'Empfohlene Extras für deine Reise',
  extrasSub: 'Passende Empfehlungen für dein Reiseziel und deine Verbindungen — ohne Zusatzgebühren.',
  extrasZeroFeesNote: 'Keine Zusatzgebühren: gleicher Preis wie auf den offiziellen Partnerseiten.',
  findTickets: 'Tickets ansehen',
  authWelcomeBack: 'Willkommen zurück',
  authCreateTitle: 'FairTryp-Konto erstellen',
  authDefaultSub: 'Speichere komplette Reisen (Transport, Unterkunft und PDF-Guide) in deinen Favoriten.',
  authLoginTab: 'Anmelden',
  authRegisterTab: 'Registrieren',
  authNameLabel: 'Vollständiger Name',
  authEmailLabel: 'E-Mail',
  authPasswordLabel: 'Passwort',
  authConfirmPasswordLabel: 'Passwort bestätigen',
  authPasswordPlaceholder: 'Mindestens 8 sichere Zeichen',
  authConfirmPlaceholder: 'Passwort wiederholen',
  authLoginBtn: 'Anmelden',
  authRegisterBtn: 'Kostenloses Konto erstellen',
  authProcessing: 'Wird verarbeitet…',
  rulesHeading: 'Registrierungs- & Passwortregeln:',
  ruleMin8: 'Mindestens 8 Zeichen',
  ruleUpper: '1 Großbuchstabe (A–Z)',
  ruleLower: '1 Kleinbuchstabe (a–z)',
  ruleNumber: '1 Ziffer (0–9)',
  ruleSpecial: '1 Sonderzeichen (!@#$%...)',
  rulePasswordsMatch: 'Passwörter stimmen überein',
  rulePasswordsMismatch: 'Passwörter stimmen nicht überein',
  ruleAcceptTerms: 'Ich akzeptiere die Nutzungsbedingungen und Datenschutzrichtlinien von FairTryp',
  ruleViewTerms: 'Regeln anzeigen',
  ruleHideTerms: 'Regeln ausblenden',
  termsBody:
    '1) FairTryp vergleicht echte Live-Preise ohne versteckte Gebühren — alle Buchungen erfolgen direkt auf den offiziellen Websites. 2) Dein Konto dient dem persönlichen Speichern von Lieblingsreisen. 3) Name und E-Mail werden nur für Login und Support über support@fairtryp.com genutzt.',
  savedTripSingular: 'gespeicherte Reise',
  savedTripPlural: 'gespeicherte Reisen',
  backToPlanner: 'Zurück zum Planer',
  yourFavoritesTitle: 'Deine Lieblingsreisen',
  yourFavoritesSub: 'Jede gespeicherte Reise enthält Verbindungen, direkte Unterkunftslinks und den PDF-Guide.',
  loadingFavorites: 'Favoriten werden geladen…',
  loadingFavoritesSub: 'Gespeicherte Reisen werden abgerufen.',
  noFavoritesTitle: 'Noch keine Reisen gespeichert',
  noFavoritesSub: 'Suche Transport und Unterkunft auf FairTryp, erstelle deinen PDF-Guide und speichere ihn als Favorit.',
  planFirstTrip: 'Erste Reise planen',
  savedOn: 'Gespeichert am',
  estimatedTotal: 'geschätzte Gesamtkosten',
  transportsWord: 'Verbindungen',
  lodgingsWord: 'Unterkünfte',
  bookLink: 'Buchen',
  lodgingLink: 'Unterkunft',
  openFullGuide: 'Kompletten Guide öffnen',
  removeBtn: 'Entfernen',
  supportTitle: 'FairTryp Support',
  supportSub: 'Fragen oder Feedback? Deine Nachricht geht direkt an support@fairtryp.com.',
  supportDirectEmail: 'Direkte Support-E-Mail',
  supportDirectHint: 'Wir antworten normalerweise innerhalb von 24 Werktagsstunden.',
  supportCategory: 'Kategorie',
  supportCatBooking: 'Frage zu Transport oder Unterkunft',
  supportCatTech: 'Technisches Problem auf der Website',
  supportCatSuggestion: 'Verbesserungsvorschlag',
  supportCatPartnership: 'Partnerschaften / Unternehmen',
  supportCatOther: 'Sonstiges Anliegen',
  supportSubject: 'Betreff',
  supportSubjectPh: 'z. B. Frage zu einer Zugverbindung oder Buchung',
  supportMessage: 'Nachricht',
  supportMessagePh: 'Beschreibe dein Anliegen im Detail…',
  supportSendBtn: 'An support@fairtryp.com senden',
  supportSending: 'Wird gesendet…',
  supportSuccessTitle: 'Nachricht erfolgreich gesendet!',
  supportSuccessBody: 'Wir haben deine Nachricht unter support@fairtryp.com erhalten und antworten an {email}.',
  supportSendAnother: 'Weitere Nachricht senden',
  supportFaqTitle: 'Häufig gestellte Fragen',
  supportFaq1Q: 'Erhebt FairTryp Gebühren?',
  supportFaq1A: 'Nein. FairTryp vergleicht echte Online-Preise ohne Aufschlag und leitet dich direkt zur offiziellen Website weiter.',
  supportFaq2Q: 'Wie ändere oder storniere ich eine Buchung?',
  supportFaq2A: 'Da Buchungen direkt bei der Airline, dem Bus-/Bahnanbieter oder Hotelportal erfolgen, werden Änderungen dort abgewickelt.',
  supportFaq3Q: 'Kann ich meine Reisen und PDF-Guides speichern?',
  supportFaq3A: 'Ja! Erstelle ein kostenloses Konto und klicke in Schritt 4 auf „Reise als Favorit speichern“.',
  liveSearchHeader: 'Live-Onlinesuche',
  sourcesConsulted: 'Geprüfte Quellen:',
  errorOriginRequired: 'Bitte gib einen Abfahrtsort ein.',
  errorDestinationRequired: 'Bitte gib ein Reiseziel ein.',
  errorReturnAfterDep: 'Das Rückreisedatum muss nach der Abreise liegen.',
  errorMulticityStops: 'Gib bei Multistopp-Reisen mindestens 2 Zielstädte an.',
  shareTrip: 'Reise teilen',
  shareWhatsApp: 'WhatsApp',
  shareCopyLink: 'Link kopieren',
  shareCopied: 'Link kopiert!',
  shareTripBannerTitle: 'Geteilte Reise bereit zur Suche',
  shareTripBannerCta: 'Live-Preise jetzt suchen',
  gygExploreTitle: 'Empfohlene Erlebnisse & Tickets ohne Anstehen',
  gygExploreSub: 'Entdecke Touren, bevorzugten Einlass und Aktivitäten mit kostenloser Stornierung bis 24 Std. vorher (über GetYourGuide).',
  gygDestWidgetTitle: 'Touren & Tickets in {city}',
  popularPlacesHeading: 'Beliebte Orte',
  installAppBtn: 'App installieren',
  installAppFooterBtn: 'Für Mobilgeräte laden (Android & iOS)',
  installMobileBannerTitle: 'FairTryp auf deinem Handy',
  installMobileBannerSub: 'Kostenlos zum Startbildschirm hinzufügen.',
  installModalTitle: 'FairTryp auf dem Handy installieren',
  installModalSub: 'Sofortige Vollbild-App auf Android und iPhone.',
  installBenefitFast: 'Sofortstart im Vollbildmodus',
  installBenefitFree: '100% kostenlos ohne Buchungsgebühren',
  installBenefitNoStore: 'Schlank — kein App-Store nötig',
  installDirectBtn: 'FairTryp App jetzt installieren',
  installAlreadyDone: 'Die FairTryp App ist bereits auf diesem Gerät installiert!',
  installIosStep1: 'Tippe unten in Safari auf das Teilen-Symbol',
  installIosStep2: 'Scrolle nach unten und tippe auf „Zum Home-Bildschirm“',
  installIosStep3: 'Tippe oben rechts auf „Hinzufügen“',
  installAndroidStep1: 'Tippe oben rechts in Chrome auf das Menü (⋮)',
  installAndroidStep2: 'Wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“',
  installAndroidStep3: 'Bestätige „Installieren“ — das FairTryp-Symbol erscheint sofort',
  installQrTitle: 'Am Computer? Auf dem Handy installieren',
  installQrDesc: 'Scanne den QR-Code mit dem Handy, um FairTryp in 5 Sekunden zu installieren.',
  heroBadgeZeroFees: '0€ Zusatzgebühren',
  heroBadgeAllModes: 'Flug · Zug · Bus',
  heroBadgeRyanair: 'Ryanair 1-Stopp-Kombis',
  heroBadgePdf: 'Preiskarte + gratis PDF-Guide',
  featuredRoutesTitle: 'Beliebte Routen zum Testen',
  featuredRoutesSub: 'Klicke auf eine Idee, um die Suche sofort auszufüllen.',
  featuredRoutesCta: 'Route übernehmen',
  compareGoogleHotels: 'Google Hotels',
  featuredTagRyanair: 'Ryanair 1 Stopp',
  featuredTagPlaneBus: 'Flug · Bus',
  featuredTagCityBreak: 'Städtetrip',
  featuredTagWeekend: 'Wochenende',
  featuredTagTrainBus: 'Zug · FlixBus',
  featuredTagMulti: 'Multistopp',
  manualOperator: 'Anbieter / Airline',
  manualTotalPrice: 'Gesamtpreis (€)',
  manualOutbound: 'Hinfahrt',
  manualReturn: 'Rückfahrt',
  manualFlightFallback: 'Gewählter Flug',
  manualAsTicket: 'Laut Ticket',
  externalBooking: 'Externe Buchung',
  closeLabel: 'Schließen',
  errorUnexpected: 'Unerwarteter Fehler.',
  errorAuthFailed: 'Anmeldung fehlgeschlagen.',
  errorSaveFav: 'Konnte nicht in Favoriten gespeichert werden.',
  errorRemoveFav: 'Konnte nicht aus Favoriten entfernt werden.',
  flexBestDatesTitle: 'Günstigste Reisedaten in {month} ({nights})',
  flexBestDatesSub: 'Wir haben den gesamten Monat für {nights} verglichen und die günstigsten Daten berechnet. Klicke auf ein anderes Datum für dessen Optionen.',
  flexBestDatesMultiSub: 'Wir haben Startdaten in {month} für {nights} verglichen und die günstigste Multistopp-Route unten geladen.',
  flexSelectBestPair: 'Günstigste für diese Daten wählen',
  flexSelectedBestPair: '✓ Günstigste gewählt',
  flexShowAllDates: 'Alle Daten im Monat anzeigen',
  flexBackToBestDates: 'Zurück zu den günstigsten Daten',
  flexShowingWindow: 'Günstigste Optionen für {range}',
  exploreAllOption: 'Alle Reiseziele entdecken',
  exploreAllOptionSub: 'Finde die günstigsten Länder & Städte ab deinem Startort',
  exploreHeading: 'Alle Reiseziele ab {origin} entdecken',
  exploreCountryHeading: '{country} — günstigste Städte ab {origin}',
  exploreBackCountries: 'Alle Länder',
  exploreTabCountries: 'Länder',
  exploreTabCities: 'Städte',
  exploreOnlyDirect: 'Nur Direktflüge',
  exploreFilterPlaceholder: 'Land oder Stadt filtern…',
  exploreFlightsFrom: 'Flüge ab',
  exploreDirectLabel: 'Direkt',
  exploreStopsLabel: 'Umstiege: ein oder mehr',
  exploreCityCountSingular: '1 Stadt',
  exploreCityCountPlural: '{n} Städte',
  exploreNoResults: 'Keine Reiseziele für diesen Filter gefunden.',
  exploreBackToExplore: 'Zurück zu allen Reisezielen',
  heroPanelBadge: 'Alles auf einer Plattform',
  heroPanelTitle: 'Vom Flug zum PDF-Guide ohne Gebühren',
  heroStatFeesVal: '0 €',
  heroStatFeesLabel: 'FairTryp-Gebühren',
  heroStatExploreVal: '40+',
  heroStatExploreLabel: 'Länder live',
  heroStatModesVal: '3 Modi',
  heroStatModesLabel: 'Flug · Bus · Bahn',
  heroStatPdfVal: 'PDF',
  heroStatPdfLabel: 'Guide & Karte gratis',
  heroPanelCta: 'Günstigste Reiseziele entdecken',
  howItWorksTitle: 'So funktioniert FairTryp',
  howItWorksSub: 'Plane deine gesamte Reise in 4 Schritten — direkte Anbieter-Links und 0 € Aufschlag.',
  howStep1Title: '1. Wählen oder entdecken',
  howStep1Desc: 'Exakte oder flexible Daten (0–60 Nächte), Kinderalter oder alle Reiseziele nach Preis erkunden.',
  howStep2Title: '2. Live-Transportvergleich',
  howStep2Desc: 'Vergleiche Flüge (inkl. Ryanair-Umstiege), Busse und Züge live aufsteigend nach Preis.',
  howStep3Title: '3. Top 6 Hotels & Karte',
  howStep3Desc: 'Finde die 6 günstigsten verfügbaren Unterkünfte mit echten Fotos und interaktiver Preiskarte.',
  howStep4Title: '4. Gratis PDF-Reiseführer',
  howStep4Desc: 'Lade deinen Tagesplan mit echten Sehenswürdigkeiten und abgestimmten Check-in-Zeiten herunter.',
  continueWithoutTransport: 'Ohne Transport weiter',
  continueWithoutTransportHint: 'Du hast bereits Tickets oder fährst mit dem Auto? Überspringe diesen Schritt.',
  continueWithoutLodging: 'Ohne Unterkunft weiter',
  continueWithoutLodgingHint: 'Schon eine Unterkunft gebucht? Erstelle deinen PDF-Reiseführer direkt.',
  lodgingTierLabel: 'Preisklasse der Unterkunft',
  lodgingTierBudget: 'Günstig',
  lodgingTierBudgetDesc: 'Bester Preis',
  lodgingTierMidrange: 'Komfort',
  lodgingTierMidrangeDesc: 'Mittelklasse · 3–4★',
  lodgingTierLuxury: 'Premium',
  lodgingTierLuxuryDesc: 'Gehoben · 4–5★',
  lodgingTierLoading: 'Suche Unterkünfte der Klasse {tier}…',
  mapStyleMap: 'Karte',
  mapStyleSatellite: 'Satellit',
  mapResetView: 'Zentrieren',
  mapStaysCount: '{n} auf Karte',
  mapAvailable: 'Verfügbar',
  mapOpenStayBtn: 'Unterkunft öffnen',
  mapSelectStayBtn: 'Auswählen',
  mapSelectedStayBtn: 'Ausgewählt',
  noTransportIncluded: 'Kein Transport enthalten (eigene Anreise)',
  noLodgingIncluded: 'Keine Unterkunft enthalten',
};

export const TRANSLATIONS: Record<AppLanguage, Translations> = { pt, en, es, fr, de };

export function fmtTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}
