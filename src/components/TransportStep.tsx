import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bus,
  Calendar,
  Check,
  ExternalLink,
  FileText,
  Navigation,
  Plane,
  Ship,
  SkipForward,
  Sparkles,
  Train,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { fmtTemplate } from '../i18n/translations';
import type {
  FlexibleDateWindow,
  TransportLegGroup,
  TransportMode,
  TransportOption,
  TransportSearchResult,
  TripQuery,
} from '../types/trip';
import { addDays, diffDays, toMinutes } from '../utils/dates';
import { trackPartnerClick } from '../utils/affiliateLink';
import { localizeDynamicText } from '../utils/localizeDynamic';
import { classifyQueryTravelers } from '../utils/travelers';
import { ShareTripBar } from './ShareTripBar';
import { SourceBanner } from './shared';

const ModeIcon: React.FC<{ mode: TransportMode; size?: number }> = ({ mode, size = 18 }) => {
  if (mode === 'aviao') return <Plane size={size} />;
  if (mode === 'autocarro') return <Bus size={size} />;
  if (mode === 'comboio') return <Train size={size} />;
  if (mode === 'ferry') return <Ship size={size} />;
  return <Navigation size={size} />;
};

interface Props {
  query: TripQuery;
  result: TransportSearchResult;
  selectedByLeg: Record<number, TransportOption>;
  skipLodging?: boolean;
  onSelectLeg: (legIndex: number, opt: TransportOption) => void;
  onSelectAll: (selections: Record<number, TransportOption>) => void;
  onBack: () => void;
  onContinue: () => void;
  onSkipTransport: () => void;
}

export const TransportStep: React.FC<Props> = ({
  query,
  result,
  selectedByLeg,
  skipLodging = false,
  onSelectLeg,
  onSelectAll,
  onBack,
  onContinue,
  onSkipTransport,
}) => {
  const { t, lang, formatMoney, formatDate } = useI18n();
  const [modeFilter, setModeFilter] = useState<TransportMode | 'todos'>('todos');
  const [activeLegIdx, setActiveLegIdx] = useState(0);

  const flexWindows = useMemo(
    () => (query.dateMode === 'flexible' && result.flexibleWindows ? result.flexibleWindows : []),
    [query.dateMode, result.flexibleWindows]
  );
  const [activeWindowIdx, setActiveWindowIdx] = useState<number | null>(() =>
    query.dateMode === 'flexible' && result.flexibleWindows && result.flexibleWindows.length > 0 ? 0 : null
  );

  useEffect(() => {
    setActiveWindowIdx(
      query.dateMode === 'flexible' && result.flexibleWindows && result.flexibleWindows.length > 0 ? 0 : null
    );
  }, [result, query.dateMode]);

  const activeWindow: FlexibleDateWindow | null =
    activeWindowIdx != null && flexWindows[activeWindowIdx] ? flexWindows[activeWindowIdx] : null;

  const modeLabel: Record<TransportMode, string> = {
    aviao: t.modeAviao,
    autocarro: t.modeAutocarro,
    comboio: t.modeComboio,
    ferry: t.modeFerry,
    outro: t.modeOutro,
  };

  const isOneWay = query.tripType === 'oneway' || result.legs.length === 1;
  const isMultiCity = !isOneWay && (result.legs.length > 2 || query.tripType === 'multicity');
  const allowSameDayReturn = !isOneWay && !isMultiCity && result.nights === 0;
  const tb = useMemo(() => classifyQueryTravelers(query), [query]);
  const totalGuests = tb.seatedPax;
  const hasInfants = tb.infants > 0;
  const infantGroupSubLabel = `${tb.seatedPax} ${tb.seatedPax === 1 ? t.seatShortSingular : t.seatShortPlural} + ${tb.infants} ${tb.infants === 1 ? t.infantShortSingular : t.infantShortPlural}`;

  const isCrossMonthFlex =
    !isMultiCity &&
    !isOneWay &&
    query.dateMode === 'flexible' &&
    Boolean(query.flexibleReturnMonth && query.flexibleReturnMonth !== query.flexibleMonth);
  const enforceExactNights =
    !isMultiCity &&
    !isOneWay &&
    query.dateMode === 'flexible' &&
    (flexWindows.length === 0 || flexWindows.some((w) => w.nights === result.nights));
  const flexMonthHeadingLabel = isCrossMonthFlex
    ? `${query.flexibleMonth} → ${query.flexibleReturnMonth}`
    : query.flexibleMonth || (flexWindows[0] ? formatDate(flexWindows[0].departureDate) : '');

  const isPairChronologicallyValid = (outOpt: TransportOption, inOpt: TransportOption): boolean => {
    const d = diffDays(outOpt.arriveDate, inOpt.date);
    if (d >= 1) return true;
    if (allowSameDayReturn && d === 0 && outOpt.arriveDate === outOpt.date) {
      return toMinutes(inOpt.departTime) >= toMinutes(outOpt.arriveTime) + 60;
    }
    return false;
  };

  // Datas de ida que possuem pelo menos uma volta válida com exatamente `result.nights` noites
  const validFlexOutDates = useMemo(() => {
    const out = new Set<string>();
    if (!enforceExactNights || result.legs.length !== 2) return out;
    const outs = result.legs[0].options;
    const insByDate = new Map<string, TransportOption[]>();
    for (const i of result.legs[1].options) {
      const list = insByDate.get(i.date) || [];
      list.push(i);
      insByDate.set(i.date, list);
    }
    for (const o of outs) {
      const target = addDays(o.date, result.nights);
      const candidates = insByDate.get(target);
      if (candidates && candidates.some((i) => isPairChronologicallyValid(o, i))) {
        out.add(o.date);
      }
    }
    return out;
  }, [enforceExactNights, result.legs, result.nights, allowSameDayReturn]);

  const scopedLegOptions = (leg: TransportLegGroup): TransportOption[] => {
    let base = [...leg.options].sort((a, b) => a.priceTotal - b.priceTotal);
    if (!isMultiCity && activeWindow) {
      if (leg.legIndex === 0) {
        const onDate = base.filter((o) => o.date === activeWindow.departureDate);
        if (onDate.length > 0) base = onDate;
      } else if (leg.legIndex === 1 && activeWindow.returnDate) {
        const onDate = base.filter((o) => o.date === activeWindow.returnDate);
        if (onDate.length > 0) base = onDate;
      }
    }
    return base;
  };

  const modes = useMemo(() => {
    const pool =
      !isMultiCity && activeWindow
        ? result.legs.flatMap((leg) => scopedLegOptions(leg))
        : result.options;
    return Array.from(new Set(pool.map((o) => o.mode)));
  }, [result.options, result.legs, isMultiCity, activeWindow]);

  // Resumo por meio de transporte para Ida e Volta OU Apenas Ida (alinhado com a janela flexível ativa)
  const modeSummaries = useMemo(() => {
    if (isMultiCity) return [];
    if (isOneWay && result.legs[0]) {
      const sorted = scopedLegOptions(result.legs[0]);
      return modes
        .map((m) => {
          const bestOut = sorted.find((o) => o.mode === m) || null;
          if (!bestOut) return null;
          return {
            mode: m,
            bestOut,
            bestIn: null as TransportOption | null,
            totalPrice: bestOut.priceTotal,
            pairNights: null as number | null,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .sort((a, b) => a.totalPrice - b.totalPrice);
    }

    if (result.legs.length !== 2) return [];
    const allOut = scopedLegOptions(result.legs[0]);
    const allIn = scopedLegOptions(result.legs[1]);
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
            const target = activeWindow?.returnDate || addDays(o.date, result.nights);
            const exact = mIns.find((i) => i.date === target && isPairChronologicallyValid(o, i));
            if (exact && o.priceTotal + exact.priceTotal < bestSum) {
              bestSum = o.priceTotal + exact.priceTotal;
              bestOut = o;
              bestIn = exact;
            }
          }
          if (!bestIn && !enforceExactNights) {
            for (const o of mOuts) {
              const valid = mIns.find((i) => isPairChronologicallyValid(o, i));
              if (valid && o.priceTotal + valid.priceTotal < bestSum) {
                bestSum = o.priceTotal + valid.priceTotal;
                bestOut = o;
                bestIn = valid;
              }
            }
          }
          if (!bestIn && enforceExactNights) return null;
        } else if (mIns.length > 0) {
          if (enforceExactNights) return null;
          bestIn = mIns[0];
        } else if (enforceExactNights) {
          return null;
        }

        const totalPrice = (bestOut?.priceTotal ?? 0) + (bestIn?.priceTotal ?? 0);
        const pairNights = bestOut && bestIn ? diffDays(bestOut.date, bestIn.date) : null;
        return { mode: m, bestOut, bestIn, totalPrice, pairNights };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.totalPrice - b.totalPrice);
  }, [isMultiCity, isOneWay, result.legs, modes, result.nights, activeWindow, allowSameDayReturn, enforceExactNights]);

  const selectWindowBestOptions = (win: FlexibleDateWindow) => {
    const next: Record<number, TransportOption> = {};
    for (const leg of result.legs) {
      const targetId = win.bestOptionIds[leg.legIndex];
      const byId = targetId ? leg.options.find((o) => o.id === targetId) : undefined;
      if (byId) {
        next[leg.legIndex] = byId;
      } else {
        const expectedDate = leg.legIndex === 0 ? win.departureDate : win.returnDate;
        const onDate = expectedDate
          ? leg.options.filter((o) => o.date === expectedDate).sort((a, b) => a.priceTotal - b.priceTotal)
          : [];
        if (onDate[0]) next[leg.legIndex] = onDate[0];
      }
    }
    if (Object.keys(next).length > 0) {
      onSelectAll(next);
    }
  };

  const handleSelectFlexibleWindow = (idx: number) => {
    if (isMultiCity) return;
    setActiveWindowIdx(idx);
    setModeFilter('todos');
    const win = flexWindows[idx];
    if (!win) return;
    // Se já tinha seleção de outra data, limpa para não misturar datas incompatíveis
    const curOut = selectedByLeg[0];
    const curIn = selectedByLeg[1];
    const mismatchOut = curOut && curOut.date !== win.departureDate;
    const mismatchIn = curIn && win.returnDate && curIn.date !== win.returnDate;
    if (mismatchOut || mismatchIn) {
      onSelectAll({});
    }
  };

  const isWindowBestSelected = (win: FlexibleDateWindow): boolean => {
    const entries = Object.entries(win.bestOptionIds);
    if (entries.length === 0) return false;
    return entries.every(([legStr, optId]) => selectedByLeg[Number(legStr)]?.id === optId);
  };

  const handleSelectCheapestAll = () => {
    if (!isMultiCity && !isOneWay && enforceExactNights && result.legs.length === 2) {
      const outs = scopedLegOptions(result.legs[0]);
      const ins = scopedLegOptions(result.legs[1]);
      let bestPair: [TransportOption, TransportOption] | null = null;
      let bestSum = Infinity;
      for (const o of outs) {
        const target = activeWindow?.returnDate || addDays(o.date, result.nights);
        const exact = ins.find((i) => i.date === target && isPairChronologicallyValid(o, i));
        if (exact && o.priceTotal + exact.priceTotal < bestSum) {
          bestSum = o.priceTotal + exact.priceTotal;
          bestPair = [o, exact];
        }
      }
      if (bestPair) {
        onSelectAll({ 0: bestPair[0], 1: bestPair[1] });
        return;
      }
    }
    const next: Record<number, TransportOption> = {};
    for (const leg of result.legs) {
      const sorted = scopedLegOptions(leg);
      if (sorted.length === 0) continue;
      if (leg.legIndex === 0) {
        next[0] = sorted[0];
      } else {
        const prev = next[leg.legIndex - 1];
        if (!isMultiCity && !isOneWay && query.dateMode === 'flexible' && prev) {
          const target = activeWindow?.returnDate || addDays(prev.date, result.nights);
          const exact = sorted.find((o) => o.date === target && isPairChronologicallyValid(prev, o));
          next[leg.legIndex] = exact || sorted.find((o) => isPairChronologicallyValid(prev, o)) || sorted[0];
        } else if (prev) {
          next[leg.legIndex] = sorted.find((o) => isPairChronologicallyValid(prev, o)) || sorted[0];
        } else {
          next[leg.legIndex] = sorted[0];
        }
      }
    }
    onSelectAll(next);
  };

  const getLegOptions = (leg: TransportLegGroup): TransportOption[] => {
    let base = scopedLegOptions(leg);
    if (!isMultiCity && !isOneWay && !activeWindow && query.dateMode === 'flexible' && enforceExactNights) {
      if (leg.legIndex === 0 && validFlexOutDates.size > 0) {
        base = base.filter((o) => validFlexOutDates.has(o.date));
      } else if (leg.legIndex === 1 && selectedByLeg[0]) {
        const target = addDays(selectedByLeg[0].date, result.nights);
        base = base.filter((o) => o.date === target && isPairChronologicallyValid(selectedByLeg[0], o));
      }
    }
    if (modeFilter !== 'todos') {
      base = base.filter((o) => o.mode === modeFilter);
    }
    return base;
  };

  const makeManualLegFallback = (leg: TransportLegGroup): TransportOption => ({
    id: `manual-leg-${leg.legIndex}`,
    legIndex: leg.legIndex,
    direction: leg.direction,
    mode: 'outro',
    provider: t.externalBooking,
    from: leg.from,
    to: leg.to,
    date: leg.targetDate,
    departTime: '10:00',
    arriveDate: leg.targetDate,
    arriveTime: '13:00',
    durationLabel: '—',
    stopsLabel: '—',
    priceTotal: 0,
    pricePerPerson: 0,
    approximate: false,
    bookingUrl: leg.extraOperators[0]?.url || 'https://www.omio.pt/',
  });

  const selectedList = result.legs
    .map((l) => selectedByLeg[l.legIndex])
    .filter((o): o is TransportOption => Boolean(o));

  const allLegsSelected = selectedList.length === result.legs.length;

  const sequenceError = useMemo(() => {
    if (isOneWay) return null;
    const afterWord =
      lang === 'pt'
        ? 'após'
        : lang === 'es'
          ? 'después de'
          : lang === 'fr'
            ? 'après'
            : lang === 'de'
              ? 'nach'
              : 'after';
    for (let i = 0; i < result.legs.length - 1; i++) {
      const a = selectedByLeg[i];
      const b = selectedByLeg[i + 1];
      if (!a || !b) continue;
      if (allowSameDayReturn && result.legs.length === 2) {
        if (!isPairChronologicallyValid(a, b)) {
          return `${t.stageWord} 2 (${result.legs[1].from} → ${result.legs[1].to}) ≥ 1h ${afterWord} ${a.arriveTime}.`;
        }
      } else if (diffDays(a.arriveDate, b.date) < 1) {
        return `${t.stageWord} ${i + 2} (${result.legs[i + 1].from} → ${result.legs[i + 1].to}) ≥ 1 ${t.nightSingular} ${afterWord} ${t.stageWord} ${i + 1}.`;
      }
    }
    return null;
  }, [isOneWay, result.legs, selectedByLeg, t, lang, allowSameDayReturn]);

  const totalPrice = selectedList.reduce((s, o) => s + o.priceTotal, 0);

  const routeTitle = isMultiCity
    ? `${query.origin} → ${query.stops.map((s) => s.city).join(' → ')} → ${query.origin}`
    : isOneWay
      ? `${query.origin} → ${query.destination}`
      : `${query.origin} ↔ ${query.destination}`;

  const renderLegColumn = (leg: TransportLegGroup) => {
    const opts = getLegOptions(leg);
    const cheapestPrice = opts.length > 0 ? opts[0].priceTotal : Infinity;
    const cheapestByMode = new Map<TransportMode, number>();
    for (const o of opts) {
      if (!cheapestByMode.has(o.mode)) cheapestByMode.set(o.mode, o.priceTotal);
    }
    const sel = selectedByLeg[leg.legIndex];
    const waitingFlexibleOut =
      !isMultiCity &&
      !isOneWay &&
      !activeWindow &&
      leg.legIndex === 1 &&
      query.dateMode === 'flexible' &&
      !selectedByLeg[0];
    const displayLegDate =
      !isMultiCity && activeWindow
        ? leg.legIndex === 0
          ? activeWindow.departureDate
          : activeWindow.returnDate || leg.targetDate
        : leg.targetDate;

    return (
      <section key={leg.legIndex}>
        <h3 className="list-title">
          {localizeDynamicText(leg.label, lang)}{' '}
          <span>
            {leg.from} → {leg.to} · {formatDate(displayLegDate)}
          </span>
        </h3>
        {waitingFlexibleOut ? (
          <p className="empty">{fmtTemplate(t.waitFlexibleOut, { n: result.nights })}</p>
        ) : opts.length === 0 ? (
          <div className="empty">
            <p style={{ margin: '0 0 10px' }}>
              {leg.options.length === 0
                ? fmtTemplate(t.noAutoFares, {
                    from: leg.from,
                    to: leg.to,
                    date: formatDate(leg.targetDate),
                  })
                : t.noOptionsFilter}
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
                    {localizeDynamicText(op.title, lang)} <ExternalLink size={12} />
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
                {sel?.id === `manual-leg-${leg.legIndex}` ? t.bookedExternalDone : t.bookExternalBtn}
              </button>
            )}
          </div>
        ) : (
          <div className="option-list" role="radiogroup" aria-label={leg.label}>
            {opts.map((o) => {
              const selected = sel?.id === o.id;
              const cheapest = o.priceTotal === cheapestPrice;
              const cheapestInMode = o.priceTotal === cheapestByMode.get(o.mode);
              return (
                <div
                  key={o.id}
                  className={`option-card ${selected ? 'selected' : ''}`}
                  role="radio"
                  aria-checked={selected}
                  tabIndex={0}
                  onClick={() => {
                    onSelectLeg(leg.legIndex, o);
                    if (isMultiCity && leg.legIndex + 1 < result.legs.length && !selectedByLeg[leg.legIndex + 1]) {
                      setActiveLegIdx(leg.legIndex + 1);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectLeg(leg.legIndex, o);
                    }
                  }}
                >
                  <div className="option-main">
                    <div className={`mode-badge mode-${o.mode}`}>
                      <ModeIcon mode={o.mode} size={15} />
                      {modeLabel[o.mode]}
                    </div>
                    <div className="option-body">
                      <div className="option-title">
                        {localizeDynamicText(o.provider, lang)}
                        {cheapest ? (
                          <span className="pill pill-green">{t.cheapest}</span>
                        ) : cheapestInMode ? (
                          <span className="pill pill-amber">
                            {fmtTemplate(t.cheapestInMode, { mode: modeLabel[o.mode] })}
                          </span>
                        ) : null}
                      </div>
                      <div className="option-times">
                        <strong>{o.departTime}</strong> {o.from} <span className="arrow">→</span>{' '}
                        <strong>{o.arriveTime}</strong> {o.to}
                        {o.arriveDate !== o.date && (
                          <span className="pill pill-amber">
                            {t.arrivesOn} {formatDate(o.arriveDate)}
                          </span>
                        )}
                      </div>
                      <div className="option-meta">
                        {formatDate(o.date)} · {o.durationLabel} · {localizeDynamicText(o.stopsLabel, lang)}
                      </div>
                      {o.segments && o.segments.length >= 2 && (
                        <div className="segments-box">
                          {o.segments.map((seg, sIdx) => (
                            <div key={`${o.id}-seg-${sIdx}`} className="segment-row">
                              <div className="segment-info">
                                <span className="segment-tag">
                                  {sIdx + 1} · {localizeDynamicText(seg.provider, lang)}
                                  {seg.flightNumber ? ` ${seg.flightNumber}` : ''}
                                </span>
                                <span>
                                  <strong>{seg.departTime}</strong> {seg.from} → <strong>{seg.arriveTime}</strong>{' '}
                                  {seg.to}
                                  {seg.date !== o.date ? ` (${formatDate(seg.date)})` : ''}
                                </span>
                              </div>
                              {seg.priceTotal > 0 && (
                                <div className="segment-right">
                                  <span className="segment-price">{formatMoney(seg.priceTotal)}</span>
                                  <a
                                    href={seg.bookingUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      trackPartnerClick({
                                        url: seg.bookingUrl,
                                        partner: seg.provider,
                                        category: 'transport',
                                        city: seg.to,
                                        lang,
                                      });
                                    }}
                                  >
                                    {t.bookLink} {sIdx + 1} <ExternalLink size={11} />
                                  </a>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                      {o.notes && <div className="option-meta">{localizeDynamicText(o.notes, lang)}</div>}
                      <div className="option-links">
                        {o.segments && o.segments.length >= 2 && o.segments.some((s) => s.priceTotal > 0) ? (
                          o.segments.map((seg, sIdx) => (
                            <a
                              key={`${o.id}-lnk-${sIdx}`}
                              href={seg.bookingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => {
                                e.stopPropagation();
                                trackPartnerClick({
                                  url: seg.bookingUrl,
                                  partner: seg.provider,
                                  category: 'transport',
                                  city: seg.to,
                                  lang,
                                });
                              }}
                            >
                              {t.goDirectTo} {localizeDynamicText(seg.provider, lang)} ({sIdx + 1}/{o.segments!.length}) <ExternalLink size={12} />
                            </a>
                          ))
                        ) : (
                          <a
                            href={o.bookingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                              e.stopPropagation();
                              trackPartnerClick({
                                url: o.bookingUrl,
                                partner: o.provider,
                                category: 'transport',
                                city: o.to,
                                lang,
                              });
                            }}
                          >
                            {t.goDirectTo} {localizeDynamicText(o.provider, lang)} <ExternalLink size={12} />
                          </a>
                        )}
                        {o.compareUrl && (
                          <a
                            href={o.compareUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {t.compareGoogleFlights} <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="option-price">
                    <div className="price-value">
                      {o.approximate ? '~' : ''}
                      {formatMoney(o.priceTotal)}
                    </div>
                    <div className="price-sub">
                      {t.groupTotal}
                      {hasInfants
                        ? ` (${infantGroupSubLabel})`
                        : o.pricePerPerson != null
                          ? ` (${formatMoney(o.pricePerPerson)}${t.perPerson})`
                          : ''}
                    </div>
                    <div className={`radio-dot ${selected ? 'on' : ''}`} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  };

  const currentMultiLeg = result.legs[Math.min(activeLegIdx, result.legs.length - 1)];

  return (
    <div className="step-panel">
      <div className="step-heading step-heading-row">
        <div>
          <h2>
            {t.transportsHeading}: {routeTitle}
          </h2>
          <p>
            {isMultiCity
              ? fmtTemplate(t.transportsSubMulticity, { n: result.legs.length })
              : isOneWay
                ? t.transportsSubOneway
                : t.transportsSubRoundtrip}
          </p>
        </div>
        <ShareTripBar
          query={query}
          routeLabel={routeTitle}
          priceLabel={
            totalPrice > 0
              ? formatMoney(totalPrice)
              : modeSummaries[0]
                ? formatMoney(modeSummaries[0].totalPrice)
                : null
          }
          compact
        />
      </div>

      <SourceBanner meta={result} />

      {flexWindows.length > 0 && (
        <section className="card flex-calc-card" aria-label={t.flexibleDates}>
          <div className="flex-calc-head">
            <div>
              <div className="flex-calc-title">
                <Calendar size={16} color="#1c7c54" />
                <strong>
                  {fmtTemplate(t.flexBestDatesTitle, {
                    month: flexMonthHeadingLabel,
                    nights: `${result.nights} ${result.nights === 1 ? t.nightSingular : t.nightPlural}`,
                  })}
                </strong>
              </div>
              <p className="flex-calc-sub">
                {fmtTemplate(isMultiCity ? t.flexBestDatesMultiSub : t.flexBestDatesSub, {
                  month: flexMonthHeadingLabel,
                  nights: `${result.nights} ${result.nights === 1 ? t.nightSingular : t.nightPlural}`,
                })}
              </p>
            </div>
            {!isMultiCity && (
              <div className="flex-calc-actions">
                {activeWindow && (
                  <button
                    type="button"
                    className={isWindowBestSelected(activeWindow) ? 'btn btn-primary' : 'btn btn-secondary'}
                    style={{ padding: '7px 12px', fontSize: '0.8rem' }}
                    onClick={() => selectWindowBestOptions(activeWindow)}
                  >
                    <Sparkles size={14} />{' '}
                    {isWindowBestSelected(activeWindow) ? t.flexSelectedBestPair : t.flexSelectBestPair}
                  </button>
                )}
                <button
                  type="button"
                  className="chip"
                  onClick={() => {
                    setActiveWindowIdx((cur) => (cur == null ? 0 : null));
                    setModeFilter('todos');
                  }}
                >
                  {activeWindow ? t.flexShowAllDates : t.flexBackToBestDates}
                </button>
              </div>
            )}
          </div>

          <div className="flex-window-grid" role="tablist" aria-label={t.flexibleDates}>
            {flexWindows.map((win, idx) => {
              const isSelectedWin = isMultiCity ? idx === 0 : activeWindowIdx === idx;
              const isOverallCheapest = idx === 0;
              const dateRangeText = win.returnDate
                ? `${formatDate(win.departureDate)} → ${formatDate(win.returnDate)}`
                : formatDate(win.departureDate);
              return (
                <button
                  key={`${win.departureDate}-${win.returnDate || 'ow'}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelectedWin}
                  disabled={isMultiCity && idx > 0}
                  className={`flex-window-btn ${isSelectedWin ? 'is-active' : ''} ${isOverallCheapest ? 'is-cheapest' : ''}`}
                  onClick={() => handleSelectFlexibleWindow(idx)}
                >
                  <div className="flex-window-top">
                    <span className={`pill ${isOverallCheapest ? 'pill-green' : 'pill-amber'}`}>
                      {isOverallCheapest ? `#1 · ${t.cheapest}` : `#${idx + 1}`}
                    </span>
                    <span className={`mode-badge mode-${win.cheapestMode}`} style={{ padding: '2px 7px', fontSize: '0.7rem' }}>
                      <ModeIcon mode={win.cheapestMode} size={12} />
                      {modeLabel[win.cheapestMode]}
                    </span>
                  </div>
                  <div className="flex-window-dates">
                    {dateRangeText}
                    {win.returnDate
                      ? ` · ${win.nights} ${win.nights === 1 ? t.nightSingular : t.nightPlural}`
                      : ''}
                  </div>
                  <div className="flex-window-price-row">
                    <strong>{formatMoney(win.minTotalPrice)}</strong>
                    <span>
                      {hasInfants
                        ? `(${infantGroupSubLabel})`
                        : `(${formatMoney(win.minPricePerPerson)}${t.perPerson})`}
                    </span>
                  </div>
                  <div className="flex-window-meta">
                    {localizeDynamicText(win.cheapestProvider, lang)}
                  </div>
                </button>
              );
            })}
          </div>

          {!isMultiCity && activeWindow && (
            <div className="flex-active-strip">
              <Check size={14} color="#1c7c54" />
              <span>
                {fmtTemplate(t.flexShowingWindow, {
                  range: activeWindow.returnDate
                    ? `${formatDate(activeWindow.departureDate)} → ${formatDate(activeWindow.returnDate)} (${activeWindow.nights} ${activeWindow.nights === 1 ? t.nightSingular : t.nightPlural})`
                    : formatDate(activeWindow.departureDate),
                })}
              </span>
            </div>
          )}
        </section>
      )}

      {!isMultiCity && modeSummaries.length > 0 && (
        <div className="card" style={{ padding: '16px 20px', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: '10px' }}>
            {isOneWay ? t.bestPriceByModeOneway : t.bestPriceByMode}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '10px',
            }}
          >
            {modeSummaries.map((s, idx) => {
              const isModeSelected = isOneWay
                ? Boolean(selectedByLeg[0] && selectedByLeg[0].id === s.bestOut?.id)
                : Boolean(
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
                      ? '2px solid #0f2440'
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
                      {modeLabel[s.mode]}
                    </span>
                    {idx === 0 && <span className="pill pill-green">{t.cheapest}</span>}
                  </div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                    {formatMoney(s.totalPrice)}{' '}
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#516170' }}>
                      {hasInfants
                        ? `(${infantGroupSubLabel})`
                        : `(${formatMoney(Math.round((s.totalPrice / totalGuests) * 100) / 100)}${t.perPerson})`}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#516170' }}>
                    {localizeDynamicText(s.bestOut?.provider || s.bestIn?.provider, lang)} ·{' '}
                    {s.bestOut?.durationLabel || s.bestIn?.durationLabel}
                    {s.pairNights != null
                      ? ` · ${s.pairNights} ${s.pairNights === 1 ? t.nightSingular : t.nightPlural}`
                      : ''}
                  </div>
                  {s.bestOut && (isOneWay || s.bestIn) && (
                    <button
                      type="button"
                      className={isModeSelected ? 'btn btn-primary' : 'btn btn-secondary'}
                      style={{ marginTop: 'auto', padding: '7px 10px', fontSize: '0.78rem' }}
                      onClick={() =>
                        isOneWay
                          ? onSelectAll({ 0: s.bestOut! })
                          : onSelectAll({ 0: s.bestOut!, 1: s.bestIn! })
                      }
                    >
                      {isModeSelected
                        ? fmtTemplate(t.selectedMode, { mode: modeLabel[s.mode] })
                        : fmtTemplate(t.selectCheapestMode, { mode: modeLabel[s.mode].toLowerCase() })}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isMultiCity && (
        <div className="card" style={{ padding: '16px 20px', boxShadow: 'var(--shadow-sm)' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
              marginBottom: '12px',
            }}
          >
            <div>
              <strong style={{ fontSize: '0.95rem' }}>
                {fmtTemplate(t.stagesTitle, { done: selectedList.length, total: result.legs.length })}
              </strong>
              <div className="hint-text" style={{ margin: '2px 0 0' }}>
                {t.stagesHint}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '8px 14px', fontSize: '0.83rem' }}
              onClick={handleSelectCheapestAll}
            >
              <Sparkles size={15} /> {t.selectCheapestAll}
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
                      {sel ? <Check size={13} style={{ verticalAlign: '-2px' }} /> : null} {t.stageWord}{' '}
                      {leg.legIndex + 1}
                    </strong>
                    <span className="leg-tab-date">{formatDate(leg.targetDate)}</span>
                  </span>
                  <span className="leg-tab-route">
                    {leg.from} → {leg.to}
                  </span>
                  <span className="leg-tab-price">
                    {sel
                      ? `${sel.provider.split(' ')[0]} · ${formatMoney(sel.priceTotal)}`
                      : fmtTemplate(t.optionsCount, { n: leg.options.length })}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="skip-step-banner">
        <div className="skip-step-copy">
          <SkipForward size={16} color="#0cafd5" />
          <span>{t.continueWithoutTransportHint}</span>
        </div>
        <button type="button" className="btn btn-secondary skip-step-btn" onClick={onSkipTransport}>
          {t.continueWithoutTransport} <ArrowRight size={14} />
        </button>
      </div>

      {result.extraOperators && result.extraOperators.length > 0 && (
        <div className="action-bar top" style={{ marginBottom: 0 }}>
          <span className="hint-text" style={{ fontWeight: 600 }}>
            {t.otherOperators}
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
              {localizeDynamicText(op.title, lang)} <ExternalLink size={13} />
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
          {t.allModesAscending}
        </button>
        {modes.map((m) => (
          <button
            key={m}
            type="button"
            className={`chip ${modeFilter === m ? 'chip-active' : ''}`}
            onClick={() => setModeFilter(m)}
          >
            {modeLabel[m]}
          </button>
        ))}
      </div>

      {isMultiCity ? (
        currentMultiLeg ? renderLegColumn(currentMultiLeg) : null
      ) : isOneWay ? (
        <div>{renderLegColumn(result.legs[0])}</div>
      ) : (
        <div className="two-col">{result.legs.map((leg) => renderLegColumn(leg))}</div>
      )}

      {sequenceError && <p className="error-text">{sequenceError}</p>}

      <div className="action-bar sticky-bar">
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={16} /> {t.changeTrip}
        </button>
        <div className="action-summary">
          {allLegsSelected ? (
            <span>
              {t.transportsTotal}: <strong>{formatMoney(totalPrice)}</strong>
            </span>
          ) : isOneWay ? (
            <span>{t.chooseOutboundToContinue}</span>
          ) : (
            <span>
              {fmtTemplate(t.chooseStagesToContinue, {
                done: selectedList.length,
                total: result.legs.length,
              })}
            </span>
          )}
        </div>
        <div className="action-bar-buttons">
          <button
            type="button"
            className="btn btn-secondary skip-action-btn"
            onClick={onSkipTransport}
          >
            <SkipForward size={15} /> {t.continueWithoutTransport}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!allLegsSelected || Boolean(sequenceError)}
            onClick={onContinue}
          >
            {skipLodging ? (
              <>
                <FileText size={16} /> {t.skipLodgingGuideBtn}
              </>
            ) : (
              <>
                {t.searchLodgingBtn} <ArrowRight size={16} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
