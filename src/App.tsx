import React, { useEffect, useRef, useState } from 'react';
import { Compass, ExternalLink } from 'lucide-react';
import { ApiError, createGuide, searchLodging, searchTransport } from './api';
import { SearchStep, defaultQuery } from './components/SearchStep';
import { TransportStep } from './components/TransportStep';
import { LodgingStep } from './components/LodgingStep';
import { GuideStep } from './components/GuideStep';
import { LoadingPanel, Stepper } from './components/shared';
import { addDays } from './utils/dates';
import type {
  LodgingOption,
  LodgingSearchResult,
  SourceLink,
  TransportOption,
  TransportSearchResult,
  TripGuide,
  TripQuery,
} from './types/trip';

type Loading = null | 'transport' | 'lodging' | 'guide';

const LOADING_TEXT: Record<Exclude<Loading, null>, { title: string; detail: string }> = {
  transport: {
    title: 'A pesquisar transportes online…',
    detail: 'A consultar horários e tarifas reais ao vivo nas operadoras disponíveis para a rota.',
  },
  lodging: {
    title: 'A pesquisar os 6 alojamentos mais baratos online…',
    detail: 'A comparar tarifas reais em Booking.com, Vio, Trip.com, Agoda e Expedia para as suas datas.',
  },
  guide: {
    title: 'A preparar o guia de viagem detalhado…',
    detail: 'A recolher informação real da cidade e a cruzar os horários dos transportes com check-in e check-out.',
  },
};

export function App() {
  const [step, setStep] = useState(1);
  const [query, setQuery] = useState<TripQuery>(defaultQuery);
  const [transport, setTransport] = useState<TransportSearchResult | null>(null);
  const [outbound, setOutbound] = useState<TransportOption | null>(null);
  const [inbound, setInbound] = useState<TransportOption | null>(null);
  const [lodging, setLodging] = useState<LodgingSearchResult | null>(null);
  const [lodgingKey, setLodgingKey] = useState('');
  const [selectedLodging, setSelectedLodging] = useState<LodgingOption | null>(null);
  const [guide, setGuide] = useState<TripGuide | null>(null);
  const [guideKey, setGuideKey] = useState('');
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

  // maxReached derivado sempre dos dados reais disponíveis (evita saltos para ecrãs vazios no Stepper)
  const maxReached = guide ? 4 : lodging ? 3 : transport ? 2 : 1;

  // Refs para o handler de popstate ter sempre acesso ao estado atual sem stale closures
  const dataRef = useRef({ transport, lodging, guide });
  dataRef.current = { transport, lodging, guide };

  // Inicializa o histórico do browser no Passo 1 e ouve o botão Anterior / Seguinte do browser
  useEffect(() => {
    window.history.replaceState({ step: 1 }, '', '#passo-1');

    const onPopState = (e: PopStateEvent) => {
      const stateStep = typeof e.state?.step === 'number' ? e.state.step : null;
      const hashMatch = window.location.hash.match(/^#passo-(\d)$/);
      const requested = stateStep ?? (hashMatch ? Number(hashMatch[1]) : 1);

      const { transport: t, lodging: l, guide: g } = dataRef.current;
      let safeStep = 1;
      if (requested >= 4 && g) safeStep = 4;
      else if (requested >= 3 && l) safeStep = 3;
      else if (requested >= 2 && t) safeStep = 2;

      if (safeStep !== requested) {
        window.history.replaceState({ step: safeStep }, '', `#passo-${safeStep}`);
      }
      setError(null);
      setErrorLinks([]);
      setShowManualFlight(false);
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
    setStep(n);
    if (pushHistory && window.history.state?.step !== n) {
      window.history.pushState({ step: n, prev }, '', `#passo-${n}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    if (step <= 1) return;
    if (window.history.state?.step === step && window.history.state?.prev === step - 1) {
      window.history.back();
    } else {
      goTo(step - 1);
    }
  };

  const handleSearchTransport = async () => {
    const cleanQuery: TripQuery = {
      ...query,
      origin: query.origin.replace(/[~!@#$%^&*+=<>?]/g, '').trim(),
      destination: query.destination.replace(/[~!@#$%^&*+=<>?]/g, '').trim(),
    };
    setQuery(cleanQuery);
    if (!cleanQuery.origin || !cleanQuery.destination) {
      setError('Indique o local de partida e o destino.');
      return;
    }
    if (cleanQuery.dateMode === 'specific' && cleanQuery.returnDate <= cleanQuery.departureDate) {
      setError('A data de regresso tem de ser depois da data de ida.');
      return;
    }
    setError(null);
    setErrorLinks([]);
    setLoading('transport');
    try {
      const result = await searchTransport(cleanQuery);
      setTransport(result);
      setOutbound(null);
      setInbound(null);
      setLodging(null);
      setLodgingKey('');
      setSelectedLodging(null);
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

  const handleSelectOut = (o: TransportOption) => {
    setOutbound(o);
    if (transport && query.dateMode === 'flexible' && inbound && inbound.date !== addDays(o.date, transport.nights)) {
      setInbound(null);
    }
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

    setOutbound(manualOut);
    setInbound(manualIn);
    setError(null);
    setErrorLinks([]);
    setShowManualFlight(false);
    setLoading('lodging');
    try {
      const result = await searchLodging({ query, outbound: manualOut, inbound: manualIn });
      setLodging(result);
      setLodgingKey(`${manualOut.id}|${manualIn.id}`);
      setSelectedLodging(null);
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
    if (!outbound || !inbound) return;
    const key = `${outbound.id}|${inbound.id}`;
    if (lodging && lodgingKey === key) {
      goTo(3);
      return;
    }
    setError(null);
    setLoading('lodging');
    try {
      const result = await searchLodging({ query, outbound, inbound });
      setLodging(result);
      setLodgingKey(key);
      setSelectedLodging(null);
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
    if (!outbound || !inbound || !selectedLodging) return;
    const key = `${lodgingKey}|${selectedLodging.id}`;
    if (guide && guideKey === key) {
      goTo(4);
      return;
    }
    setError(null);
    setLoading('guide');
    try {
      const result = await createGuide({ query, outbound, inbound, lodging: selectedLodging });
      setGuide(result);
      setGuideKey(key);
      goTo(4);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro inesperado.');
    } finally {
      setLoading(null);
    }
  };

  const restart = () => {
    setQuery(defaultQuery());
    setTransport(null);
    setOutbound(null);
    setInbound(null);
    setLodging(null);
    setLodgingKey('');
    setSelectedLodging(null);
    setGuide(null);
    setGuideKey('');
    goTo(1);
  };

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
            <div className="brand-mark">
              <Compass size={21} />
            </div>
            <div>
              <div className="brand-name">RotaIA</div>
              <div className="brand-tag">Viagens ao melhor preço, com guia em PDF</div>
            </div>
          </a>
        </div>
      </header>

      <section className="hero">
        <div className="hero-inner">
          <div className="hero-pill">Pesquisa online de viagens</div>
          <h1>Diga para onde quer ir. O agente encontra o mais barato.</h1>
          <p>
            Transportes reais, os 6 alojamentos mais baratos online e um guia de viagem em PDF com horários, check-in e check-out.
          </p>
        </div>
      </section>

      <main className="main-container">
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
                  {step === 1 && (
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

                {showManualFlight && step === 1 && (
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
                          <input className="input" type="time" value={manualOutDepart} onChange={(e) => setManualOutDepart(e.target.value)} required />
                          <input className="input" type="time" value={manualOutArrive} onChange={(e) => setManualOutArrive(e.target.value)} required />
                        </div>
                      </div>
                      <div className="field">
                        <label>Volta (partida → chegada)</label>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <input className="input" type="time" value={manualInDepart} onChange={(e) => setManualInDepart(e.target.value)} required />
                          <input className="input" type="time" value={manualInArrive} onChange={(e) => setManualInArrive(e.target.value)} required />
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
              <SearchStep value={query} onChange={setQuery} onSubmit={() => void handleSearchTransport()} loading={false} />
            )}
            {step === 2 && transport && (
              <TransportStep
                query={query}
                result={transport}
                outbound={outbound}
                inbound={inbound}
                onSelectOut={handleSelectOut}
                onSelectIn={setInbound}
                onBack={goBack}
                onContinue={() => void handleSearchLodging()}
              />
            )}
            {step === 3 && lodging && (
              <LodgingStep
                query={query}
                result={lodging}
                transportTotal={(outbound?.priceTotal ?? 0) + (inbound?.priceTotal ?? 0)}
                selected={selectedLodging}
                onSelect={setSelectedLodging}
                onBack={goBack}
                onContinue={() => void handleCreateGuide()}
              />
            )}
            {step === 4 && guide && <GuideStep guide={guide} onBack={goBack} onRestart={restart} />}
          </>
        )}
      </main>
    </div>
  );
}

export default App;
