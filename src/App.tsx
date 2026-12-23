import React, { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Globe,
  Heart,
  LifeBuoy,
  LogIn,
  LogOut,
  Search,
  Share2,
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
  searchLodging,
  searchTransport,
} from './api';
import { AuthModal } from './components/AuthModal';
import { GetYourGuideWidget } from './components/GetYourGuideWidget';
import { GuideStep } from './components/GuideStep';
import { LodgingStep } from './components/LodgingStep';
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
  LodgingOption,
  LodgingSearchResult,
  SavedFavoriteTrip,
  SourceLink,
  TransportOption,
  TransportSearchResult,
  TripGuide,
  TripQuery,
} from './types/trip';
import { addDays } from './utils/dates';
import { parseSharedTripFromUrl } from './utils/shareTrip';

type Loading = null | 'transport' | 'lodging' | 'guide';
type ViewMode = 'planner' | 'profile' | 'support';

const LANGUAGES: AppLanguage[] = ['pt', 'en', 'es', 'fr', 'de'];
const CURRENCIES: AppCurrency[] = ['EUR', 'USD', 'GBP', 'CHF', 'BRL'];

export function App() {
  const { lang, setLang, currency, setCurrency, t } = useI18n();

  const [view, setView] = useState<ViewMode>('planner');
  const [step, setStep] = useState(1);
  const [initialShare] = useState(() =>
    typeof window !== 'undefined'
      ? parseSharedTripFromUrl(window.location.search, defaultQuery())
      : { query: defaultQuery(), isShared: false, sharedLang: undefined }
  );
  const [query, setQuery] = useState<TripQuery>(initialShare.query);
  const [showSharedBanner, setShowSharedBanner] = useState<boolean>(initialShare.isShared);
  const [transport, setTransport] = useState<TransportSearchResult | null>(null);
  const [selectedTransports, setSelectedTransports] = useState<Record<number, TransportOption>>({});
  const [lodging, setLodging] = useState<LodgingSearchResult | null>(null);
  const [lodgingKey, setLodgingKey] = useState('');
  const [selectedLodgings, setSelectedLodgings] = useState<Record<string, LodgingOption>>({});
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

  const maxReached = guide ? 4 : lodging ? 3 : transport ? 2 : 1;

  const dataRef = useRef({ transport, lodging, guide, user });
  dataRef.current = { transport, lodging, guide, user };

  const loadingText: Record<Exclude<Loading, null>, { title: string; detail: string }> = {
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

  const goBack = () => {
    if (view !== 'planner') {
      goTo(step);
      return;
    }
    if (step <= 1) return;
    if (window.history.state?.step === step && window.history.state?.prev === step - 1) {
      window.history.back();
    } else {
      goTo(step - 1);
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

  const handleSearchTransport = async () => {
    const cleanText = (s: string) => s.replace(/[~!@#$%^&*+=<>?]/g, '').trim();
    const cleanQuery: TripQuery = {
      ...query,
      origin: cleanText(query.origin),
      destination: cleanText(query.destination),
      stops: query.stops.map((st) => ({ ...st, city: cleanText(st.city) })),
      lang,
    };
    setQuery(cleanQuery);

    if (!cleanQuery.origin) {
      setError(t.errorOriginRequired);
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

    setError(null);
    setErrorLinks([]);
    setShowSharedBanner(false);
    setLoading('transport');
    try {
      const result = await searchTransport(cleanQuery);
      setTransport(result);
      setSelectedTransports({});
      setLodging(null);
      setLodgingKey('');
      setSelectedLodgings({});
      setGuide(null);
      setGuideKey('');
      goTo(2);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro inesperado.');
      setErrorLinks(e instanceof ApiError ? e.links : []);
    } finally {
      setLoading(null);
    }
  };

  const handleSelectLeg = (legIndex: number, opt: TransportOption) => {
    setSelectedTransports((prev) => {
      const next = { ...prev, [legIndex]: opt };
      if (
        transport &&
        query.tripType === 'roundtrip' &&
        query.dateMode === 'flexible' &&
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
    const primaryUrl = errorLinks[0]?.url || 'https://www.google.com/travel/flights?hl=pt-PT';

    const manualOut: TransportOption = {
      id: 'manual-ida',
      legIndex: 0,
      direction: 'ida',
      mode: 'aviao',
      provider: manualProvider.trim() || 'Voo escolhido',
      from: query.origin.trim(),
      to: query.destination.trim(),
      date: depDate,
      departTime: manualOutDepart,
      arriveDate: depDate,
      arriveTime: manualOutArrive,
      durationLabel: 'Voo escolhido',
      stopsLabel: 'Conforme bilhete',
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
        provider: manualProvider.trim() || 'Voo escolhido',
        from: query.destination.trim(),
        to: query.origin.trim(),
        date: retDate,
        departTime: manualInDepart,
        arriveDate: inArrDate,
        arriveTime: manualInArrive,
        durationLabel: 'Voo escolhido',
        stopsLabel: 'Conforme bilhete',
        priceTotal: Math.round((totalNum - outPrice) * 100) / 100,
        pricePerPerson: Math.round(((totalNum - outPrice) / pax) * 100) / 100,
        approximate: false,
        bookingUrl: primaryUrl,
      };
      chosen.push(manualIn);
      nextSel[1] = manualIn;
    }

    setSelectedTransports(nextSel);
    setError(null);
    setErrorLinks([]);
    setShowManualFlight(false);
    setLoading('lodging');
    try {
      const result = await searchLodging({ query, selectedTransports: chosen });
      setLodging(result);
      setLodgingKey(chosen.map((c) => c.id).join('|'));
      setSelectedLodgings({});
      setGuide(null);
      setGuideKey('');
      goTo(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao pesquisar alojamento.');
    } finally {
      setLoading(null);
    }
  };

  const handleSearchLodging = async () => {
    const chosen = orderedSelectedTransports();
    const minLegs = query.tripType === 'oneway' ? 1 : 2;
    if (chosen.length < minLegs) return;
    const key = chosen.map((c) => c.id).join('|');
    if (lodging && lodgingKey === key) {
      goTo(3);
      return;
    }
    setError(null);
    setLoading('lodging');
    try {
      const result = await searchLodging({ query, selectedTransports: chosen });
      setLodging(result);
      setLodgingKey(key);
      setSelectedLodgings({});
      setGuide(null);
      setGuideKey('');
      goTo(3);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro inesperado.');
    } finally {
      setLoading(null);
    }
  };

  const handleCreateGuide = async () => {
    const chosenTransports = orderedSelectedTransports();
    const chosenLodgings = orderedSelectedLodgings();
    const minLegs = query.tripType === 'oneway' ? 1 : 2;
    if (chosenTransports.length < minLegs || chosenLodgings.length === 0) return;

    const key = `${lodgingKey}||${chosenLodgings.map((l) => l.id).join('|')}`;
    if (guide && guideKey === key) {
      goTo(4);
      return;
    }
    setError(null);
    setLoading('guide');
    try {
      const result = await createGuide({
        query,
        selectedTransports: chosenTransports,
        selectedLodgings: chosenLodgings,
      });
      setGuide(result);
      setGuideKey(key);
      goTo(4);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro inesperado.');
    } finally {
      setLoading(null);
    }
  };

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
      setError(err instanceof Error ? err.message : 'Não foi possível guardar nos favoritos.');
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
      setError(err instanceof Error ? err.message : 'Não foi possível remover dos favoritos.');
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
    setSelectedLodgings(lMap);
    setGuide(fav.guide);
    const key = `fav-${fav.id}`;
    setGuideKey(key);
    setSavedGuideKeys((prev) => new Set(prev).add(key));
    goTo(4);
  };

  const restart = () => {
    setQuery(defaultQuery());
    setTransport(null);
    setSelectedTransports({});
    setLodging(null);
    setLodgingKey('');
    setSelectedLodgings({});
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
                <Globe size={14} />
                <select
                  aria-label="Idioma"
                  value={lang}
                  onChange={(e) => setLang(e.target.value as AppLanguage)}
                >
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {LANGUAGE_META[l].native} · {LANGUAGE_META[l].label}
                    </option>
                  ))}
                </select>
              </label>
              <select
                className="currency-select"
                aria-label="Moeda"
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

            {/* Aba de Suporte */}
            <button
              type="button"
              className={`btn ${view === 'support' ? 'btn-primary' : 'btn-secondary'} topbar-btn`}
              onClick={openSupport}
            >
              <LifeBuoy size={15} /> <span className="hide-xs">{t.navSupport}</span>
            </button>

            {user ? (
              <>
                <button
                  type="button"
                  className={`btn ${view === 'profile' ? 'btn-primary' : 'btn-secondary'} topbar-btn`}
                  onClick={openProfile}
                >
                  <User size={15} />
                  <span className="hide-xs">{user.name.split(' ')[0]}</span>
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
                  <LogIn size={15} /> <span className="hide-xs">{t.navLogin}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary topbar-btn"
                  onClick={() => {
                    setAuthModalHint(null);
                    setAuthModalMode('register');
                  }}
                >
                  <UserPlus size={15} /> <span className="hide-xs">{t.navRegister}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="hero">
        <div className="hero-inner">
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
        ) : (
          <>
            <Stepper current={step} maxReached={maxReached} onGo={(n) => goTo(n)} />

            {error && (
              <div className="error-box" role="alert">
                <div>{error}</div>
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
                          {link.title} <ExternalLink size={13} />
                        </a>
                      ))}
                      {step === 1 && query.tripType !== 'multicity' && (
                        <button
                          type="button"
                          className="btn btn-primary"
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
                            <label>Operadora</label>
                            <input
                              className="input"
                              value={manualProvider}
                              onChange={(e) => setManualProvider(e.target.value)}
                              required
                            />
                          </div>
                          <div className="field">
                            <label>Preço total (€)</label>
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
                            <label>Ida</label>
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
                              <label>Volta</label>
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
                            aria-label="Fechar"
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
                      onSubmit={() => void handleSearchTransport()}
                      loading={false}
                    />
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
                    onSelectLeg={handleSelectLeg}
                    onSelectAll={setSelectedTransports}
                    onBack={goBack}
                    onContinue={() => void handleSearchLodging()}
                  />
                )}
                {step === 3 && lodging && (
                  <LodgingStep
                    query={query}
                    result={lodging}
                    transportTotal={transportTotal}
                    selectedByCity={selectedLodgings}
                    onSelectCityLodging={(city, opt) =>
                      setSelectedLodgings((prev) => ({ ...prev, [city]: opt }))
                    }
                    onBack={goBack}
                    onContinue={() => void handleCreateGuide()}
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
              <button type="button" className="link-btn" onClick={openSupport} style={{ color: '#0cafd5' }}>
                support@fairtryp.com
              </button>
            </div>
          </div>
        </div>
      </footer>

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
