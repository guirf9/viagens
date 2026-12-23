import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Bus, ExternalLink, Plane, Ship, Train, Navigation } from 'lucide-react';
import type { TransportMode, TransportOption, TransportSearchResult, TripQuery } from '../types/trip';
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
        <ModeIcon mode={opt.mode} />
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
  outbound: TransportOption | null;
  inbound: TransportOption | null;
  onSelectOut: (o: TransportOption) => void;
  onSelectIn: (o: TransportOption) => void;
  onBack: () => void;
  onContinue: () => void;
}

export const TransportStep: React.FC<Props> = ({
  query,
  result,
  outbound,
  inbound,
  onSelectOut,
  onSelectIn,
  onBack,
  onContinue,
}) => {
  const [modeFilter, setModeFilter] = useState<TransportMode | 'todos'>('todos');

  const modes = useMemo(
    () => Array.from(new Set(result.options.map((o) => o.mode))),
    [result.options]
  );

  // Coloca no topo a opção mais barata de CADA meio disponível (para nunca esconder avião/comboio atrás de vários autocarros)
  const prioritizeEachMode = (list: TransportOption[]): TransportOption[] => {
    const cheapestByMode: TransportOption[] = [];
    const seenModes = new Set<TransportMode>();
    const rest: TransportOption[] = [];
    for (const item of list) {
      if (!seenModes.has(item.mode)) {
        seenModes.add(item.mode);
        cheapestByMode.push(item);
      } else {
        rest.push(item);
      }
    }
    return [...cheapestByMode, ...rest];
  };

  const allOut = result.options.filter((o) => o.direction === 'ida');
  const allIn = result.options.filter((o) => o.direction === 'volta');

  const outList = useMemo(() => {
    const filtered = allOut.filter((o) => modeFilter === 'todos' || o.mode === modeFilter);
    return modeFilter === 'todos' ? prioritizeEachMode(filtered) : filtered;
  }, [allOut, modeFilter]);

  const flexible = query.dateMode === 'flexible';
  const expectedReturn = outbound ? addDays(outbound.date, result.nights) : null;
  const matchingIn = expectedReturn ? allIn.filter((o) => o.date === expectedReturn) : [];
  const inBase = flexible && outbound ? (matchingIn.length > 0 ? matchingIn : allIn) : allIn;
  const inList = useMemo(() => {
    const filtered = inBase.filter((o) => modeFilter === 'todos' || o.mode === modeFilter);
    return modeFilter === 'todos' ? prioritizeEachMode(filtered) : filtered;
  }, [inBase, modeFilter]);

  const cheapestOut = allOut.length > 0 ? Math.min(...allOut.map((o) => o.priceTotal)) : Infinity;
  const cheapestIn = allIn.length > 0 ? Math.min(...allIn.map((o) => o.priceTotal)) : Infinity;

  const cheapestOutByMode = useMemo(() => {
    const map = new Map<TransportMode, number>();
    for (const o of allOut) {
      if (!map.has(o.mode)) map.set(o.mode, o.priceTotal);
    }
    return map;
  }, [allOut]);

  const cheapestInByMode = useMemo(() => {
    const map = new Map<TransportMode, number>();
    for (const o of inBase) {
      if (!map.has(o.mode)) map.set(o.mode, o.priceTotal);
    }
    return map;
  }, [inBase]);

  // Resumo por meio de transporte disponível (sempre emparelhando ida + volta válidas com >= 1 noite, preferindo exatamente result.nights em datas flexíveis)
  const modeSummaries = useMemo(() => {
    return modes
      .map((m) => {
        const mOuts = allOut.filter((o) => o.mode === m);
        const mIns = allIn.filter((o) => o.mode === m);
        if (mOuts.length === 0 && mIns.length === 0) return null;

        let bestOut: TransportOption | null = mOuts[0] || null;
        let bestIn: TransportOption | null = null;
        let bestSum = Infinity;

        if (mOuts.length > 0 && mIns.length > 0) {
          // 1. Tenta emparelhar com o número exato de noites (em datas flexíveis ou específicas)
          for (const o of mOuts) {
            const target = addDays(o.date, result.nights);
            const exact = mIns.find((i) => i.date === target && diffDays(o.arriveDate, i.date) >= 1);
            if (exact && o.priceTotal + exact.priceTotal < bestSum) {
              bestSum = o.priceTotal + exact.priceTotal;
              bestOut = o;
              bestIn = exact;
            }
          }
          // 2. Fallback: qualquer par válido com >= 1 noite entre chegada e partida de regresso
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
  }, [modes, allOut, allIn, result.nights]);

  const nightsOk = outbound && inbound ? diffDays(outbound.arriveDate, inbound.date) >= 1 : true;
  const total = (outbound?.priceTotal ?? 0) + (inbound?.priceTotal ?? 0);

  const totalGuests = Math.max(1, query.adults + query.children);

  return (
    <div className="step-panel">
      <div className="step-heading">
        <h2>Transportes de {query.origin} para {query.destination}</h2>
        <p>
          Ordenados do mais barato para o mais caro. Escolha uma <strong>ida</strong> e uma <strong>volta</strong>.
        </p>
      </div>

      <SourceBanner meta={result} />

      {modeSummaries.length > 0 && (
        <div
          className="card"
          style={{ padding: '16px 20px', boxShadow: 'var(--shadow-sm)' }}
        >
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
            {modeSummaries.map((s, idx) => {
              const isModeSelected =
                Boolean(outbound && inbound && outbound.id === s.bestOut?.id && inbound.id === s.bestIn?.id);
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
                      onClick={() => {
                        onSelectOut(s.bestOut!);
                        onSelectIn(s.bestIn!);
                      }}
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
        <button type="button" className={`chip ${modeFilter === 'todos' ? 'chip-active' : ''}`} onClick={() => setModeFilter('todos')}>
          Todos os meios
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

      <div className="two-col">
        <section>
          <h3 className="list-title">
            Ida <span>{query.origin} → {query.destination}</span>
          </h3>
          <div className="option-list" role="radiogroup" aria-label="Opções de ida">
            {outList.length === 0 && <p className="empty">Sem opções com este filtro.</p>}
            {outList.map((o) => (
              <OptionCard
                key={o.id}
                opt={o}
                selected={outbound?.id === o.id}
                cheapest={o.priceTotal === cheapestOut}
                cheapestInMode={o.priceTotal === cheapestOutByMode.get(o.mode)}
                onSelect={() => onSelectOut(o)}
              />
            ))}
          </div>
        </section>

        <section>
          <h3 className="list-title">
            Volta <span>{query.destination} → {query.origin}</span>
          </h3>
          {flexible && !outbound ? (
            <p className="empty">Escolha primeiro a ida: a volta mostra os dias com {result.nights} noites de estadia.</p>
          ) : (
            <div className="option-list" role="radiogroup" aria-label="Opções de volta">
              {flexible && outbound && matchingIn.length === 0 && (
                <p className="hint-text">Sem voltas exatamente após {result.nights} noites; a mostrar todas as datas.</p>
              )}
              {inList.length === 0 && <p className="empty">Sem opções com este filtro.</p>}
              {inList.map((o) => (
                <OptionCard
                  key={o.id}
                  opt={o}
                  selected={inbound?.id === o.id}
                  cheapest={o.priceTotal === cheapestIn}
                  cheapestInMode={o.priceTotal === cheapestInByMode.get(o.mode)}
                  onSelect={() => onSelectIn(o)}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {!nightsOk && (
        <p className="error-text">
          A volta tem de ser pelo menos 1 noite depois da chegada. Escolha outra ida ou volta.
        </p>
      )}

      <div className="action-bar sticky-bar">
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={16} /> Alterar viagem
        </button>
        <div className="action-summary">
          {outbound && inbound ? (
            <span>
              Transporte escolhido: <strong>{eur(total)}</strong>
            </span>
          ) : (
            <span>Escolha a ida e a volta para continuar</span>
          )}
        </div>
        <button type="button" className="btn btn-primary" disabled={!outbound || !inbound || !nightsOk} onClick={onContinue}>
          Procurar alojamento <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
};
