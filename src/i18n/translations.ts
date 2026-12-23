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
  whenLabel: string;
  exactDates: string;
  flexibleDates: string;
  departureDate: string;
  returnDate: string;
  calculatedReturn: string;
  stayNightsOneway: string;
  stayNightsHint: string;
  monthLabel: string;
  nightsCountLabel: string;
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
  adultsHint: '12 anos ou mais',
  children: 'Crianças',
  childrenHint: 'Menos de 12 anos',
  whenLabel: 'Quando?',
  exactDates: 'Datas exatas',
  flexibleDates: 'Datas flexíveis',
  departureDate: 'Data de partida',
  returnDate: 'Regresso',
  calculatedReturn: 'Regresso calculado',
  stayNightsOneway: 'Noites de alojamento no destino',
  stayNightsHint: 'Usado no passo seguinte para encontrar os 6 alojamentos mais baratos e gerar o guia PDF.',
  monthLabel: 'Mês',
  nightsCountLabel: 'Número de noites',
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
  adultsHint: '12 years and older',
  children: 'Children',
  childrenHint: 'Under 12 years',
  whenLabel: 'When?',
  exactDates: 'Exact dates',
  flexibleDates: 'Flexible dates',
  departureDate: 'Departure date',
  returnDate: 'Return date',
  calculatedReturn: 'Calculated return',
  stayNightsOneway: 'Accommodation nights at destination',
  stayNightsHint: 'Used in the next step to find the 6 cheapest stays and generate your PDF guide.',
  monthLabel: 'Month',
  nightsCountLabel: 'Number of nights',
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
};

const es: Translations = {
  ...en,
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
  loadingLodgingTitle: 'Buscando los 6 alojamientos más baratos con fotos y mapa…',
  loadingLodgingDetail: 'Comparando tarifas reales en Booking.com, Google Hotels, Agoda, Expedia y Vio.',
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
  adultsHint: '12 años o más',
  children: 'Niños',
  childrenHint: 'Menores de 12 años',
  whenLabel: '¿Cuándo?',
  exactDates: 'Fechas exactas',
  flexibleDates: 'Fechas flexibles',
  departureDate: 'Fecha de salida',
  returnDate: 'Regreso',
  calculatedReturn: 'Regreso calculado',
  stayNightsOneway: 'Noches de alojamiento en destino',
  stayNightsHint: 'Se usa en el siguiente paso para buscar los 6 alojamientos más baratos y crear la guía PDF.',
  monthLabel: 'Mes',
  nightsCountLabel: 'Número de noches',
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
  changeTrip: 'Cambiar viaje',
  transportsTotal: 'Total transportes',
  searchLodgingBtn: 'Buscar alojamiento',
  lodgingIn: 'Alojamiento en {city}',
  lodgingInCities: 'Alojamiento en {n} ciudades',
  available: 'Disponible',
  goDirectBooking: 'Ir directo a reservar',
  viewOnMap: 'Ver en el mapa',
  viewOffers: 'Ver ofertas',
  perNight: '/noche',
  roomsWord: 'habitaciones',
  mapTitle: 'Mapa de alojamientos en {city}',
  mapSub: 'Cada pin muestra la ubicación real y el precio total.',
  mapClickHint: 'Haz clic en cualquier pin para abrir directamente la página del alojamiento.',
  mapSelected: 'Seleccionado',
  mapTooltipCta: 'Haz clic en el pin para abrir el alojamiento ↗',
  changeTransports: 'Cambiar transportes',
  lodgingLabel: 'Alojamiento',
  tripTotalLabel: 'Total viaje',
  generateGuideBtn: 'Generar guía de viaje',
  downloadPdfFull: 'Descargar guía completa en PDF',
  downloadPdfShort: 'Descargar PDF',
  saveToFavorites: 'Guardar viaje en favoritos',
  savedToFavoritesView: 'Guardado en favoritos · Ver perfil',
  loginToSaveFavorites: 'Entrar para guardar en favoritos',
  aboutDestination: 'Sobre el destino',
  tripSummaryReserves: 'Resumen del viaje y reservas',
  importantWarnings: 'Avisos importantes',
  detailedAttractions: 'Puntos turísticos destacados ({n})',
  localPracticalInfo: 'Información práctica local',
  gettingAround: 'Cómo moverse:',
  gastronomy: 'Gastronomía:',
  usefulTips: 'Consejos útiles',
  changeLodging: 'Cambiar alojamiento',
  newTrip: 'Nuevo viaje',
  extrasTitle: 'Extras recomendados para tu viaje',
  extrasSub: 'Sugerencias útiles adaptadas a tu destino y vuelos — sin comisiones extra.',
  extrasZeroFeesNote: 'Cero tarifas adicionales: pagas exactamente el mismo precio que en las webs oficiales.',
  findTickets: 'Ver entradas',
  authWelcomeBack: 'Bienvenido de nuevo',
  authCreateTitle: 'Crear cuenta FairTryp',
  authLoginTab: 'Entrar',
  authRegisterTab: 'Registrarse',
  authNameLabel: 'Nombre completo',
  authPasswordLabel: 'Contraseña',
  authConfirmPasswordLabel: 'Confirmar contraseña',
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
  backToPlanner: 'Volver al planificador',
  yourFavoritesTitle: 'Tus viajes favoritos',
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
  supportMessage: 'Mensaje',
  supportSendBtn: 'Enviar a support@fairtryp.com',
  supportSending: 'Enviando…',
  supportSuccessTitle: '¡Mensaje enviado con éxito!',
  supportSuccessBody: 'Recibimos tu mensaje en support@fairtryp.com y te responderemos a {email}.',
  supportSendAnother: 'Enviar otro mensaje',
  supportFaqTitle: 'Preguntas frecuentes',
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
  installDirectBtn: 'Instalar App FairTryp ahora',
  installQrTitle: '¿En el ordenador? Instálala en tu móvil',
  installQrDesc: 'Escanea el código QR con tu móvil para abrir FairTryp e instalarla en 5 segundos.',
  heroBadgeZeroFees: '0€ Comisiones',
  heroBadgeAllModes: 'Avión · Tren · Autobús',
  heroBadgeRyanair: 'Escalas Ryanair automáticas',
  heroBadgePdf: 'Mapa + Guía PDF gratis',
  featuredRoutesTitle: 'Rutas populares para probar ahora',
  featuredRoutesSub: 'Haz clic en cualquier idea para rellenar la búsqueda al instante.',
  featuredRoutesCta: 'Rellenar ruta',
};

const fr: Translations = {
  ...en,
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
  heroTitleSupport: 'Comment pouvons-nous aider ?',
  heroDescSupport: 'Envoyez votre question directement à l’équipe FairTryp à support@fairtryp.com.',
  footerDesc: 'Recherche en direct de transports, hébergements avec carte des prix et guides de voyage PDF.',
  stepTrip: 'Voyage',
  stepTransport: 'Transports',
  stepLodging: 'Hébergement',
  stepGuide: 'Guide PDF',
  whereTo: 'Où souhaitez-vous aller ?',
  multicityTitle: 'Itinéraire multi-destinations',
  tripRoundtrip: 'Aller-retour',
  tripOneway: 'Aller simple',
  tripMulticity: 'Multi-destinations',
  swap: 'Inverser',
  originLabel: 'Départ de',
  destinationLabel: 'Destination',
  cityLabel: 'Ville',
  nightsLabel: 'Nuits',
  nightSingular: 'nuit',
  nightPlural: 'nuits',
  addCity: 'Ajouter une ville',
  howManyPeople: 'Combien de voyageurs ?',
  travelerSingular: 'voyageur',
  travelerPlural: 'voyageurs',
  adults: 'Adultes',
  children: 'Enfants',
  whenLabel: 'Quand ?',
  exactDates: 'Dates exactes',
  flexibleDates: 'Dates flexibles',
  departureDate: 'Date de départ',
  returnDate: 'Retour',
  calculatedReturn: 'Retour calculé',
  stayNightsOneway: 'Nuits d’hébergement à destination',
  monthLabel: 'Mois',
  nightsCountLabel: 'Nombre de nuits',
  searchTransportsBtn: 'Rechercher les transports',
  searchLegsBtn: 'Rechercher {n} trajets',
  cheapest: 'Moins cher',
  modeAviao: 'Avion',
  modeAutocarro: 'Bus',
  modeComboio: 'Train',
  modeFerry: 'Ferry',
  modeOutro: 'Autre',
  allModesAscending: 'Tous les moyens (prix croissant)',
  selectCheapestAll: 'Choisir le moins cher pour chaque trajet',
  changeTrip: 'Modifier le voyage',
  searchLodgingBtn: 'Trouver un hébergement',
  lodgingIn: 'Hébergement à {city}',
  viewOnMap: 'Voir sur la carte',
  goDirectBooking: 'Réserver directement',
  mapTitle: 'Carte des hébergements à {city}',
  mapClickHint: 'Cliquez sur un pin de prix pour ouvrir directement la page de l’hébergement.',
  generateGuideBtn: 'Générer le guide PDF',
  downloadPdfFull: 'Télécharger le guide complet PDF',
  downloadPdfShort: 'Télécharger PDF',
  extrasTitle: 'Extras recommandés pour votre voyage',
  extrasSub: 'Suggestions utiles adaptées à votre destination et à vos vols — sans frais supplémentaires.',
  extrasZeroFeesNote: 'Zéro frais supplémentaires : exactement le même prix que sur les sites officiels.',
  findTickets: 'Voir les billets',
  saveToFavorites: 'Enregistrer dans les favoris',
  savedToFavoritesView: 'Enregistré · Voir le profil',
  authWelcomeBack: 'Bon retour',
  authCreateTitle: 'Créer un compte FairTryp',
  authLoginTab: 'Connexion',
  authRegisterTab: 'Inscription',
  authNameLabel: 'Nom complet',
  authPasswordLabel: 'Mot de passe',
  authConfirmPasswordLabel: 'Confirmer le mot de passe',
  authLoginBtn: 'Se connecter',
  authRegisterBtn: 'Créer un compte gratuit',
  rulesHeading: 'Règles d’inscription et sécurité du mot de passe :',
  ruleMin8: 'Au moins 8 caractères',
  ruleUpper: '1 lettre majuscule (A–Z)',
  ruleLower: '1 lettre minuscule (a–z)',
  ruleNumber: '1 chiffre (0–9)',
  ruleSpecial: '1 caractère spécial (!@#$%...)',
  rulePasswordsMatch: 'Les mots de passe correspondent',
  rulePasswordsMismatch: 'Les mots de passe ne correspondent pas',
  ruleAcceptTerms: 'J’accepte les Conditions d’utilisation et la Politique de confidentialité de FairTryp',
  backToPlanner: 'Retour au planificateur',
  yourFavoritesTitle: 'Vos voyages favoris',
  supportTitle: 'Support FairTryp',
  supportSub: 'Une question ou un souci ? Votre message est envoyé directement à support@fairtryp.com.',
  supportCategory: 'Catégorie',
  supportSubject: 'Objet',
  supportMessage: 'Message',
  supportSendBtn: 'Envoyer à support@fairtryp.com',
  supportSuccessTitle: 'Message envoyé !',
  supportSuccessBody: 'Nous avons bien reçu votre message sur support@fairtryp.com et répondrons à {email}.',
  liveSearchHeader: 'Recherche en ligne en temps réel',
  sourcesConsulted: 'Sources consultées :',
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
  installDirectBtn: 'Installer l’app FairTryp maintenant',
  heroBadgeZeroFees: '0€ Frais cachés',
  heroBadgeAllModes: 'Avion · Train · Bus',
  heroBadgeRyanair: 'Escales Ryanair 1 arrêt',
  heroBadgePdf: 'Carte + Guide PDF gratuit',
  featuredRoutesTitle: 'Itinéraires populaires à essayer',
  featuredRoutesSub: 'Cliquez sur une idée pour pré-remplir la recherche.',
  featuredRoutesCta: 'Remplir l’itinéraire',
};

const de: Translations = {
  ...en,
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
  heroTitleSupport: 'Wie können wir helfen?',
  heroDescSupport: 'Sende deine Frage direkt an das FairTryp-Team unter support@fairtryp.com.',
  footerDesc: 'Live-Suche für Züge, Busse & Flüge, Unterkünfte mit Preiskarte und PDF-Reiseführer.',
  stepTrip: 'Reise',
  stepTransport: 'Transport',
  stepLodging: 'Unterkunft',
  stepGuide: 'PDF-Guide',
  whereTo: 'Wohin möchtest du reisen?',
  multicityTitle: 'Multistopp-Route',
  tripRoundtrip: 'Hin & zurück',
  tripOneway: 'Nur Hinfahrt',
  tripMulticity: 'Multistopp',
  swap: 'Tauschen',
  originLabel: 'Abfahrt von',
  destinationLabel: 'Reiseziel',
  cityLabel: 'Stadt',
  nightsLabel: 'Nächte',
  nightSingular: 'Nacht',
  nightPlural: 'Nächte',
  addCity: 'Stadt hinzufügen',
  howManyPeople: 'Wie viele Reisende?',
  travelerSingular: 'Reisender',
  travelerPlural: 'Reisende',
  adults: 'Erwachsene',
  children: 'Kinder',
  whenLabel: 'Wann?',
  exactDates: 'Genaue Daten',
  flexibleDates: 'Flexible Daten',
  departureDate: 'Abreisedatum',
  returnDate: 'Rückreise',
  calculatedReturn: 'Berechnete Rückreise',
  stayNightsOneway: 'Übernachtungen am Zielort',
  monthLabel: 'Monat',
  nightsCountLabel: 'Anzahl Nächte',
  searchTransportsBtn: 'Verbindungen suchen',
  searchLegsBtn: '{n} Strecken suchen',
  cheapest: 'Günstigste',
  modeAviao: 'Flug',
  modeAutocarro: 'Bus',
  modeComboio: 'Zug',
  modeFerry: 'Fähre',
  modeOutro: 'Andere',
  allModesAscending: 'Alle Verkehrsmittel (aufsteigend)',
  selectCheapestAll: 'Günstigste auf allen Strecken wählen',
  changeTrip: 'Reise ändern',
  searchLodgingBtn: 'Unterkunft suchen',
  lodgingIn: 'Unterkünfte in {city}',
  viewOnMap: 'Auf Karte zeigen',
  goDirectBooking: 'Direkt buchen',
  mapTitle: 'Unterkunftskarte in {city}',
  mapClickHint: 'Klicke auf einen Preis-Pin, um die Unterkunft direkt zu öffnen.',
  generateGuideBtn: 'PDF-Reiseführer erstellen',
  downloadPdfFull: 'Kompletten PDF-Guide herunterladen',
  downloadPdfShort: 'PDF herunterladen',
  extrasTitle: 'Empfohlene Extras für deine Reise',
  extrasSub: 'Passende Empfehlungen für dein Reiseziel und deine Verbindungen — ohne Zusatzgebühren.',
  extrasZeroFeesNote: 'Keine Zusatzgebühren: gleicher Preis wie auf den offiziellen Partnerseiten.',
  findTickets: 'Tickets ansehen',
  saveToFavorites: 'Reise als Favorit speichern',
  savedToFavoritesView: 'Gespeichert · Profil ansehen',
  authWelcomeBack: 'Willkommen zurück',
  authCreateTitle: 'FairTryp-Konto erstellen',
  authLoginTab: 'Anmelden',
  authRegisterTab: 'Registrieren',
  authNameLabel: 'Vollständiger Name',
  authPasswordLabel: 'Passwort',
  authConfirmPasswordLabel: 'Passwort bestätigen',
  authLoginBtn: 'Anmelden',
  authRegisterBtn: 'Kostenloses Konto erstellen',
  rulesHeading: 'Registrierungs- & Passwortregeln:',
  ruleMin8: 'Mindestens 8 Zeichen',
  ruleUpper: '1 Großbuchstabe (A–Z)',
  ruleLower: '1 Kleinbuchstabe (a–z)',
  ruleNumber: '1 Ziffer (0–9)',
  ruleSpecial: '1 Sonderzeichen (!@#$%...)',
  rulePasswordsMatch: 'Passwörter stimmen überein',
  rulePasswordsMismatch: 'Passwörter stimmen nicht überein',
  ruleAcceptTerms: 'Ich akzeptiere die Nutzungsbedingungen und Datenschutzrichtlinien von FairTryp',
  backToPlanner: 'Zurück zum Planer',
  yourFavoritesTitle: 'Deine Lieblingsreisen',
  supportTitle: 'FairTryp Support',
  supportSub: 'Fragen oder Feedback? Deine Nachricht geht direkt an support@fairtryp.com.',
  supportCategory: 'Kategorie',
  supportSubject: 'Betreff',
  supportMessage: 'Nachricht',
  supportSendBtn: 'An support@fairtryp.com senden',
  supportSuccessTitle: 'Nachricht erfolgreich gesendet!',
  supportSuccessBody: 'Wir haben deine Nachricht unter support@fairtryp.com erhalten und antworten an {email}.',
  liveSearchHeader: 'Live-Onlinesuche',
  sourcesConsulted: 'Geprüfte Quellen:',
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
  installDirectBtn: 'FairTryp App jetzt installieren',
  heroBadgeZeroFees: '0€ Zusatzgebühren',
  heroBadgeAllModes: 'Flug · Zug · Bus',
  heroBadgeRyanair: 'Ryanair 1-Stopp-Kombis',
  heroBadgePdf: 'Preiskarte + gratis PDF-Guide',
  featuredRoutesTitle: 'Beliebte Routen zum Testen',
  featuredRoutesSub: 'Klicke auf eine Idee, um die Suche sofort auszufüllen.',
  featuredRoutesCta: 'Route übernehmen',
};

export const TRANSLATIONS: Record<AppLanguage, Translations> = { pt, en, es, fr, de };

export function fmtTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}
