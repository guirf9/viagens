import React from 'react';
import { ArrowLeftRight, Calendar, MapPin, Minus, Plus, Search, Users } from 'lucide-react';
import type { TripQuery } from '../types/trip';
import { addDays, diffDays, todayStr } from '../utils/dates';

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const QUICK_DESTINATIONS = ['Porto', 'Leiria', 'Funchal', 'Madrid', 'Paris', 'Londres', 'Roma', 'Andorra'];

export function upcomingMonths(count = 12): string[] {
  const now = new Date();
  const out: string[] = [];
  for (let i = 1; i <= count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    out.push(`${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`);
  }
  return out;
}

export function defaultQuery(): TripQuery {
  const dep = addDays(todayStr(), 45);
  return {
    origin: 'Lisboa',
    destination: '',
    dateMode: 'specific',
    departureDate: dep,
    returnDate: addDays(dep, 4),
    flexibleMonth: upcomingMonths()[1],
    flexibleNights: 4,
    adults: 2,
    children: 0,
  };
}

interface Props {
  value: TripQuery;
  onChange: (q: TripQuery) => void;
  onSubmit: () => void;
  loading: boolean;
}

const Counter: React.FC<{
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}> = ({ label, hint, value, min, max, onChange }) => (
  <div className="counter-row">
    <div>
      <div className="counter-label">{label}</div>
      <div className="counter-hint">{hint}</div>
    </div>
    <div className="stepper-control">
      <button type="button" aria-label={`Menos ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Minus size={16} />
      </button>
      <strong>{value}</strong>
      <button type="button" aria-label={`Mais ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Plus size={16} />
      </button>
    </div>
  </div>
);

export const SearchStep: React.FC<Props> = ({ value, onChange, onSubmit, loading }) => {
  const tomorrow = addDays(todayStr(), 1);
  const set = (patch: Partial<TripQuery>) => onChange({ ...value, ...patch });

  const handleDeparture = (dep: string) => {
    const currentSpan =
      value.departureDate && value.returnDate && value.returnDate > value.departureDate
        ? Math.min(14, diffDays(value.departureDate, value.returnDate))
        : 4;
    const returnDate =
      value.returnDate && value.returnDate > dep && diffDays(dep, value.returnDate) <= 21
        ? value.returnDate
        : addDays(dep, Math.max(1, currentSpan));
    set({ departureDate: dep, returnDate });
  };

  const swapCities = () => {
    if (!value.origin && !value.destination) return;
    set({ origin: value.destination, destination: value.origin });
  };

  const nightsCount =
    value.dateMode === 'specific' && value.departureDate && value.returnDate
      ? diffDays(value.departureDate, value.returnDate)
      : value.flexibleNights;

  return (
    <form
      className="card search-card"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <div className="form-grid">
        <section className="form-section">
          <div className="section-header">
            <h2 className="section-title">
              <MapPin size={17} color="#d46528" /> Para onde quer ir?
            </h2>
            <button
              type="button"
              className="chip"
              title="Trocar origem e destino"
              onClick={swapCities}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <ArrowLeftRight size={13} /> Trocar
            </button>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="origin">Partida de</label>
              <input
                id="origin"
                className="input"
                required
                value={value.origin}
                onChange={(e) => set({ origin: e.target.value })}
                placeholder="Ex: Lisboa"
              />
            </div>
            <div className="field">
              <label htmlFor="destination">Destino</label>
              <input
                id="destination"
                className="input"
                required
                value={value.destination}
                onChange={(e) => set({ destination: e.target.value })}
                placeholder="Ex: Roma, Madrid, Leiria, Andorra..."
              />
            </div>
          </div>
          <div className="chip-row" style={{ marginTop: '10px' }}>
            {QUICK_DESTINATIONS.map((city) => (
              <button
                key={city}
                type="button"
                className={`chip ${value.destination.trim().toLowerCase() === city.toLowerCase() ? 'chip-active' : ''}`}
                onClick={() => set({ destination: city })}
              >
                {city}
              </button>
            ))}
          </div>
        </section>

        <section className="form-section">
          <div className="section-header">
            <h2 className="section-title">
              <Users size={17} color="#d46528" /> Quantas pessoas?
            </h2>
            <span className="pill pill-amber">
              {value.adults + value.children}{' '}
              {value.adults + value.children === 1 ? 'viajante' : 'viajantes'}
            </span>
          </div>
          <Counter
            label="Adultos"
            hint="12 anos ou mais"
            value={value.adults}
            min={1}
            max={10}
            onChange={(n) => set({ adults: n })}
          />
          <Counter
            label="Crianças"
            hint="Menos de 12 anos"
            value={value.children}
            min={0}
            max={10}
            onChange={(n) => set({ children: n })}
          />
        </section>

        <section className="form-section full-width">
          <div className="section-header">
            <h2 className="section-title">
              <Calendar size={17} color="#d46528" /> Quando?
              {nightsCount > 0 && (
                <span className="pill pill-green" style={{ marginLeft: '4px' }}>
                  {nightsCount} {nightsCount === 1 ? 'noite' : 'noites'}
                </span>
              )}
            </h2>
            <div className="segmented" role="tablist" aria-label="Tipo de datas">
              <button
                type="button"
                className={value.dateMode === 'specific' ? 'active' : ''}
                onClick={() => set({ dateMode: 'specific' })}
              >
                Datas exatas
              </button>
              <button
                type="button"
                className={value.dateMode === 'flexible' ? 'active' : ''}
                onClick={() => set({ dateMode: 'flexible' })}
              >
                Datas flexíveis
              </button>
            </div>
          </div>

          {value.dateMode === 'specific' ? (
            <div className="field-row">
              <div className="field">
                <label htmlFor="dep">Ida</label>
                <input
                  id="dep"
                  type="date"
                  className="input"
                  required
                  min={tomorrow}
                  value={value.departureDate}
                  onChange={(e) => handleDeparture(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="ret">Regresso</label>
                <input
                  id="ret"
                  type="date"
                  className="input"
                  required
                  min={addDays(value.departureDate || tomorrow, 1)}
                  value={value.returnDate}
                  onChange={(e) => set({ returnDate: e.target.value })}
                />
              </div>
            </div>
          ) : (
            <div className="field-row">
              <div className="field">
                <label htmlFor="month">Mês</label>
                <select
                  id="month"
                  className="select"
                  value={value.flexibleMonth}
                  onChange={(e) => set({ flexibleMonth: e.target.value })}
                >
                  {upcomingMonths().map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="nights">Número de noites</label>
                <input
                  id="nights"
                  type="number"
                  className="input"
                  min={1}
                  max={30}
                  value={value.flexibleNights}
                  onChange={(e) => set({ flexibleNights: Math.max(1, Math.min(30, Number(e.target.value) || 1)) })}
                />
              </div>
            </div>
          )}
          {value.dateMode === 'flexible' && (
            <p className="hint-text">O agente compara vários dias de partida nesse mês e destaca as combinações mais baratas.</p>
          )}
        </section>
      </div>

      <div className="submit-bar">
        <span className="hint-text">
          Passo 1 de 4 · Pesquisa online em tempo real (autocarro, avião, comboio) com ligação direta às operadoras.
        </span>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          <Search size={18} /> Pesquisar transportes
        </button>
      </div>
    </form>
  );
};
