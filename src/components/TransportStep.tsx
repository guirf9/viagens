import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bus,
  Check,
  ExternalLink,
  Navigation,
  Plane,
  Ship,
  Sparkles,
  Train,
} from 'lucide-react';
import type {
  TransportLegGroup,
  TransportMode,
  TransportOption,
  TransportSearchResult,
  TripQuery,
} from '../types/trip';
import { addDays, diffDays, formatDatePt } from '../utils/dates';
import { SourceBanner, eur } from './shared';

const MODE_LABEL: Record<TransportMode, string> = {
  aviao: 'Avião',
  autocarro: 'Autocarro',
  comboio: 'Comboio',
  ferry: 'Ferry',
  outro: 'Outro',
};

const ModeIcon: React.FC<{ mode: TransportMode; size?: number }> = ({ mode, size = 18 }) => {
  if (mode === 'aviao') return <Plane size={size} />;
  if (mode === 'autocarro') return <Bus size={size} />;
  if (mode === 'comboio') return <Train size={size} />;
  if (mode === 'ferry') return <Ship size={size} />;
  return <Navigation size={size} />;
};

const OptionCard: React.FC<{
  opt: TransportOption;
  selected: boolean;
  cheapest: boolean;
  cheapestInMode: boolean;
  onSelect: () => void;
}> = ({ opt, selected, cheapest, cheapestInMode, onSelect }) => (
  <div
    className={`option-card ${selected ? 'selected' : ''}`}
    role="radio"
    aria-checked={selected}
    tabIndex={0}
    onClick={onSelect}
    onKeyDown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSelect();
      }
    }}
  >
    <div className="option-main">
      <div className={`mode-badge mode-${opt.mode}`}>
        <ModeIcon mode={opt.mode} size={15} />
        {MODE_LABEL[opt.mode]}
      </div>
      <div className="option-body">
        <div className="option-title">
          {opt.provider}
          {cheapest ? (
            <span className="pill pill-green">Mais barata</span>
          ) : cheapestInMode ? (
            <span className="pill pill-amber">Mais barata em {MODE_LABEL[opt.mode]}</span>
          ) : null}
        </div>
        <div className="option-times">
          <strong>{opt.departTime}</strong> {opt.from} <span className="arrow">→</span> <strong>{opt.arriveTime}</strong>{' '}
          {opt.to}
          {opt.arriveDate !== opt.date && <span className="pill pill-amber">chega a {formatDatePt(opt.arriveDate)}</span>}
        </div>
        <div className="option-meta">
          {formatDatePt(opt.date)} · {opt.durationLabel} · {opt.stopsLabel}
        </div>
        {opt.notes && <div className="option-meta">{opt.notes}</div>}
        <div className="option-links">
          <a href={opt.bookingUrl} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
            Ir direto para {opt.provider} <ExternalLink size={12} />
          </a>
          {opt.compareUrl && (
            <a href={opt.compareUrl} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
              Comparar no Google Voos <ExternalLink size={12} />
            </a>
          )}
        </div>
      </div>
    </div>
    <div className="option-price">
      <div className="price-value">
        {opt.approximate ? '~' : ''}
        {eur(opt.priceTotal)}
      </div>
      <div className="price-sub">
        total do grupo
        {opt.pricePerPerson != null ? ` (${eur(opt.pricePerPerson)}/pessoa)` : ''}
      </div>
      <div className={`radio-dot ${selected ? 'on' : ''}`} />
    </div>
  </div>
);

interface Props {
  query: TripQuery;
  result: TransportSearchResult;
  selectedByLeg: Record<number, TransportOption>;
  onSelectLeg: (legIndex: number, opt: TransportOption) => void;
  onSelectAll: (selections: Record<number, TransportOption>) => void;
  onBack: () => void;
  onContinue: () => void;
}

export const TransportStep: React.FC<Props> = ({
  query,
  result,
  selectedByLeg,
  onSelectLeg,
  onSelectAll,
  onBack,
  onContinue,
}) => {
  const [modeFilter, setModeFilter] = useState<TransportMode | 'todos'>('todos');
  const [activeLegIdx, setActiveLegIdx] = useState(0);

  const isMultiCity = result.legs.length > 2 || query.tripType === 'multicity';
  const totalGuests = Math.max(1, query.adults + query.children);

  const modes = useMemo(
    () => Array.from(new Set(result.options.map((o) => o.mode))),
    [result.options]
  );

  // Para ida e volta (2 etapas), calcula o melhor preço real por meio de transporte disponível
  const roundTripModeSummaries = useMemo(() => {
    if (isMultiCity || result.legs.length !== 2) return [];
    const allOut = [...result.legs[0].options].sort((a, b) => a.priceTotal - b.priceTotal);
    const allIn = [...result.legs[1].options].sort((a, b) => a.priceTotal - b.priceTotal);
    return modes
      .map((m) => {
        const mOuts = allOut.filter((o) => o.mode === m);
        const mIns = allIn.filter((o) => o.mode === m);
        if (mOuts.length === 0 && mIns.length === 0) return null;

        let bestOut: TransportOption | null = mOuts[0] || null;
        let bestIn: TransportOption | null = null;
        let bestSum = Infinity;

        if (mOuts.length > 0 && mIns.length > 0) {
          for (const o of mOuts) {
            const target = addDays(o.date, result.nights);
            const exact = mIns.find((i) => i.date === target && diffDays(o.arriveDate, i.date) >= 1);
            if (exact && o.priceTotal + exact.priceTotal < bestSum) {
              bestSum = o.priceTotal + exact.priceTotal;
              bestOut = o;
              bestIn = exact;
            }
          }
          if (!bestIn) {
            for (const o of mOuts) {
              const valid = mIns.find((i) => diffDays(o.arriveDate, i.date) >= 1);
              if (valid && o.priceTotal + valid.priceTotal < bestSum) {
                bestSum = o.priceTotal + valid.priceTotal;
                bestOut = o;
                bestIn = valid;
              }
            }
          }
        } else if (mIns.length > 0) {
          bestIn = mIns[0];
        }

        const roundTrip = (bestOut?.priceTotal ?? 0) + (bestIn?.priceTotal ?? 0);
        const pairNights = bestOut && bestIn ? diffDays(bestOut.arriveDate, bestIn.date) : null;
        return { mode: m, bestOut, bestIn, roundTrip, pairNights };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.roundTrip - b.roundTrip);
  }, [isMultiCity, result.legs, modes, result.nights]);

  // Seleciona automaticamente o mais barato em todas as etapas (respeitando datas válidas)
  const handleSelectCheapestAll = () => {
    const next: Record<number, TransportOption> = {};
    for (const leg of result.legs) {
      const sorted = [...leg.options].sort((a, b) => a.priceTotal - b.priceTotal);
      if (sorted.length === 0) continue;
      if (leg.legIndex === 0) {
        next[0] = sorted[0];
      } else {
        const prev = next[leg.legIndex - 1];
        if (!isMultiCity && query.dateMode === 'flexible' && prev) {
          const target = addDays(prev.date, result.nights);
          const exact = sorted.find((o) => o.date === target && diffDays(prev.arriveDate, o.date) >= 1);
          next[leg.legIndex] = exact || sorted.find((o) => diffDays(prev.arriveDate, o.date) >= 1) || sorted[0];
        } else if (prev) {
          next[leg.legIndex] = sorted.find((o) => diffDays(prev.arriveDate, o.date) >= 1) || sorted[0];
        } else {
          next[leg.legIndex] = sorted[0];
        }
      }
    }
    onSelectAll(next);
  };

  // Opções de uma etapa SEMPRE estritamente ordenadas por preço crescente
  const getLegOptions = (leg: TransportLegGroup): TransportOption[] => {
    let base = [...leg.options].sort((a, b) => a.priceTotal - b.priceTotal);
    if (!isMultiCity && leg.legIndex === 1 && query.dateMode === 'flexible' && selectedByLeg[0]) {
      const target = addDays(selectedByLeg[0].date, result.nights);
      const matching = base.filter((o) => o.date === target);
      if (matching.length > 0) base = matching;
    }
    if (modeFilter !== 'todos') {
      base = base.filter((o) => o.mode === modeFilter);
    }
    return base;
  };

  // Permite adicionar manualmente um transporte numa etapa sem tarifas automáticas (multidestino)
  const makeManualLegFallback = (leg: TransportLegGroup): TransportOption => ({
    id: `manual-leg-${leg.legIndex}`,
    legIndex: leg.legIndex,
    direction: leg.direction,
    mode: 'outro',
    provider: 'Reserva externa (link direto)',
    from: leg.from,
    to: leg.to,
    date: leg.targetDate,
    departTime: '10:00',
    arriveDate: leg.targetDate,
    arriveTime: '13:00',
    durationLabel: 'Conforme reserva',
    stopsLabel: 'Externo',
    priceTotal: 0,
    pricePerPerson: 0,
    approximate: false,
    notes: 'Use um dos links diretos acima para reservar esta etapa e continuar para o alojamento e guia PDF.',
    bookingUrl: leg.extraOperators[0]?.url || 'https://www.omio.pt/',
  });

  const selectedList = result.legs
    .map((l) => selectedByLeg[l.legIndex])
    .filter((o): o is TransportOption => Boolean(o));

  const allLegsSelected = selectedList.length === result.legs.length;

  const sequenceError = useMemo(() => {
    for (let i = 0; i < result.legs.length - 1; i++) {
      const a = selectedByLeg[i];
      const b = selectedByLeg[i + 1];
      if (a && b && diffDays(a.arriveDate, b.date) < 1) {
        return `A etapa ${i + 2} (${result.legs[i + 1].from} → ${result.legs[i + 1].to}) tem de partir pelo menos 1 noite depois da chegada da etapa ${i + 1}.`;
      }
    }
    return null;
  }, [result.legs, selectedByLeg]);

  const totalPrice = selectedList.reduce((s, o) => s + o.priceTotal, 0);

  const routeTitle = isMultiCity
    ? `${query.origin} → ${query.stops.map((s) => s.city).join(' → ')} → ${query.origin}`
    : `${query.origin} ↔ ${query.destination}`;

  const renderLegColumn = (leg: TransportLegGroup) => {
    const opts = getLegOptions(leg);
    const cheapestPrice = opts.length > 0 ? opts[0].priceTotal : Infinity;
    const cheapestByMode = new Map<TransportMode, number>();
    for (const o of opts) {
      if (!cheapestByMode.has(o.mode)) cheapestByMode.set(o.mode, o.priceTotal);
    }
    const sel = selectedByLeg[leg.legIndex];
    const waitingFlexibleOut = !isMultiCity && leg.legIndex === 1 && query.dateMode === 'flexible' && !selectedByLeg[0];

    return (
      <section key={leg.legIndex}>
        <h3 className="list-title">
          {leg.label}{' '}
          <span>
            {leg.from} → {leg.to} · {formatDatePt(leg.targetDate)}
          </span>
        </h3>
        {waitingFlexibleOut ? (
          <p className="empty">
            Escolha primeiro a ida: a volta mostra automaticamente os dias com {result.nights} noites de estadia.
          </p>
        ) : opts.length === 0 ? (
          <div className="empty">
            <p style={{ margin: '0 0 10px' }}>
              {leg.options.length === 0
                ? `Sem tarifas automáticas encontradas nesta etapa (${leg.from} → ${leg.to}) para ${formatDatePt(leg.targetDate)}.`
                : 'Sem opções para o filtro de meio de transporte escolhido.'}
            </p>
            {leg.extraOperators.length > 0 && (
              <div className="chip-row" style={{ marginBottom: '10px' }}>
                {leg.extraOperators.map((op) => (
                  <a
                    key={op.url}
                    href={op.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary"
                    style={{ padding: '6px 11px', fontSize: '0.8rem', textDecoration: 'none' }}
                  >
                    {op.title} <ExternalLink size={12} />
                  </a>
                ))}
              </div>
            )}
            {leg.options.length === 0 && (
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '7px 12px', fontSize: '0.8rem' }}
                onClick={() => onSelectLeg(leg.legIndex, makeManualLegFallback(leg))}
              >
                {sel?.id === `manual-leg-${leg.legIndex}`
                  ? '✓ Etapa marcada como reserva externa'
                  : 'Vou reservar esta etapa à parte (continuar para alojamento)'}
              </button>
            )}
          </div>
        ) : (
          <div className="option-list" role="radiogroup" aria-label={`Opções ${leg.label}`}>
            {opts.map((o) => (
              <OptionCard
                key={o.id}
                opt={o}
                selected={sel?.id === o.id}
                cheapest={o.priceTotal === cheapestPrice}
                cheapestInMode={o.priceTotal === cheapestByMode.get(o.mode)}
                onSelect={() => {
                  onSelectLeg(leg.legIndex, o);
                  if (isMultiCity && leg.legIndex + 1 < result.legs.length && !selectedByLeg[leg.legIndex + 1]) {
                    setActiveLegIdx(leg.legIndex + 1);
                  }
                }}
              />
            ))}
          </div>
        )}
      </section>
    );
  };

  const currentMultiLeg = result.legs[Math.min(activeLegIdx, result.legs.length - 1)];

  return (
    <div className="step-panel">
      <div className="step-heading">
        <h2>Transportes: {routeTitle}</h2>
        <p>
          Todas as operadoras disponíveis ordenadas por <strong>preço crescente</strong> (do mais barato para o mais caro).{' '}
          {isMultiCity
            ? `Escolha 1 transporte em cada uma das ${result.legs.length} etapas.`
            : 'Escolha uma ida e uma volta.'}
        </p>
      </div>

      <SourceBanner meta={result} />

      {/* Resumo por meio de transporte em Ida e Volta */}
      {!isMultiCity && roundTripModeSummaries.length > 0 && (
        <div className="card" style={{ padding: '16px 20px', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: '10px' }}>
            Melhor preço real por meio de transporte disponível (ida + volta)
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '10px',
            }}
          >
            {roundTripModeSummaries.map((s, idx) => {
              const isModeSelected = Boolean(
                selectedByLeg[0] &&
                  selectedByLeg[1] &&
                  selectedByLeg[0].id === s.bestOut?.id &&
                  selectedByLeg[1].id === s.bestIn?.id
              );
              return (
                <div
                  key={s.mode}
                  style={{
                    border: isModeSelected
                      ? '2px solid #112233'
                      : idx === 0
                        ? '1.5px solid #1c7c54'
                        : '1px solid #e3dcd0',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    background: isModeSelected ? '#f5f8fb' : idx === 0 ? '#eef8f3' : '#fcfbf9',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span className={`mode-badge mode-${s.mode}`}>
                      <ModeIcon mode={s.mode} size={15} />
                      {MODE_LABEL[s.mode]}
                    </span>
                    {idx === 0 && <span className="pill pill-green">Mais barato</span>}
                  </div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                    {eur(s.roundTrip)}{' '}
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#516170' }}>
                      ({eur(Math.round((s.roundTrip / totalGuests) * 100) / 100)}/pessoa)
                    </span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#516170' }}>
                    {s.bestOut?.provider || s.bestIn?.provider} · {s.bestOut?.durationLabel || s.bestIn?.durationLabel}
                    {s.pairNights != null ? ` · ${s.pairNights} ${s.pairNights === 1 ? 'noite' : 'noites'}` : ''}
                  </div>
                  {s.bestOut && s.bestIn && (
                    <button
                      type="button"
                      className={isModeSelected ? 'btn btn-primary' : 'btn btn-secondary'}
                      style={{ marginTop: 'auto', padding: '7px 10px', fontSize: '0.78rem' }}
                      onClick={() => onSelectAll({ 0: s.bestOut!, 1: s.bestIn! })}
                    >
                      {isModeSelected
                        ? `✓ ${MODE_LABEL[s.mode]} selecionado`
                        : `Selecionar ${MODE_LABEL[s.mode].toLowerCase()} mais barato`}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Barra rápida + Separadores de Etapas em Multidestino */}
      {isMultiCity && (
        <div className="card" style={{ padding: '16px 20px', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
            <div>
              <strong style={{ fontSize: '0.95rem' }}>
                Etapas da viagem ({selectedList.length}/{result.legs.length} escolhidas)
              </strong>
              <div className="hint-text" style={{ margin: '2px 0 0' }}>
                Escolha a opção mais conveniente em cada percurso ou selecione automaticamente a mais barata em todas.
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '8px 14px', fontSize: '0.83rem' }}
              onClick={handleSelectCheapestAll}
            >
              <Sparkles size={15} /> Selecionar mais barata em todas as etapas
            </button>
          </div>
          <div className="leg-tabs" role="tablist">
            {result.legs.map((leg) => {
              const sel = selectedByLeg[leg.legIndex];
              const isActive = activeLegIdx === leg.legIndex;
              return (
                <button
                  key={leg.legIndex}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`leg-tab ${isActive ? 'active' : ''} ${sel ? 'done' : ''}`}
                  onClick={() => setActiveLegIdx(leg.legIndex)}
                >
                  <span className="leg-tab-head">
                    <strong>
                      {sel ? <Check size={13} style={{ verticalAlign: '-2px' }} /> : null} Etapa {leg.legIndex + 1}
                    </strong>
                    <span className="leg-tab-date">{formatDatePt(leg.targetDate)}</span>
                  </span>
                  <span className="leg-tab-route">
                    {leg.from} → {leg.to}
                  </span>
                  <span className="leg-tab-price">
                    {sel ? `${sel.provider.split(' ')[0]} · ${eur(sel.priceTotal)}` : `${leg.options.length} opções`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {result.extraOperators && result.extraOperators.length > 0 && (
        <div className="action-bar top" style={{ marginBottom: 0 }}>
          <span className="hint-text" style={{ fontWeight: 600 }}>
            Consultar também outras operadoras nesta rota:
          </span>
          {result.extraOperators.map((op) => (
            <a
              key={op.url}
              href={op.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
              style={{ padding: '7px 12px', fontSize: '0.82rem', textDecoration: 'none' }}
            >
              {op.title} <ExternalLink size={13} />
            </a>
          ))}
        </div>
      )}

      <div className="chip-row filter-row">
        <button
          type="button"
          className={`chip ${modeFilter === 'todos' ? 'chip-active' : ''}`}
          onClick={() => setModeFilter('todos')}
        >
          Todos os meios (preço crescente)
        </button>
        {modes.map((m) => (
          <button
            key={m}
            type="button"
            className={`chip ${modeFilter === m ? 'chip-active' : ''}`}
            onClick={() => setModeFilter(m)}
          >
            {MODE_LABEL[m]}
          </button>
        ))}
      </div>

      {isMultiCity ? (
        currentMultiLeg ? renderLegColumn(currentMultiLeg) : null
      ) : (
        <div className="two-col">{result.legs.map((leg) => renderLegColumn(leg))}</div>
      )}

      {sequenceError && <p className="error-text">{sequenceError}</p>}

      <div className="action-bar sticky-bar">
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={16} /> Alterar viagem
        </button>
        <div className="action-summary">
          {allLegsSelected ? (
            <span>
              Total transportes ({selectedList.length} {selectedList.length === 1 ? 'etapa' : 'etapas'}):{' '}
              <strong>{eur(totalPrice)}</strong>
            </span>
          ) : (
            <span>
              Escolhidas {selectedList.length} de {result.legs.length} etapas para continuar
            </span>
          )}
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!allLegsSelected || Boolean(sequenceError)}
          onClick={onContinue}
        >
          Procurar alojamento <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
};
