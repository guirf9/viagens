import React, { useEffect, useRef, useState } from 'react';
import { Compass } from 'lucide-react';
import { createGuide, searchLodging, searchTransport } from './api';
import { SearchStep, defaultQuery } from './components/SearchStep';
import { TransportStep } from './components/TransportStep';
import { LodgingStep } from './components/LodgingStep';
import { GuideStep } from './components/GuideStep';
import { LoadingPanel, Stepper } from './components/shared';
import { addDays } from './utils/dates';
import type {
  LodgingOption,
  LodgingSearchResult,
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
  const [maxReached, setMaxReached] = useState(1);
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
      setStep(safeStep);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const goTo = (n: number, pushHistory = true) => {
    setError(null);
    setStep(n);
    setMaxReached((m) => Math.max(m, n));
    if (pushHistory && window.history.state?.step !== n) {
      window.history.pushState({ step: n }, '', `#passo-${n}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    if (step <= 1) return;
    if (typeof window.history.state?.step === 'number' && window.history.state.step > 1) {
      window.history.back();
    } else {
      goTo(step - 1);
    }
  };

  const handleSearchTransport = async () => {
    if (query.dateMode === 'specific' && query.returnDate <= query.departureDate) {
      setError('A data de regresso tem de ser depois da data de ida.');
      return;
    }
    setError(null);
    setLoading('transport');
    try {
      const result = await searchTransport(query);
      setTransport(result);
      setOutbound(null);
      setInbound(null);
      setLodging(null);
      setLodgingKey('');
      setSelectedLodging(null);
      setGuide(null);
      setGuideKey('');
      setMaxReached(2);
      goTo(2);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro inesperado.');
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
    setMaxReached(1);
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
            {error}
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
