import React from 'react';
import {
  ArrowLeftRight,
  Calendar,
  MapPin,
  Minus,
  Plus,
  Route,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import type { TripQuery, TripStop, TripType } from '../types/trip';
import { addDays, diffDays, formatDatePt, todayStr } from '../utils/dates';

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

const QUICK_DESTINATIONS = ['Porto', 'Leiria', 'Funchal', 'Madrid', 'Barcelona', 'Paris', 'Londres', 'Roma'];

export function upcomingMonths(count = 12): string[] {
  const now = new Date();
  const out: string[] = [];
  for (let i = 1; i <= count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    out.push(`${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`);
  }
  return out;
}

function makeStop(city = '', nights = 3): TripStop {
  return {
    id: `stop-${Math.random().toString(36).slice(2, 9)}`,
    city,
    nights,
  };
}

export function defaultQuery(): TripQuery {
  const dep = addDays(todayStr(), 45);
  return {
    tripType: 'roundtrip',
    origin: 'Lisboa',
    destination: '',
    stops: [makeStop('Madrid', 3), makeStop('Barcelona', 3)],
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

  const switchTripType = (tripType: TripType) => {
    if (tripType === value.tripType) return;
    if (tripType === 'multicity') {
      const existing = value.stops.length >= 2 ? value.stops : [makeStop('', 3), makeStop('', 3)];
      const updatedStops = existing.map((s, idx) =>
        idx === 0 && !s.city.trim() && value.destination.trim()
          ? { ...s, city: value.destination.trim() }
          : s
      );
      set({ tripType: 'multicity', stops: updatedStops });
    } else {
      const firstStopCity = value.stops[0]?.city?.trim() || value.destination;
      set({ tripType: 'roundtrip', destination: firstStopCity });
    }
  };

  const handleDeparture = (dep: string) => {
    if (value.tripType === 'multicity') {
      const totalNights = value.stops.reduce((s, st) => s + Math.max(1, st.nights), 0);
      set({ departureDate: dep, returnDate: addDays(dep, totalNights) });
      return;
    }
    const currentSpan =
      value.departureDate && value.returnDate && value.returnDate > value.departureDate
        ? Math.min(14, diffDays(value.departureDate, value.returnDate))
        : 4;
    const returnDate =
      value.returnDate && value.returnDate > dep && diffDays(dep, value.returnDate) <= 30
        ? value.returnDate
        : addDays(dep, Math.max(1, currentSpan));
    set({ departureDate: dep, returnDate });
  };

  const swapCities = () => {
    if (!value.origin && !value.destination) return;
    set({ origin: value.destination, destination: value.origin });
  };

  const updateStop = (id: string, patch: Partial<TripStop>) => {
    const nextStops = value.stops.map((s) => (s.id === id ? { ...s, ...patch } : s));
    const totalNights = nextStops.reduce((s, st) => s + Math.max(1, st.nights), 0);
    set({
      stops: nextStops,
      returnDate: value.departureDate ? addDays(value.departureDate, totalNights) : value.returnDate,
    });
  };

  const addStop = (city = '') => {
    if (value.stops.length >= 6) return;
    const nextStops = [...value.stops, makeStop(city, 2)];
    const totalNights = nextStops.reduce((s, st) => s + Math.max(1, st.nights), 0);
    set({
      stops: nextStops,
      returnDate: value.departureDate ? addDays(value.departureDate, totalNights) : value.returnDate,
    });
  };

  const removeStop = (id: string) => {
    if (value.stops.length <= 2) return;
    const nextStops = value.stops.filter((s) => s.id !== id);
    const totalNights = nextStops.reduce((s, st) => s + Math.max(1, st.nights), 0);
    set({
      stops: nextStops,
      returnDate: value.departureDate ? addDays(value.departureDate, totalNights) : value.returnDate,
    });
  };

  const handleQuickCityClick = (city: string) => {
    if (value.tripType === 'roundtrip') {
      set({ destination: city });
      return;
    }
    const emptyIdx = value.stops.findIndex((s) => !s.city.trim());
    if (emptyIdx >= 0) {
      updateStop(value.stops[emptyIdx].id, { city });
    } else if (value.stops.length < 6 && !value.stops.some((s) => s.city.trim().toLowerCase() === city.toLowerCase())) {
      addStop(city);
    }
  };

  const multicityTotalNights = value.stops.reduce((s, st) => s + Math.max(1, st.nights || 1), 0);
  const nightsCount =
    value.tripType === 'multicity'
      ? multicityTotalNights
      : value.dateMode === 'specific' && value.departureDate && value.returnDate
        ? diffDays(value.departureDate, value.returnDate)
        : value.flexibleNights;

  const estimatedReturnDate =
    value.tripType === 'multicity' && value.departureDate
      ? addDays(value.departureDate, multicityTotalNights)
      : value.returnDate;

  return (
    <form
      className="card search-card"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <div className="form-grid">
        <section className={`form-section ${value.tripType === 'multicity' ? 'full-width' : ''}`}>
          <div className="section-header">
            <h2 className="section-title">
              {value.tripType === 'multicity' ? (
                <Route size={17} color="#d46528" />
              ) : (
                <MapPin size={17} color="#d46528" />
              )}
              {value.tripType === 'multicity' ? 'Roteiro multidestino' : 'Para onde quer ir?'}
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div className="segmented" role="tablist" aria-label="Tipo de viagem">
                <button
                  type="button"
                  className={value.tripType === 'roundtrip' ? 'active' : ''}
                  onClick={() => switchTripType('roundtrip')}
                >
                  Ida e volta
                </button>
                <button
                  type="button"
                  className={value.tripType === 'multicity' ? 'active' : ''}
                  onClick={() => switchTripType('multicity')}
                >
                  Multidestino
                </button>
              </div>
              {value.tripType === 'roundtrip' && (
                <button
                  type="button"
                  className="chip"
                  title="Trocar origem e destino"
                  onClick={swapCities}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <ArrowLeftRight size={13} /> Trocar
                </button>
              )}
            </div>
          </div>

          {value.tripType === 'roundtrip' ? (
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
          ) : (
            <div className="multicity-builder">
              <div className="field" style={{ maxWidth: '380px' }}>
                <label htmlFor="origin-multi">Cidade de partida (e regresso final)</label>
                <input
                  id="origin-multi"
                  className="input"
                  required
                  value={value.origin}
                  onChange={(e) => set({ origin: e.target.value })}
                  placeholder="Ex: Lisboa"
                />
              </div>

              <div className="stops-list">
                {value.stops.map((stop, idx) => (
                  <div key={stop.id} className="stop-row">
                    <span className="stop-index" aria-hidden="true">
                      {idx + 1}
                    </span>
                    <div className="field" style={{ flex: 1 }}>
                      <label htmlFor={`stop-city-${stop.id}`}>Cidade {idx + 1}</label>
                      <input
                        id={`stop-city-${stop.id}`}
                        className="input"
                        required
                        value={stop.city}
                        onChange={(e) => updateStop(stop.id, { city: e.target.value })}
                        placeholder={idx === 0 ? 'Ex: Madrid' : idx === 1 ? 'Ex: Barcelona' : 'Ex: Paris'}
                      />
                    </div>
                    <div className="field stop-nights-field">
                      <label htmlFor={`stop-nights-${stop.id}`}>Noites</label>
                      <input
                        id={`stop-nights-${stop.id}`}
                        type="number"
                        className="input"
                        min={1}
                        max={25}
                        required
                        value={stop.nights}
                        onChange={(e) =>
                          updateStop(stop.id, {
                            nights: Math.max(1, Math.min(25, Number(e.target.value) || 1)),
                          })
                        }
                      />
                    </div>
                    <button
                      type="button"
                      className="btn-icon-remove"
                      title="Remover cidade"
                      aria-label={`Remover cidade ${idx + 1}`}
                      disabled={value.stops.length <= 2}
                      onClick={() => removeStop(stop.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="multicity-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '7px 13px', fontSize: '0.83rem' }}
                  disabled={value.stops.length >= 6}
                  onClick={() => addStop('')}
                >
                  <Plus size={15} /> Adicionar cidade ({value.stops.length}/6)
                </button>
                <div className="route-preview">
                  <strong>Rota:</strong> {value.origin.trim() || 'Origem'} →{' '}
                  {value.stops.map((s, i) => `${s.city.trim() || `Cidade ${i + 1}`} (${s.nights}n)`).join(' → ')} →{' '}
                  {value.origin.trim() || 'Origem'}
                </div>
              </div>
            </div>
          )}

          <div className="chip-row" style={{ marginTop: '10px' }}>
            {QUICK_DESTINATIONS.map((city) => {
              const active =
                value.tripType === 'roundtrip'
                  ? value.destination.trim().toLowerCase() === city.toLowerCase()
                  : value.stops.some((s) => s.city.trim().toLowerCase() === city.toLowerCase());
              return (
                <button
                  key={city}
                  type="button"
                  className={`chip ${active ? 'chip-active' : ''}`}
                  onClick={() => handleQuickCityClick(city)}
                >
                  {value.tripType === 'multicity' && !active ? `+ ${city}` : city}
                </button>
              );
            })}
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

        <section className={`form-section ${value.tripType === 'roundtrip' ? 'full-width' : ''}`}>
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
                <label htmlFor="dep">Data de partida</label>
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
              {value.tripType === 'roundtrip' ? (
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
              ) : (
                <div className="field">
                  <label>Regresso calculado</label>
                  <div className="input readonly-input">
                    {estimatedReturnDate ? formatDatePt(estimatedReturnDate) : '—'} ({multicityTotalNights} noites)
                  </div>
                </div>
              )}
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
              {value.tripType === 'roundtrip' ? (
                <div className="field">
                  <label htmlFor="nights">Número de noites</label>
                  <input
                    id="nights"
                    type="number"
                    className="input"
                    min={1}
                    max={30}
                    value={value.flexibleNights}
                    onChange={(e) =>
                      set({ flexibleNights: Math.max(1, Math.min(30, Number(e.target.value) || 1)) })
                    }
                  />
                </div>
              ) : (
                <div className="field">
                  <label>Total de noites</label>
                  <div className="input readonly-input">
                    {multicityTotalNights} noites distribuídas por {value.stops.length} cidades
                  </div>
                </div>
              )}
            </div>
          )}
          {value.dateMode === 'flexible' && (
            <p className="hint-text">
              O agente consulta automaticamente as operadoras nesse mês e ordena os resultados do mais barato para o mais caro.
            </p>
          )}
        </section>
      </div>

      <div className="submit-bar">
        <span className="hint-text">
          Passo 1 de 4 · Pesquisa online em todas as operadoras (autocarro, comboio, avião) ordenadas por preço crescente.
        </span>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          <Search size={18} />{' '}
          {value.tripType === 'multicity'
            ? `Pesquisar ${value.stops.length + 1} etapas`
            : 'Pesquisar transportes'}
        </button>
      </div>
    </form>
  );
};
