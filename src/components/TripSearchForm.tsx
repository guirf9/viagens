import React from 'react';
import {
  Calendar,
  MapPin,
  Users,
  Plus,
  Trash2,
  Sparkles,
  Building2,
  Route,
  CheckCircle2,
} from 'lucide-react';
import type { TripSearchRequest, FlexiblePreference } from '../types/travel';

interface TripSearchFormProps {
  value: TripSearchRequest;
  onChange: (next: TripSearchRequest) => void;
  onSubmit: () => void;
  loading: boolean;
}

const POPULAR_ORIGINS = ['Lisboa', 'Porto', 'Faro', 'Funchal', 'Ponta Delgada', 'Madrid'];
const POPULAR_DESTINATIONS = ['Paris', 'Roma', 'Madrid', 'Barcelona', 'Londres', 'Porto', 'Algarve', 'Tóquio', 'Nova Iorque'];
const MONTHS = [
  'Janeiro 2027',
  'Fevereiro 2027',
  'Março 2027',
  'Abril 2027 (Páscoa)',
  'Maio 2027',
  'Junho 2027',
  'Julho 2027 (Verão)',
  'Agosto 2027 (Verão)',
  'Setembro 2027',
  'Outubro 2027',
  'Novembro 2027',
  'Dezembro 2027 (Natal)',
];

function getAgeBadge(age: number): string {
  if (age < 2) return 'Bebé';
  if (age <= 11) return 'Criança';
  if (age <= 17) return 'Jovem';
  if (age <= 64) return 'Adulto';
  return 'Sénior';
}

export const TripSearchForm: React.FC<TripSearchFormProps> = ({
  value,
  onChange,
  onSubmit,
  loading,
}) => {
  const updateTravelerCount = (delta: number) => {
    const nextCount = Math.max(1, Math.min(10, value.travelers.length + delta));
    if (nextCount === value.travelers.length) return;

    if (nextCount > value.travelers.length) {
      const added = Array.from({ length: nextCount - value.travelers.length }, (_, idx) => ({
        id: `t-${Date.now()}-${idx}`,
        age: 30,
      }));
      onChange({ ...value, travelers: [...value.travelers, ...added] });
    } else {
      onChange({ ...value, travelers: value.travelers.slice(0, nextCount) });
    }
  };

  const updateTravelerAge = (id: string, age: number) => {
    const clamped = Math.max(0, Math.min(110, isNaN(age) ? 0 : age));
    onChange({
      ...value,
      travelers: value.travelers.map((t) => (t.id === id ? { ...t, age: clamped } : t)),
    });
  };

  const addCityStop = () => {
    onChange({
      ...value,
      additionalCities: [
        ...value.additionalCities,
        { id: `city-${Date.now()}`, city: '', nights: 2 },
      ],
    });
  };

  const updateCityStop = (id: string, patch: { city?: string; nights?: number }) => {
    onChange({
      ...value,
      additionalCities: value.additionalCities.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const removeCityStop = (id: string) => {
    onChange({
      ...value,
      additionalCities: value.additionalCities.filter((c) => c.id !== id),
    });
  };

  const handleStayToggle = (staySamePlace: boolean) => {
    if (!staySamePlace && value.additionalCities.length === 0) {
      onChange({
        ...value,
        staySamePlace: false,
        additionalCities: [{ id: `city-${Date.now()}`, city: 'Florença', nights: 2 }],
      });
    } else {
      onChange({ ...value, staySamePlace });
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <form className="card search-card" onSubmit={handleFormSubmit}>
      <div className="form-grid">
        {/* 1. Local de Partida e Destino */}
        <div className="form-section">
          <div className="section-header">
            <h2 className="section-title">
              <MapPin size={17} color="#d46528" />
              Local de Partida e Destino
            </h2>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="origin-input">Local de partida</label>
              <input
                id="origin-input"
                className="input"
                type="text"
                required
                placeholder="Ex: Lisboa, Porto, Faro..."
                value={value.origin}
                onChange={(e) => onChange({ ...value, origin: e.target.value })}
              />
              <div className="chip-row">
                {POPULAR_ORIGINS.slice(0, 4).map((city) => (
                  <button
                    key={city}
                    type="button"
                    className="chip"
                    onClick={() => onChange({ ...value, origin: city })}
                  >
                    {city}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label htmlFor="dest-input">Destino principal</label>
              <input
                id="dest-input"
                className="input"
                type="text"
                required
                placeholder="Ex: Paris, Roma, Tóquio..."
                value={value.mainDestination}
                onChange={(e) => onChange({ ...value, mainDestination: e.target.value })}
              />
              <div className="chip-row">
                {POPULAR_DESTINATIONS.slice(0, 4).map((city) => (
                  <button
                    key={city}
                    type="button"
                    className="chip"
                    onClick={() => onChange({ ...value, mainDestination: city })}
                  >
                    {city}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 2. Datas Específicas ou Flexíveis */}
        <div className="form-section">
          <div className="section-header">
            <h2 className="section-title">
              <Calendar size={17} color="#d46528" />
              Datas da Viagem
            </h2>

            <div className="segmented" role="tablist" aria-label="Tipo de datas">
              <button
                type="button"
                className={value.dateMode === 'specific' ? 'active' : ''}
                onClick={() => onChange({ ...value, dateMode: 'specific' })}
              >
                Datas específicas
              </button>
              <button
                type="button"
                className={value.dateMode === 'flexible' ? 'active' : ''}
                onClick={() => onChange({ ...value, dateMode: 'flexible' })}
              >
                Datas flexíveis
              </button>
            </div>
          </div>

          {value.dateMode === 'specific' ? (
            <div className="field-row">
              <div className="field">
                <label htmlFor="dep-date">Data de partida</label>
                <input
                  id="dep-date"
                  className="input"
                  type="date"
                  required
                  value={value.departureDate}
                  onChange={(e) => onChange({ ...value, departureDate: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="ret-date">Data de regresso</label>
                <input
                  id="ret-date"
                  className="input"
                  type="date"
                  required
                  min={value.departureDate}
                  value={value.returnDate}
                  onChange={(e) => onChange({ ...value, returnDate: e.target.value })}
                />
              </div>
            </div>
          ) : (
            <div className="field-row">
              <div className="field">
                <label htmlFor="flex-month">Mês ou época</label>
                <select
                  id="flex-month"
                  className="select"
                  value={value.flexibleMonth}
                  onChange={(e) => onChange({ ...value, flexibleMonth: e.target.value })}
                >
                  {MONTHS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="flex-nights">Nº de noites & preferência</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    id="flex-nights"
                    className="input"
                    type="number"
                    min={1}
                    max={30}
                    style={{ width: '82px' }}
                    value={value.flexibleNights}
                    onChange={(e) =>
                      onChange({ ...value, flexibleNights: Math.max(1, Number(e.target.value) || 1) })
                    }
                  />
                  <select
                    className="select"
                    value={value.flexiblePreference}
                    onChange={(e) =>
                      onChange({
                        ...value,
                        flexiblePreference: e.target.value as FlexiblePreference,
                      })
                    }
                  >
                    <option value="any">Qualquer dia</option>
                    <option value="midweek">Meio da semana (mais barato)</option>
                    <option value="weekend">Incluir fim de semana</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 3. Número de Pessoas e Idade de cada uma */}
        <div className="form-section full-width">
          <div className="section-header">
            <h2 className="section-title">
              <Users size={17} color="#d46528" />
              Viajantes e Idade de Cada Pessoa
            </h2>

            <div className="stepper">
              <button
                type="button"
                aria-label="Remover viajante"
                onClick={() => updateTravelerCount(-1)}
                disabled={value.travelers.length <= 1}
              >
                −
              </button>
              <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                {value.travelers.length}{' '}
                {value.travelers.length === 1 ? 'pessoa' : 'pessoas'}
              </span>
              <button
                type="button"
                aria-label="Adicionar viajante"
                onClick={() => updateTravelerCount(1)}
                disabled={value.travelers.length >= 10}
              >
                +
              </button>
            </div>
          </div>

          <div className="ages-grid">
            {value.travelers.map((traveler, index) => (
              <div key={traveler.id} className="age-box">
                <div className="age-box-top">
                  <span>Viajante {index + 1}</span>
                  <span className="age-badge">{getAgeBadge(traveler.age)}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    max={110}
                    aria-label={`Idade do viajante ${index + 1}`}
                    value={traveler.age}
                    onChange={(e) => updateTravelerAge(traveler.id, parseInt(e.target.value, 10))}
                    style={{ padding: '7px 10px' }}
                  />
                  <span style={{ fontSize: '0.8rem', color: '#516170' }}>anos</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Mesmo alojamento e mesma cidade? */}
        <div className="form-section full-width">
          <div className="section-header">
            <h2 className="section-title">
              <Building2 size={17} color="#d46528" />
              Quer ficar sempre no mesmo alojamento e na mesma cidade?
            </h2>
          </div>

          <div className="choice-grid">
            <button
              type="button"
              className={`choice-card ${value.staySamePlace ? 'selected' : ''}`}
              onClick={() => handleStayToggle(true)}
            >
              <div className="choice-card-title">
                <span>Sim, ficar sempre no mesmo local</span>
                {value.staySamePlace && <CheckCircle2 size={18} color="#112233" />}
              </div>
              <div className="choice-card-desc">
                Base única em {value.mainDestination || 'destino principal'} durante toda a estadia, sem trocas de hotel.
              </div>
            </button>

            <button
              type="button"
              className={`choice-card ${!value.staySamePlace ? 'selected' : ''}`}
              onClick={() => handleStayToggle(false)}
            >
              <div className="choice-card-title">
                <span>Não, quero adicionar outras cidades</span>
                {!value.staySamePlace && <CheckCircle2 size={18} color="#112233" />}
              </div>
              <div className="choice-card-desc">
                Roteiro multi-cidade com alojamento em cada paragem e transportes intercidades incluídos.
              </div>
            </button>
          </div>

          {!value.staySamePlace && (
            <div className="multi-city-box">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '10px',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 700, fontSize: '0.88rem' }}>
                  <Route size={16} color="#d46528" />
                  Outras cidades a adicionar ao roteiro (além de {value.mainDestination || 'destino principal'})
                </div>
                <button type="button" className="btn btn-secondary" style={{ padding: '7px 12px', fontSize: '0.82rem' }} onClick={addCityStop}>
                  <Plus size={15} />
                  Adicionar cidade
                </button>
              </div>

              {value.additionalCities.map((stop, idx) => (
                <div key={stop.id} className="city-stop-row">
                  <div className="field">
                    <label>Cidade adicional #{idx + 1}</label>
                    <input
                      className="input"
                      type="text"
                      required
                      placeholder="Ex: Florença, Veneza, Sevilha..."
                      value={stop.city}
                      onChange={(e) => updateCityStop(stop.id, { city: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Noites nesta cidade</label>
                    <input
                      className="input"
                      type="number"
                      min={1}
                      max={20}
                      value={stop.nights}
                      onChange={(e) =>
                        updateCityStop(stop.id, {
                          nights: Math.max(1, parseInt(e.target.value, 10) || 1),
                        })
                      }
                    />
                  </div>
                  <button
                    type="button"
                    className="btn-icon"
                    title="Remover cidade"
                    aria-label="Remover cidade"
                    onClick={() => removeCityStop(stop.id)}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="submit-bar">
        <span style={{ fontSize: '0.84rem', color: '#516170' }}>
          O agente de IA vai calcular <strong>3 categorias</strong> (Económica, Regular e Classe) com transportes e alojamentos.
        </span>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          <Sparkles size={18} />
          {loading ? 'O Agente IA está a planear a viagem...' : 'Encontrar Viagens com IA'}
        </button>
      </div>
    </form>
  );
};
