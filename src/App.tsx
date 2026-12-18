import React, { useState } from 'react';
import { Compass } from 'lucide-react';
import { TripSearchForm } from './components/TripSearchForm';
import { TripResults } from './components/TripResults';
import type { TripPlanResponse, TripSearchRequest } from './types/travel';

const INITIAL_REQUEST: TripSearchRequest = {
  dateMode: 'specific',
  departureDate: '2027-04-10',
  returnDate: '2027-04-15',
  flexibleMonth: 'Maio 2027',
  flexibleNights: 5,
  flexiblePreference: 'any',
  origin: 'Lisboa',
  mainDestination: 'Roma',
  staySamePlace: true,
  additionalCities: [],
  travelers: [
    { id: 't-1', age: 34 },
    { id: 't-2', age: 32 },
  ],
};

export function App() {
  const [request, setRequest] = useState<TripSearchRequest>(INITIAL_REQUEST);
  const [plan, setPlan] = useState<TripPlanResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPlan = async (payload: TripSearchRequest) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/plan-trip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Erro ao comunicar com o agente de viagens.');
      }
      const data = (await res.json()) as TripPlanResponse;
      setPlan(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado ao planear a viagem.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefine = (refinementPrompt: string) => {
    const nextRequest = { ...request, refinementPrompt };
    setRequest(nextRequest);
    void fetchPlan(nextRequest);
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <a href="/" className="brand">
            <div className="brand-mark">
              <Compass size={21} />
            </div>
            <div>
              <div className="brand-name">RotaIA</div>
              <div className="brand-tag">Planeador Inteligente de Viagens</div>
            </div>
          </a>
          <div style={{ fontSize: '0.82rem', color: '#516170', fontWeight: 600 }}>
            3 Categorias · Transportes & Alojamentos
          </div>
        </div>
      </header>

      <section className="hero">
        <div className="hero-inner">
          <div className="hero-pill">Agente de Viagens com Inteligência Artificial</div>
          <h1>Encontre a sua próxima viagem em três níveis de conforto.</h1>
          <p>
            Indique o ponto de partida, datas específicas ou flexíveis, o número de viajantes com as respetivas idades e se pretende ficar sempre no mesmo alojamento ou explorar várias cidades.
          </p>
        </div>
      </section>

      <main className="main-container">
        <TripSearchForm
          value={request}
          onChange={setRequest}
          onSubmit={() => void fetchPlan(request)}
          loading={loading}
        />

        {error && (
          <div
            style={{
              marginTop: '20px',
              padding: '14px 18px',
              borderRadius: '12px',
              background: '#fdf0ed',
              border: '1px solid #e6b3a8',
              color: '#8c2d1d',
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}

        {plan && (
          <TripResults
            plan={plan}
            request={request}
            onRefine={handleRefine}
            refining={loading}
          />
        )}
      </main>
    </div>
  );
}

export default App;
