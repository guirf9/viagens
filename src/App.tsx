import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bus,
  Compass,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Heart,
  LifeBuoy,
  LogIn,
  LogOut,
  MapPin,
  Plane,
  Route,
  Search,
  Share2,
  ShieldCheck,
  SkipForward,
  Smartphone,
  Sparkles,
  Train,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ApiError,
  createGuide,
  deleteFavoriteTrip,
  fetchMe,
  listFavorites,
  logoutUser,
  saveFavoriteTrip,
  searchExplore,
  searchLodging,
  searchTransport,
} from './api';
import { AuthModal } from './components/AuthModal';
import { ExploreStep } from './components/ExploreStep';
import { GetYourGuideWidget } from './components/GetYourGuideWidget';
import { GuideStep } from './components/GuideStep';
import type { BeforeInstallPromptEvent } from './components/InstallAppModal';
import { LodgingStep } from './components/LodgingStep';

const InstallAppModal = lazy(() =>
  import('./components/InstallAppModal').then((m) => ({ default: m.InstallAppModal }))
);
import { ProfileView } from './components/ProfileView';
import { SearchStep, defaultQuery } from './components/SearchStep';
import { SupportView } from './components/SupportView';
import { TransportStep } from './components/TransportStep';
import { LoadingPanel, Stepper } from './components/shared';
import { useI18n } from './i18n';
import { LANGUAGE_META } from './i18n/translations';
import type {
  AppCurrency,
  AppLanguage,
  AuthUser,
  ExploreCityDeal,
  ExploreSearchResult,
  LodgingOption,
  LodgingSearchResult,
  LodgingTier,
  SavedFavoriteTrip,
  SourceLink,
  TransportOption,
  TransportSearchResult,
  TripGuide,
  TripQuery,
} from './types/trip';
import { addDays, diffDays } from './utils/dates';
import { localizeCityName, localizeDynamicText } from './utils/localizeDynamic';
import { parseSharedTripFromUrl } from './utils/shareTrip';

type Loading = null | 'explore' | 'transport' | 'lodging' | 'guide';
type ViewMode = 'planner' | 'explore' | 'profile' | 'support';

const LANGUAGES: AppLanguage[] = ['pt', 'en', 'es', 'fr', 'de'];
const CURRENCIES: AppCurrency[] = ['EUR', 'USD', 'GBP', 'CHF', 'BRL'];

interface FeaturedRouteIdea {
  id: string;
  tripType: 'roundtrip' | 'multicity';
  origin: string;
  destination: string;
  stops?: Array<{ city: string; nights: number }>;
  nights: number;
  tagKey:
    | 'featuredTagRyanair'
    | 'featuredTagPlaneBus'
    | 'featuredTagCityBreak'
    | 'featuredTagWeekend'
    | 'featuredTagTrainBus'
    | 'featuredTagMulti';
  badgeColor: 'cyan' | 'amber' | 'green';
  icon: 'plane' | 'train' | 'bus' | 'route';
  image: string;
}

const FEATURED_ROUTE_IDEAS: FeaturedRouteIdea[] = [
  {
    id: 'lis-zag',
    tripType: 'roundtrip',
    origin: 'Lisboa',
    destination: 'Zagreb',
    nights: 4,
    tagKey: 'featuredTagRyanair',
    badgeColor: 'cyan',
    icon: 'plane',
    image: '/destinations/zagreb.jpg',
  },
  {
    id: 'lis-mad',
    tripType: 'roundtrip',
    origin: 'Lisboa',
    destination: 'Madrid',
    nights: 3,
    tagKey: 'featuredTagPlaneBus',
    badgeColor: 'amber',
    icon: 'bus',
    image: '/destinations/madrid.jpg',
  },
  {
    id: 'opo-par',
    tripType: 'roundtrip',
    origin: 'Porto',
    destination: 'Paris',
    nights: 4,
    tagKey: 'featuredTagCityBreak',
    badgeColor: 'cyan',
    icon: 'plane',
    image: '/destinations/paris.jpg',
  },
  {
    id: 'lis-rom',
    tripType: 'roundtrip',
    origin: 'Lisboa',
    destination: 'Roma',
    nights: 4,
    tagKey: 'featuredTagWeekend',
    badgeColor: 'amber',
    icon: 'plane',
    image: '/destinations/roma.jpg',
  },
  {
    id: 'lis-opo',
    tripType: 'roundtrip',
    origin: 'Lisboa',
    destination: 'Porto',
    nights: 2,
    tagKey: 'featuredTagTrainBus',
    badgeColor: 'green',
    icon: 'train',
    image: '/destinations/porto.jpg',
  },
  {
    id: 'multi-es',
    tripType: 'multicity',
    origin: 'Lisboa',
    destination: 'Madrid',
    stops: [
      { city: 'Madrid', nights: 3 },
      { city: 'Barcelona', nights: 3 },
    ],
    nights: 6,
    tagKey: 'featuredTagMulti',
    badgeColor: 'green',
    icon: 'route',
    image: '/destinations/barcelona.jpg',
  },
];

export function App() {
  const { lang, setLang, currency, setCurrency, t } = useI18n();

  const [view, setView] = useState<ViewMode>('planner');
  const [step, setStep] = useState(1);
  const [initialShare] = useState(() =>
    typeof window !== 'undefined'
      ? parseSharedTripFromUrl(window.location.search, defaultQuery(lang))
      : { query: defaultQuery(lang), isShared: false, sharedLang: undefined }
  );
  const [query, setQuery] = useState<TripQuery>(initialShare.query);
  const [showSharedBanner, setShowSharedBanner] = useState<boolean>(initialShare.isShared);
  const [explore, setExplore] = useState<ExploreSearchResult | null>(null);
  const [transport, setTransport] = useState<TransportSearchResult | null>(null);
  const [selectedTransports, setSelectedTransports] = useState<Record<number, TransportOption>>({});
  const [skippedTransport, setSkippedTransport] = useState(false);
  const [lodging, setLodging] = useState<LodgingSearchResult | null>(null);
  const [lodgingKey, setLodgingKey] = useState('');
  const [lodgingTier, setLodgingTier] = useState<LodgingTier>('budget');
  const [lodgingByTier, setLodgingByTier] = useState<Partial<Record<LodgingTier, LodgingSearchResult>>>({});
  const [loadingLodgingTier, setLoadingLodgingTier] = useState(false);
  const [selectedLodgings, setSelectedLodgings] = useState<Record<string, LodgingOption>>({});
  const [skippedLodging, setSkippedLodging] = useState(false);
  const [guide, setGuide] = useState<TripGuide | null>(null);
  const [guideKey, setGuideKey] = useState('');
  const [savedGuideKeys, setSavedGuideKeys] = useState<Set<string>>(new Set());
  const [savingFavorite, setSavingFavorite] = useState(false);

  const [loading, setLoading] = useState<Loading>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorLinks, setErrorLinks] = useState<SourceLink[]>([]);
  const [showManualFlight, setShowManualFlight] = useState(false);
  const [manualProvider, setManualProvider] = useState('TAP Air Portugal');
  const [manualOutDepart, setManualOutDepart] = useState('10:00');
  const [manualOutArrive, setManualOutArrive] = useState('18:00');
  const [manualInDepart, setManualInDepart] = useState('20:00');
  const [manualInArrive, setManualInArrive] = useState('08:00');
  const [manualRoundTripPrice, setManualRoundTripPrice] = useState('900');

  /* ---- Autenticação & Favoritos ---- */
  const [user, setUser] = useState<AuthUser | null>(null);
  const [favorites, setFavorites] = useState<SavedFavoriteTrip[]>([]);
  const [loadingFavorites, setLoadingFavorites] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [authModalHint, setAuthModalHint] = useState<string | null>(null);
  const [pendingFavoriteSave, setPendingFavoriteSave] = useState(false);

  /* ---- PWA / Instalar App em Dispositivos Móveis ---- */
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isAppInstalled, setIsAppInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
    );
  });
  const [showInstallModal, setShowInstallModal] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('install') === '1';
  });
  const [dismissedMobileBanner, setDismissedMobileBanner] = useState(false);

  const maxReached = guide ? 4 : lodging ? 3 : transport ? 2 : 1;

  const dataRef = useRef({ explore, transport, lodging, guide, user });
  dataRef.current = { explore, transport, lodging, guide, user };

  const loadingText: Record<Exclude<Loading, null>, { title: string; detail: string }> = {
    explore: { title: t.loadingExploreTitle, detail: t.loadingExploreDetail },
    transport: { title: t.loadingTransportTitle, detail: t.loadingTransportDetail },
    lodging: { title: t.loadingLodgingTitle, detail: t.loadingLodgingDetail },
    guide: { title: t.loadingGuideTitle, detail: t.loadingGuideDetail },
  };

  // Aplica idioma vindo de URL partilhada (?lang=...)
  useEffect(() => {
    if (initialShare.sharedLang) {
      setLang(initialShare.sharedLang);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Captura evento nativo PWA (Android/Chrome/Edge) para botão "Instalar App"
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsAppInstalled(true);
      setDeferredInstallPrompt(null);
      setShowInstallModal(false);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const triggerDirectInstall = async (): Promise<boolean> => {
    if (!deferredInstallPrompt) return false;
    try {
      await deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsAppInstalled(true);
        setDeferredInstallPrompt(null);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const handleInstallButtonClick = () => {
    if (deferredInstallPrompt) {
      void triggerDirectInstall().then((ok) => {
        if (!ok) setShowInstallModal(true);
      });
      return;
    }
    setShowInstallModal(true);
  };

  const applyFeaturedRoute = (idea: FeaturedRouteIdea) => {
    const dep = query.departureDate || addDays(new Date().toISOString().slice(0, 10), 45);
    const locOrigin = localizeCityName(idea.origin, lang);
    const locDest = localizeCityName(idea.destination, lang);
    if (idea.tripType === 'multicity' && idea.stops) {
      setQuery((prev) => ({
        ...prev,
        tripType: 'multicity',
        origin: locOrigin,
        destination: localizeCityName(idea.stops![0].city, lang),
        stops: idea.stops!.map((s, idx) => ({
          id: `idea-${idea.id}-${idx}`,
          city: localizeCityName(s.city, lang),
          nights: s.nights,
        })),
        departureDate: dep,
        returnDate: addDays(dep, idea.nights),
      }));
    } else {
      setQuery((prev) => ({
        ...prev,
        tripType: 'roundtrip',
        exploreAll: false,
        origin: locOrigin,
        destination: locDest,
        departureDate: dep,
        returnDate: addDays(dep, idea.nights),
        flexibleNights: idea.nights,
      }));
    }
    setShowSharedBanner(false);
    setError(null);
    window.scrollTo({ top: 180, behavior: 'smooth' });
  };

  // Restaura sessão ao abrir a app
  useEffect(() => {
    void (async () => {
      const me = await fetchMe();
      if (me) {
        setUser(me);
        setLoadingFavorites(true);
        try {
          setFavorites(await listFavorites());
        } catch {
          // ignore
        } finally {
          setLoadingFavorites(false);
        }
      }
    })();
  }, []);

  // Histórico do browser (botão Anterior / Seguinte) para Passos 1..4, Perfil e Suporte
  useEffect(() => {
    if (window.location.hash === '#suporte') {
      setView('support');
      window.history.replaceState({ view: 'support', step: 1 }, '', '#suporte');
    } else {
      window.history.replaceState({ view: 'planner', step: 1 }, '', '#passo-1');
    }

    const onPopState = (e: PopStateEvent) => {
      const st = e.state as { view?: ViewMode; step?: number } | null;
      const hash = window.location.hash;

      if (st?.view === 'support' || hash === '#suporte') {
        setError(null);
        setView('support');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (st?.view === 'explore' || hash === '#explorar') {
        if (dataRef.current.explore) {
          setError(null);
          setView('explore');
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
      }

      if (st?.view === 'profile' || hash === '#perfil') {
        if (dataRef.current.user) {
          setError(null);
          setView('profile');
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
      }

      const stateStep = typeof st?.step === 'number' ? st.step : null;
      const hashMatch = hash.match(/^#passo-(\d)$/);
      const requested = stateStep ?? (hashMatch ? Number(hashMatch[1]) : 1);

      const { transport: tr, lodging: l, guide: g } = dataRef.current;
      let safeStep = 1;
      if (requested >= 4 && g) safeStep = 4;
      else if (requested >= 3 && l) safeStep = 3;
      else if (requested >= 2 && tr) safeStep = 2;

      if (safeStep !== requested || st?.view === 'profile') {
        window.history.replaceState({ view: 'planner', step: safeStep }, '', `#passo-${safeStep}`);
      }
      setError(null);
      setErrorLinks([]);
      setShowManualFlight(false);
      setView('planner');
      setStep(safeStep);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const goTo = (n: number, pushHistory = true) => {
    setError(null);
    setErrorLinks([]);
    setShowManualFlight(false);
    const prev = step;
    setView('planner');
    setStep(n);
    if (pushHistory && (window.history.state?.step !== n || window.history.state?.view !== 'planner')) {
      window.history.pushState({ view: 'planner', step: n, prev }, '', `#passo-${n}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openProfile = () => {
    if (!user) {
      setAuthModalHint(t.authDefaultSub);
      setAuthModalMode('login');
      return;
    }
    setError(null);
    setView('profile');
    if (window.history.state?.view !== 'profile') {
      window.history.pushState({ view: 'profile', step }, '', '#perfil');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSupport = () => {
    setError(null);
    setView('support');
    if (window.history.state?.view !== 'support') {
      window.history.pushState({ view: 'support', step }, '', '#suporte');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openExplore = () => {
    setError(null);
    setView('explore');
    if (window.history.state?.view !== 'explore') {
      window.history.pushState({ view: 'explore', step: 1 }, '', '#explorar');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    if (view === 'explore') {
      goTo(1);
      return;
    }
    if (view !== 'planner') {
      goTo(step);
      return;
    }
    if (step <= 1) return;
    if (step === 2 && explore) {
      openExplore();
      return;
    }
    // Se estamos no Passo 4 (Guia) e não há alojamento carregado, volta ao Passo 2 (ou Passo 1 se também saltou transporte)
    let targetBack = step - 1;
    if (step === 4 && !lodging) {
      targetBack = transport ? 2 : 1;
    } else if (step === 3 && skippedTransport && !transport) {
      targetBack = 1;
    }
    if (targetBack === 2) {
      setSkippedTransport(false);
    }
    if (targetBack === 3) {
      setSkippedLodging(false);
    }
    if (window.history.state?.step === step && window.history.state?.prev === targetBack) {
      window.history.back();
    } else {
      goTo(targetBack);
    }
  };

  const orderedSelectedTransports = (): TransportOption[] =>
    Object.values(selectedTransports).sort((a, b) => a.legIndex - b.legIndex);

  const orderedSelectedLodgings = (): LodgingOption[] => {
    if (!lodging) return Object.values(selectedLodgings);
    return lodging.cities
      .map((c) => selectedLodgings[c.city])
      .filter((l): l is LodgingOption => Boolean(l));
  };

  const buildRouteLabel = (): string => {
    if (query.tripType === 'multicity') {
      const cities = query.stops.map((s) => s.city.trim()).filter(Boolean);
      return `${query.origin.trim()} → ${cities.join(' → ')} → ${query.origin.trim()}`;
    }
    if (query.tripType === 'oneway') {
      return `${query.origin.trim()} → ${query.destination.trim()} (${t.tripOneway})`;
    }
    return `${query.origin.trim()} → ${query.destination.trim()} → ${query.origin.trim()}`;
  };

  const handleSearchTransport = async (overrideQuery?: TripQuery) => {
    const srcQuery = overrideQuery || query;
    const cleanText = (s: string) => s.replace(/[~!@#$%^&*+=<>?]/g, '').trim();
    const cleanQuery: TripQuery = {
      ...srcQuery,
      origin: cleanText(srcQuery.origin),
      destination: cleanText(srcQuery.destination),
      stops: srcQuery.stops.map((st) => ({ ...st, city: cleanText(st.city) })),
      lang,
    };
    setQuery(cleanQuery);

    if (!cleanQuery.origin) {
      setError(t.errorOriginRequired);
      return;
    }

    // Modo "Explorar todos os destinos" (mostra países e cidades mais baratos com fotos)
    if (cleanQuery.exploreAll && cleanQuery.tripType !== 'multicity') {
      if (
        cleanQuery.tripType === 'roundtrip' &&
        cleanQuery.dateMode === 'specific' &&
        cleanQuery.returnDate <= cleanQuery.departureDate
      ) {
        setError(t.errorReturnAfterDep);
        return;
      }
      setError(null);
      setErrorLinks([]);
      setShowSharedBanner(false);
      setLoading('explore');
      try {
        const exploreResult = await searchExplore(cleanQuery);
        setExplore(exploreResult);
        setTransport(null);
        setSelectedTransports({});
        setSkippedTransport(false);
        setLodging(null);
        setLodgingKey('');
        setLodgingTier('budget');
        setLodgingByTier({});
        setSelectedLodgings({});
        setSkippedLodging(false);
        setGuide(null);
        setGuideKey('');
        openExplore();
      } catch (e) {
        setError(e instanceof Error ? e.message : t.errorUnexpected);
        setErrorLinks(e instanceof ApiError ? e.links : []);
      } finally {
        setLoading(null);
      }
      return;
    }

    if (cleanQuery.tripType === 'multicity') {
      if (cleanQuery.stops.length < 2 || cleanQuery.stops.some((s) => !s.city)) {
        setError(t.errorMulticityStops);
        return;
      }
    } else {
      if (!cleanQuery.destination) {
        setError(t.errorDestinationRequired);
        return;
      }
      if (
        cleanQuery.tripType === 'roundtrip' &&
        cleanQuery.dateMode === 'specific' &&
        cleanQuery.returnDate <= cleanQuery.departureDate
      ) {
        setError(t.errorReturnAfterDep);
        return;
      }
    }

    if (!overrideQuery) {
      setExplore(null);
    }

    setError(null);
    setErrorLinks([]);
    setShowSharedBanner(false);
    setLoading('transport');
    try {
      const result = await searchTransport(cleanQuery);
      setTransport(result);
      setSelectedTransports({});
      setSkippedTransport(false);
      setLodging(null);
      setLodgingKey('');
      setLodgingTier('budget');
      setLodgingByTier({});
      setSelectedLodgings({});
      setSkippedLodging(false);
      setGuide(null);
      setGuideKey('');
      goTo(2);
    } catch (e) {
      setError(e instanceof Error ? e.message : t.errorUnexpected);
      setErrorLinks(e instanceof ApiError ? e.links : []);
    } finally {
      setLoading(null);
    }
  };

  const handleSelectExploreDestination = (city: string, _deal: ExploreCityDeal) => {
    const nextQuery: TripQuery = {
      ...query,
      destination: city,
      exploreAll: false,
      lang,
    };
    setView('planner');
    void handleSearchTransport(nextQuery);
  };

  const handleSelectLeg = (legIndex: number, opt: TransportOption) => {
    setSelectedTransports((prev) => {
      const next = { ...prev, [legIndex]: opt };
      const enforceExactNights = Boolean(
        transport &&
          query.tripType === 'roundtrip' &&
          query.dateMode === 'flexible' &&
          (!transport.flexibleWindows?.length ||
            transport.flexibleWindows.some((w) => w.nights === transport.nights))
      );
      if (
        transport &&
        enforceExactNights &&
        legIndex === 0 &&
        prev[1] &&
        prev[1].date !== addDays(opt.date, transport.nights)
      ) {
        delete next[1];
      }
      return next;
    });
  };

  const handleContinueWithManualFlight = async (e: React.FormEvent) => {
    e.preventDefault();
    const depDate =
      query.dateMode === 'specific' && query.departureDate
        ? query.departureDate
        : addDays(new Date().toISOString().slice(0, 10), 45);
    const retDate =
      query.dateMode === 'specific' && query.returnDate
        ? query.returnDate
        : addDays(depDate, Math.max(1, query.flexibleNights || 5));

    const totalNum = Math.max(0, Number(manualRoundTripPrice) || 0);
    const isOneWay = query.tripType === 'oneway';
    const outPrice = isOneWay ? totalNum : Math.round((totalNum / 2) * 100) / 100;
    const pax = Math.max(1, query.adults + query.children);
    const inArrDate = manualInArrive < manualInDepart ? addDays(retDate, 1) : retDate;
    const primaryUrl = errorLinks[0]?.url || `https://www.google.com/travel/flights?hl=${lang === 'pt' ? 'pt-PT' : lang}`;

    const manualOut: TransportOption = {
      id: 'manual-ida',
      legIndex: 0,
      direction: 'ida',
      mode: 'aviao',
      provider: manualProvider.trim() || t.manualFlightFallback,
      from: query.origin.trim(),
      to: query.destination.trim(),
      date: depDate,
      departTime: manualOutDepart,
      arriveDate: depDate,
      arriveTime: manualOutArrive,
      durationLabel: t.manualFlightFallback,
      stopsLabel: t.manualAsTicket,
      priceTotal: outPrice,
      pricePerPerson: Math.round((outPrice / pax) * 100) / 100,
      approximate: false,
      bookingUrl: primaryUrl,
    };

    const chosen: TransportOption[] = [manualOut];
    const nextSel: Record<number, TransportOption> = { 0: manualOut };

    if (!isOneWay) {
      const manualIn: TransportOption = {
        id: 'manual-volta',
        legIndex: 1,
        direction: 'volta',
        mode: 'aviao',
        provider: manualProvider.trim() || t.manualFlightFallback,
        from: query.destination.trim(),
        to: query.origin.trim(),
        date: retDate,
        departTime: manualInDepart,
        arriveDate: inArrDate,
        arriveTime: manualInArrive,
        durationLabel: t.manualFlightFallback,
        stopsLabel: t.manualAsTicket,
        priceTotal: Math.round((totalNum - outPrice) * 100) / 100,
        pricePerPerson: Math.round(((totalNum - outPrice) / pax) * 100) / 100,
        approximate: false,
        bookingUrl: primaryUrl,
      };
      chosen.push(manualIn);
      nextSel[1] = manualIn;
    }

    setSelectedTransports(nextSel);
    setSkippedTransport(false);
    setError(null);
    setErrorLinks([]);
    setShowManualFlight(false);
    setLoading('lodging');
    try {
      const result = await searchLodging({ query: { ...query, lang }, selectedTransports: chosen, tier: 'budget' });
      const nextKey = `${chosen.map((c) => c.id).join('|')}||${lang}`;
      setLodging(result);
      setLodgingKey(nextKey);
      setLodgingTier('budget');
      setLodgingByTier({ budget: result });
      setSelectedLodgings({});
      setSkippedLodging(false);
      setGuide(null);
      setGuideKey('');
      goTo(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorUnexpected);
    } finally {
      setLoading(null);
    }
  };

  const resolveActiveDateOverride = (): { departureDate: string; returnDate?: string } | undefined => {
    if (query.dateMode === 'flexible' && transport?.flexibleWindows?.[0]) {
      const win = transport.flexibleWindows[0];
      return { departureDate: win.departureDate, returnDate: win.returnDate };
    }
    return undefined;
  };

  const isZeroNightSkipLodging = (chosenTransports: TransportOption[]): boolean => {
    if (query.tripType === 'multicity') return false;
    if (query.tripType === 'oneway') {
      return (query.stayNights ?? 3) === 0;
    }
    if (query.dateMode === 'flexible' && query.flexibleNights === 0) {
      return true;
    }
    if (query.dateMode === 'specific' && query.departureDate && query.returnDate && diffDays(query.departureDate, query.returnDate) === 0) {
      return true;
    }
    if (transport && transport.nights === 0) {
      return true;
    }
    if (chosenTransports.length >= 2) {
      return diffDays(chosenTransports[0].arriveDate, chosenTransports[1].date) === 0;
    }
    return false;
  };

  const handleSearchLodging = async (opts?: { skipTransport?: boolean; overrideQuery?: TripQuery }) => {
    const isSkippingTransport = Boolean(opts?.skipTransport);
    const cleanText = (s: string) => s.replace(/[~!@#$%^&*+=<>?]/g, '').trim();
    const activeQuery: TripQuery = opts?.overrideQuery
      ? {
          ...opts.overrideQuery,
          origin: cleanText(opts.overrideQuery.origin),
          destination: cleanText(opts.overrideQuery.destination),
          stops: opts.overrideQuery.stops.map((st) => ({ ...st, city: cleanText(st.city) })),
          lang,
        }
      : { ...query, lang };

    if (opts?.overrideQuery) {
      setQuery(activeQuery);
      if (!activeQuery.origin) {
        setError(t.errorOriginRequired);
        return;
      }
      if (activeQuery.tripType === 'multicity') {
        if (activeQuery.stops.length < 2 || activeQuery.stops.some((s) => !s.city)) {
          setError(t.errorMulticityStops);
          return;
        }
      } else {
        if (!activeQuery.destination) {
          setError(t.errorDestinationRequired);
          return;
        }
        if (
          activeQuery.tripType === 'roundtrip' &&
          activeQuery.dateMode === 'specific' &&
          activeQuery.returnDate < activeQuery.departureDate
        ) {
          setError(t.errorReturnAfterDep);
          return;
        }
      }
      setTransport(null);
      setExplore(null);
    }

    const chosen = isSkippingTransport ? [] : orderedSelectedTransports();
    const minLegs = activeQuery.tripType === 'oneway' ? 1 : 2;
    if (!isSkippingTransport && chosen.length < minLegs) return;

    setSkippedTransport(isSkippingTransport);
    if (isSkippingTransport) {
      setSelectedTransports({});
    }

    // Com 0 noites (bate-volta ou apenas ida sem hotel), salta o passo de alojamento diretamente para o guia PDF!
    const zeroNights =
      activeQuery.tripType !== 'multicity' &&
      (activeQuery.tripType === 'oneway'
        ? (activeQuery.stayNights ?? 3) === 0
        : (activeQuery.dateMode === 'flexible' && activeQuery.flexibleNights === 0) ||
          (activeQuery.dateMode === 'specific' &&
            Boolean(activeQuery.departureDate && activeQuery.returnDate) &&
            diffDays(activeQuery.departureDate, activeQuery.returnDate) === 0) ||
          (!opts?.overrideQuery && isZeroNightSkipLodging(chosen)));

    if (zeroNights) {
      await handleCreateGuide(lang, true, isSkippingTransport, activeQuery);
      return;
    }

    const dateOverride =
      isSkippingTransport && !opts?.overrideQuery ? resolveActiveDateOverride() : undefined;
    const baseKey = isSkippingTransport
      ? `notransp||${activeQuery.tripType}|${activeQuery.destination}|${activeQuery.stops.map((s) => `${s.city}:${s.nights}`).join(',')}|${dateOverride?.departureDate || activeQuery.departureDate}|${dateOverride?.returnDate || activeQuery.returnDate}|${activeQuery.flexibleMonth}|${activeQuery.flexibleNights}||${lang}`
      : `${chosen.map((c) => c.id).join('|')}||${lang}`;

    if (lodging && lodgingKey === baseKey) {
      setSkippedLodging(false);
      goTo(3);
      return;
    }
    setError(null);
    setErrorLinks([]);
    setShowManualFlight(false);
    setLoading('lodging');
    try {
      const result = await searchLodging({
        query: activeQuery,
        selectedTransports: chosen,
        tier: 'budget',
        dateOverride,
      });
      setLodging(result);
      setLodgingKey(baseKey);
      setLodgingTier('budget');
      setLodgingByTier({ budget: result });
      setSelectedLodgings({});
      setSkippedLodging(false);
      setGuide(null);
      setGuideKey('');
      goTo(3);
    } catch (e) {
      setError(e instanceof Error ? e.message : t.errorUnexpected);
    } finally {
      setLoading(null);
    }
  };

  const handleChangeLodgingTier = async (nextTier: LodgingTier) => {
    if (nextTier === lodgingTier || loadingLodgingTier) return;
    const cached = lodgingByTier[nextTier];
    if (cached) {
      setLodgingTier(nextTier);
      setLodging(cached);
      setSelectedLodgings({});
      setGuide(null);
      setGuideKey('');
      return;
    }

    const chosen = skippedTransport ? [] : orderedSelectedTransports();
    const dateOverride = skippedTransport ? resolveActiveDateOverride() : undefined;
    setLodgingTier(nextTier);
    setLoadingLodgingTier(true);
    setError(null);
    try {
      const result = await searchLodging({
        query: { ...query, lang },
        selectedTransports: chosen,
        tier: nextTier,
        dateOverride,
      });
      setLodging(result);
      setLodgingByTier((prev) => ({ ...prev, [nextTier]: result }));
      setSelectedLodgings({});
      setGuide(null);
      setGuideKey('');
    } catch (e) {
      setError(e instanceof Error ? e.message : t.errorUnexpected);
    } finally {
      setLoadingLodgingTier(false);
    }
  };

  const handleCreateGuide = async (
    overrideLang?: AppLanguage,
    skipLodgingFlag = false,
    skipTransportFlag?: boolean,
    overrideQuery?: TripQuery
  ) => {
    const activeQuery = overrideQuery || query;
    const isSkippingTransport = skipTransportFlag ?? skippedTransport;
    const chosenTransports = isSkippingTransport ? [] : orderedSelectedTransports();
    const withoutLodging =
      skipLodgingFlag || skippedLodging || (!lodging && isZeroNightSkipLodging(chosenTransports));
    const chosenLodgings = withoutLodging ? [] : orderedSelectedLodgings();
    const minLegs = activeQuery.tripType === 'oneway' ? 1 : 2;
    if (!isSkippingTransport && chosenTransports.length < minLegs) return;
    if (!withoutLodging && chosenLodgings.length === 0) return;

    const targetLang = overrideLang || lang;
    const dateOverride = isSkippingTransport && !overrideQuery ? resolveActiveDateOverride() : undefined;
    const tKey = isSkippingTransport
      ? `notransp|${activeQuery.destination}|${dateOverride?.departureDate || activeQuery.departureDate}|${dateOverride?.returnDate || activeQuery.returnDate}|${activeQuery.flexibleMonth}|${activeQuery.flexibleNights}`
      : chosenTransports.map((c) => c.id).join('|');
    const baseKey = withoutLodging
      ? `nolodg||${tKey}`
      : `${lodgingKey || tKey}||${lodgingTier}||${chosenLodgings.map((l) => l.id).join('|')}`;
    const key = `${baseKey}||${targetLang}`;
    if (guide && guideKey === key) {
      setSkippedLodging(withoutLodging);
      setSkippedTransport(isSkippingTransport);
      goTo(4);
      return;
    }
    setError(null);
    setLoading('guide');
    try {
      setSkippedLodging(withoutLodging);
      setSkippedTransport(isSkippingTransport);
      if (withoutLodging) {
        setSelectedLodgings({});
      }
      const result = await createGuide({
        query: { ...activeQuery, lang: targetLang },
        selectedTransports: chosenTransports,
        selectedLodgings: chosenLodgings,
        dateOverride,
      });
      setGuide(result);
      setGuideKey(key);
      goTo(4);
    } catch (e) {
      setError(e instanceof Error ? e.message : t.errorUnexpected);
    } finally {
      setLoading(null);
    }
  };

  // Se o utilizador mudar o idioma enquanto consulta o Guia (Passo 4), regenera o guia no novo idioma
  useEffect(() => {
    if (step === 4 && guide && guideKey && !guideKey.startsWith('fav-') && !guideKey.endsWith(`||${lang}`)) {
      void handleCreateGuide(lang);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, step]);

  const performSaveFavorite = async () => {
    if (!guide) return;
    const chosenTransports = orderedSelectedTransports();
    const chosenLodgings = orderedSelectedLodgings();
    const routeLabel = buildRouteLabel();
    const totalPrice =
      Math.round(((guide.costs.transport ?? 0) + (guide.costs.lodging ?? 0)) * 100) / 100;

    setSavingFavorite(true);
    setError(null);
    try {
      const saved = await saveFavoriteTrip({
        title: guide.title,
        routeLabel,
        datesLabel: guide.subtitle,
        totalPrice,
        query,
        selectedTransports: chosenTransports,
        selectedLodgings: chosenLodgings,
        guide,
      });
      setFavorites((prev) => [saved, ...prev]);
      setSavedGuideKeys((prev) => new Set(prev).add(guideKey));
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorSaveFav);
    } finally {
      setSavingFavorite(false);
    }
  };

  const handleSaveFavoriteClick = () => {
    if (!user) {
      setPendingFavoriteSave(true);
      setAuthModalHint(t.authDefaultSub);
      setAuthModalMode('register');
      return;
    }
    void performSaveFavorite();
  };

  const handleAuthenticated = async (loggedUser: AuthUser) => {
    setUser(loggedUser);
    setAuthModalMode(null);
    setAuthModalHint(null);
    setLoadingFavorites(true);
    try {
      const favs = await listFavorites();
      setFavorites(favs);
    } catch {
      // ignore
    } finally {
      setLoadingFavorites(false);
    }
    if (pendingFavoriteSave) {
      setPendingFavoriteSave(false);
      await performSaveFavorite();
    }
  };

  const handleLogout = () => {
    logoutUser();
    setUser(null);
    setFavorites([]);
    setSavedGuideKeys(new Set());
    if (view === 'profile') goTo(1);
  };

  const handleDeleteFavorite = async (id: string) => {
    try {
      await deleteFavoriteTrip(id);
      setFavorites((prev) => prev.filter((f) => f.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorRemoveFav);
    }
  };

  const handleOpenSavedTrip = (fav: SavedFavoriteTrip) => {
    setQuery(fav.query);
    const tMap: Record<number, TransportOption> = {};
    fav.selectedTransports.forEach((tr, idx) => {
      tMap[typeof tr.legIndex === 'number' ? tr.legIndex : idx] = tr;
    });
    const lMap: Record<string, LodgingOption> = {};
    fav.selectedLodgings.forEach((l) => {
      lMap[l.city] = l;
    });
    setSelectedTransports(tMap);
    setSkippedTransport(fav.selectedTransports.length === 0);
    setSelectedLodgings(lMap);
    setSkippedLodging(fav.selectedLodgings.length === 0);
    setGuide(fav.guide);
    const key = `fav-${fav.id}`;
    setGuideKey(key);
    setSavedGuideKeys((prev) => new Set(prev).add(key));
    goTo(4);
  };

  const restart = () => {
    setQuery(defaultQuery(lang));
    setExplore(null);
    setTransport(null);
    setSelectedTransports({});
    setSkippedTransport(false);
    setLodging(null);
    setLodgingKey('');
    setLodgingTier('budget');
    setLodgingByTier({});
    setSelectedLodgings({});
    setSkippedLodging(false);
    setGuide(null);
    setGuideKey('');
    goTo(1);
  };

  const transportTotal = orderedSelectedTransports().reduce((s, o) => s + o.priceTotal, 0);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <a
            href="#passo-1"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              goTo(1);
            }}
          >
            <img src="/logo-mark.png" alt="FairTryp" className="brand-logo-img" />
            <div>
              <div className="brand-name">
                <span className="brand-fair">Fair</span>
                <span className="brand-tryp">Tryp</span>
              </div>
              <div className="brand-tag">{t.tagline}</div>
            </div>
          </a>

          <div className="topbar-actions">
            {/* Seletor de Idioma e Moeda */}
            <div className="locale-controls" aria-label="Language and currency">
              <label className="locale-select-wrap" title="Language / Idioma">
                <Globe size={14} className="locale-globe" />
                <select
                  aria-label="Language"
                  value={lang}
                  onChange={(e) => setLang(e.target.value as AppLanguage)}
                >
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {LANGUAGE_META[l].native}
                    </option>
                  ))}
                </select>
              </label>
              <select
                className="currency-select"
                aria-label="Currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as AppCurrency)}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="topbar-nav-buttons">
              {/* Botão Instalar App (Android & iOS) */}
              {!isAppInstalled && (
                <button
                  type="button"
                  className="btn topbar-install-btn topbar-btn"
                  title={t.installAppFooterBtn}
                  onClick={handleInstallButtonClick}
                >
                  <Smartphone size={14} />{' '}
                  <span className="install-label-full">{t.installAppBtn}</span>
                  <span className="install-label-short">App</span>
                </button>
              )}

              {/* Aba de Suporte */}
              <button
                type="button"
                className={`btn ${view === 'support' ? 'btn-primary' : 'btn-secondary'} topbar-btn`}
                onClick={openSupport}
              >
                <LifeBuoy size={15} /> <span>{t.navSupport}</span>
              </button>

              {user ? (
                <>
                  <button
                    type="button"
                    className={`btn ${view === 'profile' ? 'btn-primary' : 'btn-secondary'} topbar-btn`}
                    onClick={openProfile}
                  >
                    <User size={15} />
                    <span>{user.name.split(' ')[0]}</span>
                    <span className="fav-count-badge">
                      <Heart size={11} /> {favorites.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary topbar-btn"
                    title={t.navLogout}
                    onClick={handleLogout}
                  >
                    <LogOut size={15} /> <span className="hide-sm">{t.navLogout}</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary topbar-btn"
                    onClick={() => {
                      setAuthModalHint(null);
                      setAuthModalMode('login');
                    }}
                  >
                    <LogIn size={15} /> <span>{t.navLogin}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary topbar-btn"
                    onClick={() => {
                      setAuthModalHint(null);
                      setAuthModalMode('register');
                    }}
                  >
                    <UserPlus size={15} /> <span>{t.navRegister}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <section className="hero">
        <div className={`hero-inner ${view === 'planner' ? 'hero-grid' : ''}`}>
          <div className="hero-copy">
            <div className="hero-pill">
              <img src="/logo-mark.png" alt="" className="hero-pill-logo" aria-hidden="true" />
              {t.heroPill}
            </div>
            <h1>
              {view === 'profile'
                ? t.heroTitleProfile
                : view === 'support'
                  ? t.heroTitleSupport
                  : t.heroTitlePlanner}
            </h1>
            <p>
              {view === 'profile'
                ? t.heroDescProfile
                : view === 'support'
                  ? t.heroDescSupport
                  : t.heroDescPlanner}
            </p>
            {view === 'planner' && (
              <div className="hero-highlights" aria-label="FairTryp highlights">
                <span className="hero-chip"><ShieldCheck size={14} /> {t.heroBadgeZeroFees}</span>
                <span className="hero-chip"><Plane size={14} /> {t.heroBadgeAllModes}</span>
                <span className="hero-chip"><Sparkles size={14} /> {t.heroBadgeRyanair}</span>
                <span className="hero-chip"><FileText size={14} /> {t.heroBadgePdf}</span>
              </div>
            )}
          </div>

          {view === 'planner' && (
            <aside className="hero-visual-panel" aria-label="FairTryp overview">
              <div className="hero-panel-badge">
                <Sparkles size={13} /> {t.heroPanelBadge}
              </div>
              <div className="hero-panel-title">{t.heroPanelTitle}</div>
              <div className="hero-stats-grid">
                <div className="hero-stat-tile is-green">
                  <strong>{t.heroStatFeesVal}</strong>
                  <span>{t.heroStatFeesLabel}</span>
                </div>
                <div className="hero-stat-tile is-cyan">
                  <strong>{t.heroStatExploreVal}</strong>
                  <span>{t.heroStatExploreLabel}</span>
                </div>
                <div className="hero-stat-tile is-amber">
                  <strong>{t.heroStatModesVal}</strong>
                  <span>{t.heroStatModesLabel}</span>
                </div>
                <div className="hero-stat-tile">
                  <strong>{t.heroStatPdfVal}</strong>
                  <span>{t.heroStatPdfLabel}</span>
                </div>
              </div>
              <button
                type="button"
                className="hero-panel-cta"
                onClick={() => {
                  const exploreQuery: TripQuery = {
                    ...query,
                    tripType: query.tripType === 'multicity' ? 'roundtrip' : query.tripType,
                    exploreAll: true,
                    destination: '',
                    dateMode: 'flexible',
                    lang,
                  };
                  void handleSearchTransport(exploreQuery);
                }}
              >
                <Globe size={15} /> {t.heroPanelCta} <ArrowRight size={15} />
              </button>
            </aside>
          )}
        </div>
      </section>

      <main className="main-container">
        {view === 'support' ? (
          <SupportView user={user} onBackToPlanner={() => goTo(step)} />
        ) : view === 'profile' && user ? (
          <ProfileView
            user={user}
            favorites={favorites}
            loadingFavorites={loadingFavorites}
            onOpenTrip={handleOpenSavedTrip}
            onDeleteFavorite={(id) => void handleDeleteFavorite(id)}
            onBackToPlanner={() => goTo(step)}
            onLogout={handleLogout}
          />
        ) : view === 'explore' && explore && !loading ? (
          <ExploreStep
            query={query}
            result={explore}
            onSelectDestination={handleSelectExploreDestination}
            onBack={() => goTo(1)}
          />
        ) : (
          <>
            <Stepper
              current={step}
              maxReached={maxReached}
              skippedSteps={[
                ...(skippedTransport && step >= 3 ? [2] : []),
                ...((skippedLodging || isZeroNightSkipLodging(orderedSelectedTransports()) || (step === 4 && !lodging)) ? [3] : []),
              ]}
              onGo={(n) => {
                if (n === 2) setSkippedTransport(false);
                if (n === 3) setSkippedLodging(false);
                goTo(n);
              }}
            />

            {error && (
              <div className="error-box" role="alert">
                <div>{localizeDynamicText(error, lang)}</div>
                {errorLinks.length > 0 && (
                  <>
                    <div className="chip-row" style={{ marginTop: '12px' }}>
                      {errorLinks.map((link) => (
                        <a
                          key={link.url}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-secondary"
                          style={{ padding: '7px 12px', fontSize: '0.82rem', textDecoration: 'none' }}
                        >
                          {localizeDynamicText(link.title, lang)} <ExternalLink size={13} />
                        </a>
                      ))}
                      {step === 1 && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: '7px 12px', fontSize: '0.82rem' }}
                          onClick={() => void handleSearchLodging({ skipTransport: true })}
                        >
                          <SkipForward size={14} /> {t.continueWithoutTransport}
                        </button>
                      )}
                      {step === 1 && query.tripType !== 'multicity' && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '7px 12px', fontSize: '0.82rem' }}
                          onClick={() => setShowManualFlight((v) => !v)}
                        >
                          {showManualFlight ? '×' : t.searchLodgingBtn}
                        </button>
                      )}
                    </div>

                    {showManualFlight && step === 1 && query.tripType !== 'multicity' && (
                      <form
                        onSubmit={(e) => void handleContinueWithManualFlight(e)}
                        style={{
                          marginTop: '14px',
                          padding: '14px',
                          borderRadius: '12px',
                          background: '#fff',
                          border: '1px solid #e3dcd0',
                          color: '#112233',
                        }}
                      >
                        <div className="field-row" style={{ marginBottom: '10px' }}>
                          <div className="field">
                            <label>{t.manualOperator}</label>
                            <input
                              className="input"
                              value={manualProvider}
                              onChange={(e) => setManualProvider(e.target.value)}
                              required
                            />
                          </div>
                          <div className="field">
                            <label>{t.manualTotalPrice}</label>
                            <input
                              className="input"
                              type="number"
                              min={0}
                              value={manualRoundTripPrice}
                              onChange={(e) => setManualRoundTripPrice(e.target.value)}
                              required
                            />
                          </div>
                        </div>
                        <div className="field-row" style={{ marginBottom: '12px' }}>
                          <div className="field">
                            <label>{t.manualOutbound}</label>
                            <div style={{ display: 'flex', gap: '8px' }}>
                              <input
                                className="input"
                                type="time"
                                value={manualOutDepart}
                                onChange={(e) => setManualOutDepart(e.target.value)}
                                required
                              />
                              <input
                                className="input"
                                type="time"
                                value={manualOutArrive}
                                onChange={(e) => setManualOutArrive(e.target.value)}
                                required
                              />
                            </div>
                          </div>
                          {query.tripType === 'roundtrip' && (
                            <div className="field">
                              <label>{t.manualReturn}</label>
                              <div style={{ display: 'flex', gap: '8px' }}>
                                <input
                                  className="input"
                                  type="time"
                                  value={manualInDepart}
                                  onChange={(e) => setManualInDepart(e.target.value)}
                                  required
                                />
                                <input
                                  className="input"
                                  type="time"
                                  value={manualInArrive}
                                  onChange={(e) => setManualInArrive(e.target.value)}
                                  required
                                />
                              </div>
                            </div>
                          )}
                        </div>
                        <button type="submit" className="btn btn-primary" style={{ padding: '9px 16px', fontSize: '0.86rem' }}>
                          {t.searchLodgingBtn}
                        </button>
                      </form>
                    )}
                  </>
                )}
              </div>
            )}

            {loading ? (
              <LoadingPanel {...loadingText[loading]} />
            ) : (
              <>
                {step === 1 && (
                  <>
                    {showSharedBanner && (
                      <div className="shared-trip-banner" role="status">
                        <div className="shared-trip-banner-main">
                          <Share2 size={17} color="#0cafd5" />
                          <div>
                            <strong>{t.shareTripBannerTitle}:</strong> {buildRouteLabel()}
                          </div>
                        </div>
                        <div className="shared-trip-banner-actions">
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{ padding: '7px 14px', fontSize: '0.84rem' }}
                            onClick={() => void handleSearchTransport()}
                          >
                            <Search size={14} /> {t.shareTripBannerCta}
                          </button>
                          <button
                            type="button"
                            className="btn-icon-close"
                            aria-label={t.closeLabel}
                            onClick={() => setShowSharedBanner(false)}
                          >
                            <X size={16} />
                          </button>
                        </div>
                      </div>
                    )}
                    <SearchStep
                      value={query}
                      onChange={setQuery}
                      onSubmit={(submitted) => void handleSearchTransport(submitted)}
                      onSkipTransport={(submitted) =>
                        void handleSearchLodging({ skipTransport: true, overrideQuery: submitted })
                      }
                      loading={false}
                    />

                    {!isAppInstalled && !dismissedMobileBanner && (
                      <div className="mobile-install-banner">
                        <div className="mobile-install-row">
                          <img src="/icon-192.png" alt="FairTryp" className="mobile-install-icon" />
                          <div className="mobile-install-text">
                            <strong>{t.installMobileBannerTitle}</strong>
                            <span>{t.installMobileBannerSub}</span>
                          </div>
                          <button
                            type="button"
                            className="btn-icon-close"
                            aria-label={t.closeLabel}
                            onClick={() => setDismissedMobileBanner(true)}
                          >
                            <X size={16} />
                          </button>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary mobile-install-cta"
                          onClick={handleInstallButtonClick}
                        >
                          <Download size={14} /> {t.installAppBtn}
                        </button>
                      </div>
                    )}

                    <section className="featured-routes-section" aria-label={t.featuredRoutesTitle}>
                      <div className="featured-routes-head">
                        <div>
                          <h3>{t.featuredRoutesTitle}</h3>
                          <p>{t.featuredRoutesSub}</p>
                        </div>
                      </div>
                      <div className="featured-routes-grid">
                        {FEATURED_ROUTE_IDEAS.map((idea) => (
                          <button
                            key={idea.id}
                            type="button"
                            className="route-idea-card has-photo"
                            onClick={() => applyFeaturedRoute(idea)}
                          >
                            <div className="route-idea-media">
                              <img
                                src={idea.image}
                                alt={idea.destination}
                                className="route-idea-photo"
                                loading="lazy"
                              />
                              <div className="route-idea-scrim" aria-hidden="true" />
                              <div className="route-idea-top">
                                <span className={`route-idea-badge badge-${idea.badgeColor}`}>
                                  {idea.icon === 'plane' && <Plane size={12} />}
                                  {idea.icon === 'train' && <Train size={12} />}
                                  {idea.icon === 'bus' && <Bus size={12} />}
                                  {idea.icon === 'route' && <Route size={12} />}
                                  {t[idea.tagKey]}
                                </span>
                                <span className="route-idea-nights">
                                  {idea.nights} {idea.nights === 1 ? t.nightSingular : t.nightPlural}
                                </span>
                              </div>
                              <div className="route-idea-overlay-bottom">
                                <div className="route-idea-title">
                                  {idea.tripType === 'multicity' && idea.stops
                                    ? `${localizeCityName(idea.origin, lang)} → ${idea.stops.map((s) => localizeCityName(s.city, lang)).join(' → ')}`
                                    : `${localizeCityName(idea.origin, lang)} ↔ ${localizeCityName(idea.destination, lang)}`}
                                </div>
                                <span className="route-idea-cta">
                                  {t.featuredRoutesCta} <ArrowRight size={13} />
                                </span>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>

                    <section className="how-it-works-section" aria-label={t.howItWorksTitle}>
                      <div className="featured-routes-head">
                        <div>
                          <h3>{t.howItWorksTitle}</h3>
                          <p>{t.howItWorksSub}</p>
                        </div>
                      </div>
                      <div className="how-it-works-grid">
                        <div className="how-card">
                          <div className="how-icon how-icon-cyan"><Compass size={20} /></div>
                          <h4>{t.howStep1Title}</h4>
                          <p>{t.howStep1Desc}</p>
                        </div>
                        <div className="how-card">
                          <div className="how-icon how-icon-amber"><Plane size={20} /></div>
                          <h4>{t.howStep2Title}</h4>
                          <p>{t.howStep2Desc}</p>
                        </div>
                        <div className="how-card">
                          <div className="how-icon how-icon-green"><MapPin size={20} /></div>
                          <h4>{t.howStep3Title}</h4>
                          <p>{t.howStep3Desc}</p>
                        </div>
                        <div className="how-card">
                          <div className="how-icon how-icon-navy"><FileText size={20} /></div>
                          <h4>{t.howStep4Title}</h4>
                          <p>{t.howStep4Desc}</p>
                        </div>
                      </div>
                    </section>

                    <section className="card gyg-widget-card" aria-label={t.gygExploreTitle}>
                      <div className="gyg-widget-head">
                        <h3>{t.gygExploreTitle}</h3>
                        <p>{t.gygExploreSub}</p>
                      </div>
                      <GetYourGuideWidget variant="city" locationId="200" />
                    </section>
                  </>
                )}
                {step === 2 && transport && (
                  <TransportStep
                    query={query}
                    result={transport}
                    selectedByLeg={selectedTransports}
                    skipLodging={isZeroNightSkipLodging(orderedSelectedTransports())}
                    onSelectLeg={handleSelectLeg}
                    onSelectAll={setSelectedTransports}
                    onBack={goBack}
                    onContinue={() => void handleSearchLodging()}
                    onSkipTransport={() => void handleSearchLodging({ skipTransport: true })}
                  />
                )}
                {step === 3 && lodging && (
                  <LodgingStep
                    query={query}
                    result={lodging}
                    tier={lodgingTier}
                    loadingTier={loadingLodgingTier}
                    transportTotal={transportTotal}
                    skippedTransport={skippedTransport}
                    hasTransportStep={Boolean(transport)}
                    selectedByCity={selectedLodgings}
                    onSelectCityLodging={(city, opt) => {
                      setSkippedLodging(false);
                      setSelectedLodgings((prev) => ({ ...prev, [city]: opt }));
                    }}
                    onChangeTier={(nextTier) => void handleChangeLodgingTier(nextTier)}
                    onBack={goBack}
                    onContinue={() => void handleCreateGuide(lang, false)}
                    onSkipLodging={() => void handleCreateGuide(lang, true)}
                  />
                )}
                {step === 4 && guide && (
                  <GuideStep
                    query={query}
                    guide={guide}
                    user={user}
                    routeLabel={buildRouteLabel()}
                    isSavedFavorite={savedGuideKeys.has(guideKey)}
                    savingFavorite={savingFavorite}
                    isLoggedIn={Boolean(user)}
                    skippedLodging={skippedLodging || !lodging}
                    skippedTransport={skippedTransport}
                    hasLodgingStep={Boolean(lodging)}
                    hasTransportStep={Boolean(transport)}
                    onSaveFavorite={handleSaveFavoriteClick}
                    onOpenProfile={openProfile}
                    onBack={goBack}
                    onRestart={restart}
                  />
                )}
              </>
            )}
          </>
        )}
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="footer-brand">
            <img src="/logo-full.png" alt="FairTryp — Flights & Stays · Zero Fees" className="footer-logo" />
          </div>
          <div className="footer-meta">
            <strong>FairTryp</strong> · {t.footerDesc}
            <div className="footer-domain">
              fairtryp.com ·{' '}
              <button type="button" className="link-btn" onClick={openSupport} style={{ color: '#5ee2ff' }}>
                support@fairtryp.com
              </button>
              {!isAppInstalled && (
                <>
                  {' '}·{' '}
                  <button
                    type="button"
                    className="link-btn"
                    onClick={handleInstallButtonClick}
                    style={{ color: '#ffb85c' }}
                  >
                    <Smartphone size={13} /> {t.installAppFooterBtn}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </footer>

      {showInstallModal && (
        <Suspense fallback={null}>
          <InstallAppModal
            canDirectInstall={Boolean(deferredInstallPrompt)}
            isInstalled={isAppInstalled}
            onDirectInstall={triggerDirectInstall}
            onClose={() => setShowInstallModal(false)}
          />
        </Suspense>
      )}

      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          contextMessage={authModalHint}
          onClose={() => {
            setAuthModalMode(null);
            setAuthModalHint(null);
            setPendingFavoriteSave(false);
          }}
          onAuthenticated={(u) => void handleAuthenticated(u)}
        />
      )}
    </div>
  );
}

export default App;
