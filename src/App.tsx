import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Heart, LogIn, LogOut, User, UserPlus } from 'lucide-react';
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
import { GuideStep } from './components/GuideStep';
import { LodgingStep } from './components/LodgingStep';
import { ProfileView } from './components/ProfileView';
import { SearchStep, defaultQuery } from './components/SearchStep';
import { TransportStep } from './components/TransportStep';
import { LoadingPanel, Stepper } from './components/shared';
import type {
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

type Loading = null | 'transport' | 'lodging' | 'guide';
type ViewMode = 'planner' | 'profile';

const LOADING_TEXT: Record<Exclude<Loading, null>, { title: string; detail: string }> = {
  transport: {
    title: 'A pesquisar todas as operadoras online…',
    detail: 'A consultar horários e tarifas reais ao vivo em autocarro, comboio e avião, ordenados por preço crescente.',
  },
  lodging: {
    title: 'A pesquisar os 6 alojamentos mais baratos com fotos e mapa…',
    detail: 'A comparar tarifas reais em Booking.com, Google Hotels, Agoda, Expedia e Vio com disponibilidade confirmada.',
  },
  guide: {
    title: 'A preparar o guia de viagem detalhado…',
    detail: 'A recolher pontos turísticos reais e a cruzar todos os transportes com check-in e check-out.',
  },
};

export function App() {
  const [view, setView] = useState<ViewMode>('planner');
  const [step, setStep] = useState(1);
  const [query, setQuery] = useState<TripQuery>(defaultQuery);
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

  // Histórico do browser (botão Anterior / Seguinte) para Passos 1..4 e Perfil
  useEffect(() => {
    window.history.replaceState({ view: 'planner', step: 1 }, '', '#passo-1');

    const onPopState = (e: PopStateEvent) => {
      const st = e.state as { view?: ViewMode; step?: number } | null;
      const hash = window.location.hash;

      if (st?.view === 'profile' || hash === '#perfil') {
        if (dataRef.current.user) {
          setView('profile');
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
      }

      const stateStep = typeof st?.step === 'number' ? st.step : null;
      const hashMatch = hash.match(/^#passo-(\d)$/);
      const requested = stateStep ?? (hashMatch ? Number(hashMatch[1]) : 1);

      const { transport: t, lodging: l, guide: g } = dataRef.current;
      let safeStep = 1;
      if (requested >= 4 && g) safeStep = 4;
      else if (requested >= 3 && l) safeStep = 3;
      else if (requested >= 2 && t) safeStep = 2;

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
      setAuthModalHint('Inicie sessão ou crie uma conta gratuita para aceder ao seu perfil e viagens favoritas.');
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

  const goBack = () => {
    if (view === 'profile') {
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

  const handleSearchTransport = async () => {
    const cleanText = (s: string) => s.replace(/[~!@#$%^&*+=<>?]/g, '').trim();
    const cleanQuery: TripQuery = {
      ...query,
      origin: cleanText(query.origin),
      destination: cleanText(query.destination),
      stops: query.stops.map((st) => ({ ...st, city: cleanText(st.city) })),
    };
    setQuery(cleanQuery);

    if (!cleanQuery.origin) {
      setError('Indique o local de partida.');
      return;
    }
    if (cleanQuery.tripType === 'multicity') {
      if (cleanQuery.stops.length < 2 || cleanQuery.stops.some((s) => !s.city)) {
        setError('Em viagens multidestino, preencha pelo menos 2 cidades de destino.');
        return;
      }
    } else {
      if (!cleanQuery.destination) {
        setError('Indique o destino.');
        return;
      }
      if (cleanQuery.dateMode === 'specific' && cleanQuery.returnDate <= cleanQuery.departureDate) {
        setError('A data de regresso tem de ser depois da data de ida.');
        return;
      }
    }

    setError(null);
    setErrorLinks([]);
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
      // Em ida e volta com datas flexíveis, se mudou a ida limpa a volta incompatível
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
    const half = Math.round((totalNum / 2) * 100) / 100;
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
      priceTotal: half,
      pricePerPerson: Math.round((half / pax) * 100) / 100,
      approximate: false,
      bookingUrl: primaryUrl,
    };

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
      priceTotal: Math.round((totalNum - half) * 100) / 100,
      pricePerPerson: Math.round(((totalNum - half) / pax) * 100) / 100,
      approximate: false,
      bookingUrl: primaryUrl,
    };

    const chosen = [manualOut, manualIn];
    setSelectedTransports({ 0: manualOut, 1: manualIn });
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
    if (chosen.length < 2) return;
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
    if (chosenTransports.length < 2 || chosenLodgings.length === 0) return;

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
    const routeCities =
      query.tripType === 'multicity'
        ? query.stops.map((s) => s.city.trim()).filter(Boolean)
        : [query.destination.trim()];
    const routeLabel = `${query.origin.trim()} → ${routeCities.join(' → ')} → ${query.origin.trim()}`;
    const totalPrice =
      Math.round(
        ((guide.costs.transport ?? 0) + (guide.costs.lodging ?? 0)) * 100
      ) / 100;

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
      setAuthModalHint('Entre ou registe-se para guardar esta viagem completa nos favoritos do seu perfil.');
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
    fav.selectedTransports.forEach((t, idx) => {
      tMap[typeof t.legIndex === 'number' ? t.legIndex : idx] = t;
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
              <div className="brand-tag">fairtryp.com · Flights &amp; Stays · Zero Fees</div>
            </div>
          </a>

          <div className="topbar-actions">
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
                  title="Terminar sessão"
                  onClick={handleLogout}
                >
                  <LogOut size={15} /> <span className="hide-xs">Sair</span>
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
                  <LogIn size={15} /> Entrar
                </button>
                <button
                  type="button"
                  className="btn btn-primary topbar-btn"
                  onClick={() => {
                    setAuthModalHint(null);
                    setAuthModalMode('register');
                  }}
                >
                  <UserPlus size={15} /> Registar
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
            FairTryp · Pesquisa online em tempo real
          </div>
          <h1>
            {view === 'profile'
              ? 'O seu perfil e viagens favoritas.'
              : 'Diga para onde quer ir. Nós encontramos o mais barato.'}
          </h1>
          <p>
            {view === 'profile'
              ? 'Aceda a todas as viagens completas que guardou — transportes, alojamentos e guias em PDF prontos a levar.'
              : 'Ida e volta ou multidestino, todas as operadoras ordenadas por preço crescente, alojamentos com fotos e mapa de preços, e guia em PDF.'}
          </p>
        </div>
      </section>

      <main className="main-container">
        {view === 'profile' && user ? (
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
                      {step === 1 && query.tripType === 'roundtrip' && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: '7px 12px', fontSize: '0.82rem' }}
                          onClick={() => setShowManualFlight((v) => !v)}
                        >
                          {showManualFlight
                            ? 'Fechar formulário de voo'
                            : 'Já vi o voo — continuar para os 6 alojamentos e guia PDF'}
                        </button>
                      )}
                    </div>

                    {showManualFlight && step === 1 && query.tripType === 'roundtrip' && (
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
                        <div style={{ fontWeight: 700, marginBottom: '10px', fontSize: '0.9rem' }}>
                          Indique os horários do voo real que encontrou (para cruzar com check-in, check-out e gerar o PDF):
                        </div>
                        <div className="field-row" style={{ marginBottom: '10px' }}>
                          <div className="field">
                            <label>Companhia aérea</label>
                            <input
                              className="input"
                              value={manualProvider}
                              onChange={(e) => setManualProvider(e.target.value)}
                              placeholder="Ex: TAP Air Portugal, Emirates..."
                              required
                            />
                          </div>
                          <div className="field">
                            <label>Preço total ida+volta do grupo (€)</label>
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
                            <label>Ida (partida → chegada)</label>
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
                          <div className="field">
                            <label>Volta (partida → chegada)</label>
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
                        </div>
                        <button type="submit" className="btn btn-primary" style={{ padding: '9px 16px', fontSize: '0.86rem' }}>
                          Continuar para os 6 alojamentos mais baratos em {query.destination}
                        </button>
                      </form>
                    )}
                  </>
                )}
              </div>
            )}

            {loading ? (
              <LoadingPanel {...LOADING_TEXT[loading]} />
            ) : (
              <>
                {step === 1 && (
                  <SearchStep
                    value={query}
                    onChange={setQuery}
                    onSubmit={() => void handleSearchTransport()}
                    loading={false}
                  />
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
                    guide={guide}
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
            <strong>FairTryp</strong> · Pesquisa online de transportes, alojamentos com mapa de preços e guias de viagem em PDF.
            <div className="footer-domain">fairtryp.com</div>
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
