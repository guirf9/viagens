import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  Globe,
  MapPin,
  Minus,
  Plus,
  Route,
  Search,
  SkipForward,
  Trash2,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { MONTH_NAMES_BY_LANG, fmtTemplate } from '../i18n/translations';
import type { AppLanguage, TripQuery, TripStop, TripType } from '../types/trip';
import { addDays, diffDays, resolveFlexibleMonthBounds, todayStr } from '../utils/dates';
import { localizeCityName } from '../utils/localizeDynamic';
import { normalizeChildAges } from '../utils/travelers';
import { PlaceAutocompleteInput } from './PlaceAutocompleteInput';

const QUICK_DESTINATIONS = ['Porto', 'Leiria', 'Funchal', 'Madrid', 'Barcelona', 'Paris', 'Londres', 'Roma'];

export function upcomingMonths(lang: AppLanguage = 'pt', count = 12): string[] {
  const names = MONTH_NAMES_BY_LANG[lang] || MONTH_NAMES_BY_LANG.pt;
  const now = new Date();
  const out: string[] = [];
  for (let i = 1; i <= count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    out.push(`${names[d.getMonth()]} ${d.getFullYear()}`);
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

export function defaultQuery(lang: AppLanguage = 'pt'): TripQuery {
  const dep = addDays(todayStr(), 45);
  const defaultMonth = upcomingMonths(lang)[1];
  return {
    tripType: 'roundtrip',
    origin: localizeCityName('Lisboa', lang),
    destination: '',
    stops: [makeStop('Madrid', 3), makeStop('Barcelona', 3)],
    dateMode: 'specific',
    departureDate: dep,
    returnDate: addDays(dep, 4),
    flexibleMonth: defaultMonth,
    flexibleReturnMonth: defaultMonth,
    flexibleNights: 4,
    stayNights: 3,
    adults: 2,
    children: 0,
    childAges: [],
  };
}

interface Props {
  value: TripQuery;
  onChange: (q: TripQuery) => void;
  onSubmit: (submittedQuery?: TripQuery) => void;
  onSkipTransport?: (submittedQuery?: TripQuery) => void;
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
      <button type="button" aria-label={`- ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Minus size={16} />
      </button>
      <strong>{value}</strong>
      <button type="button" aria-label={`+ ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Plus size={16} />
      </button>
    </div>
  </div>
);

export const SearchStep: React.FC<Props> = ({ value, onChange, onSubmit, onSkipTransport, loading }) => {
  const { t, lang, formatDate } = useI18n();
  const [swapping, setSwapping] = useState(false);
  const tomorrow = addDays(todayStr(), 1);
  const set = (patch: Partial<TripQuery>) => onChange({ ...value, ...patch });

  const allMonthOptions = upcomingMonths(lang, 14);
  const monthOptions = allMonthOptions.slice(0, 12);
  const effectiveFlexibleMonth = monthOptions.includes(value.flexibleMonth)
    ? value.flexibleMonth
    : monthOptions[1] || monthOptions[0];
  const depMonthIdx = Math.max(0, allMonthOptions.indexOf(effectiveFlexibleMonth));
  const returnMonthOptions = allMonthOptions.slice(depMonthIdx);
  const effectiveReturnMonth =
    value.flexibleReturnMonth && returnMonthOptions.includes(value.flexibleReturnMonth)
      ? value.flexibleReturnMonth
      : effectiveFlexibleMonth;
  const isCrossMonthFlex =
    value.dateMode === 'flexible' &&
    value.tripType === 'roundtrip' &&
    effectiveReturnMonth !== effectiveFlexibleMonth;

  const switchTripType = (tripType: TripType) => {
    if (tripType === value.tripType) return;
    if (tripType === 'multicity') {
      const existing = value.stops.length >= 2 ? value.stops : [makeStop('', 3), makeStop('', 3)];
      const updatedStops = existing.map((s, idx) =>
        idx === 0 && !s.city.trim() && value.destination.trim()
          ? { ...s, city: value.destination.trim() }
          : s
      );
      set({ tripType: 'multicity', stops: updatedStops, exploreAll: false });
    } else if (tripType === 'oneway') {
      const firstStopCity = value.tripType === 'multicity' ? value.stops[0]?.city?.trim() || value.destination : value.destination;
      set({
        tripType: 'oneway',
        destination: firstStopCity,
        stayNights: value.stayNights ?? 3,
      });
    } else {
      const firstStopCity = value.tripType === 'multicity' ? value.stops[0]?.city?.trim() || value.destination : value.destination;
      const dep = value.departureDate || addDays(todayStr(), 45);
      const ret = value.returnDate && value.returnDate > dep ? value.returnDate : addDays(dep, 4);
      set({ tripType: 'roundtrip', destination: firstStopCity, departureDate: dep, returnDate: ret });
    }
  };

  const handleDeparture = (dep: string) => {
    if (value.tripType === 'multicity') {
      const totalNights = value.stops.reduce((s, st) => s + Math.max(1, st.nights), 0);
      set({ departureDate: dep, returnDate: addDays(dep, totalNights) });
      return;
    }
    if (value.tripType === 'oneway') {
      set({ departureDate: dep, returnDate: addDays(dep, Math.max(0, value.stayNights ?? 3)) });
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
    if (value.exploreAll) return;
    if (!value.origin && !value.destination) return;
    setSwapping(true);
    set({ origin: value.destination, destination: value.origin });
    setTimeout(() => setSwapping(false), 320);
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
    if (value.tripType !== 'multicity') {
      set({ destination: city, exploreAll: false });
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
  const onewayNights = Math.max(0, value.stayNights ?? 3);
  const flexNights = Math.max(0, Number.isFinite(value.flexibleNights) ? value.flexibleNights : 4);
  const [flexNightsDraft, setFlexNightsDraft] = useState<string>(String(flexNights));
  const [stayNightsDraft, setStayNightsDraft] = useState<string>(String(onewayNights));

  useEffect(() => {
    setFlexNightsDraft(String(flexNights));
  }, [flexNights]);

  useEffect(() => {
    setStayNightsDraft(String(onewayNights));
  }, [onewayNights]);

  const applyFlexNights = (nextN: number) => {
    const clamped = Math.max(0, Math.min(60, Math.round(nextN)));
    setFlexNightsDraft(String(clamped));
    const patch: Partial<TripQuery> = { flexibleNights: clamped };
    // 0 noites implica bate-volta no mesmo dia (mesmo mês de ida e volta)
    if (clamped === 0 && effectiveReturnMonth !== effectiveFlexibleMonth) {
      patch.flexibleReturnMonth = effectiveFlexibleMonth;
    }
    set(patch);
  };

  const applyStayNights = (nextN: number) => {
    const clamped = Math.max(0, Math.min(30, Math.round(nextN)));
    setStayNightsDraft(String(clamped));
    set({ stayNights: clamped });
  };

  const depMonthBounds = isCrossMonthFlex ? resolveFlexibleMonthBounds(effectiveFlexibleMonth) : null;
  const retMonthBounds = isCrossMonthFlex ? resolveFlexibleMonthBounds(effectiveReturnMonth) : null;
  const minCrossNights =
    depMonthBounds && retMonthBounds
      ? Math.max(1, diffDays(depMonthBounds.endDate, retMonthBounds.startDate))
      : 0;
  const crossNightsTooShort = isCrossMonthFlex && minCrossNights > 0 && flexNights < minCrossNights;

  const nightsCount =
    value.tripType === 'multicity'
      ? multicityTotalNights
      : value.tripType === 'oneway'
        ? onewayNights
        : value.dateMode === 'specific' && value.departureDate && value.returnDate
          ? diffDays(value.departureDate, value.returnDate)
          : flexNights;
  const isZeroNightsTrip =
    value.tripType !== 'multicity' &&
    ((value.tripType === 'oneway' && onewayNights === 0) ||
      (value.tripType === 'roundtrip' && value.dateMode === 'flexible' && flexNights === 0));

  const estimatedReturnDate =
    value.tripType === 'multicity' && value.departureDate
      ? addDays(value.departureDate, multicityTotalNights)
      : value.returnDate;

  const totalGuests = value.adults + value.children;
  const childAges = normalizeChildAges(value.children, value.childAges);

  const handleChildrenChange = (nextCount: number) => {
    set({
      children: nextCount,
      childAges: normalizeChildAges(nextCount, value.childAges),
    });
  };

  const handleChildAgeChange = (idx: number, age: number) => {
    const next = [...childAges];
    next[idx] = Math.max(0, Math.min(17, age));
    set({ childAges: next });
  };

  const ageLabel = (age: number) => {
    if (age === 0) return t.ageUnderOne;
    if (age === 1) return t.ageOneYear;
    return `${age} ${t.ageYearsSuffix}`;
  };

  const ageBand = (age: number) => {
    if (age < 2) return { text: t.ageBandInfant, cls: 'band-infant' };
    if (age <= 11) return { text: t.ageBandChild, cls: 'band-child' };
    return { text: t.ageBandTeen, cls: 'band-teen' };
  };

  return (
    <form
      className="card search-card"
      onSubmit={(e) => {
        e.preventDefault();
        const patch: Partial<TripQuery> = {};
        if (value.dateMode === 'flexible') {
          if (value.flexibleMonth !== effectiveFlexibleMonth) patch.flexibleMonth = effectiveFlexibleMonth;
          if (value.tripType === 'roundtrip') {
            const parsedDraft = flexNightsDraft.trim() === '' ? flexNights : Number(flexNightsDraft);
            const cleanN = Number.isFinite(parsedDraft) ? Math.max(0, Math.min(60, Math.round(parsedDraft))) : flexNights;
            if (cleanN !== value.flexibleNights) patch.flexibleNights = cleanN;
            const targetRetMonth = cleanN === 0 ? effectiveFlexibleMonth : effectiveReturnMonth;
            if (value.flexibleReturnMonth !== targetRetMonth) {
              patch.flexibleReturnMonth = targetRetMonth;
            }
          }
        }
        if (value.tripType === 'oneway') {
          const parsedStay = stayNightsDraft.trim() === '' ? onewayNights : Number(stayNightsDraft);
          const cleanStay = Number.isFinite(parsedStay) ? Math.max(0, Math.min(30, Math.round(parsedStay))) : onewayNights;
          if (cleanStay !== value.stayNights) patch.stayNights = cleanStay;
        }
        const finalQuery = Object.keys(patch).length > 0 ? { ...value, ...patch } : value;
        if (Object.keys(patch).length > 0) onChange(finalQuery);
        onSubmit(finalQuery);
      }}
    >
      <div className="form-grid">
        <section className={`form-section ${value.tripType === 'multicity' ? 'full-width' : ''}`}>
          <div className="section-header">
            <h2 className="section-title">
              <span className="section-icon-badge badge-orange">
                {value.tripType === 'multicity' ? <Route size={15} /> : <MapPin size={15} />}
              </span>
              {value.tripType === 'multicity' ? t.multicityTitle : t.whereTo}
            </h2>
            <div className="trip-type-controls">
              <div className="segmented" role="tablist" aria-label="Trip type">
                <button
                  type="button"
                  className={value.tripType === 'roundtrip' ? 'active' : ''}
                  onClick={() => switchTripType('roundtrip')}
                >
                  {t.tripRoundtrip}
                </button>
                <button
                  type="button"
                  className={value.tripType === 'oneway' ? 'active' : ''}
                  onClick={() => switchTripType('oneway')}
                >
                  {t.tripOneway}
                </button>
                <button
                  type="button"
                  className={value.tripType === 'multicity' ? 'active' : ''}
                  onClick={() => switchTripType('multicity')}
                >
                  {t.tripMulticity}
                </button>
              </div>
              {value.tripType !== 'multicity' && (
                <button
                  type="button"
                  className={`chip swap-chip ${swapping ? 'is-swapping' : ''}`}
                  title={t.swap}
                  onClick={swapCities}
                >
                  <ArrowLeftRight size={13} className="swap-icon" /> {t.swap}
                </button>
              )}
            </div>
          </div>

          {value.tripType !== 'multicity' ? (
            <div className="field-row">
              <div className="field">
                <label htmlFor="origin">{t.originLabel}</label>
                <PlaceAutocompleteInput
                  id="origin"
                  required
                  roleKind="origin"
                  value={value.origin}
                  onChange={(origin) => set({ origin })}
                  placeholder={t.originPlaceholder}
                />
              </div>
              <div className="field">
                <label htmlFor="destination">{t.destinationLabel}</label>
                <PlaceAutocompleteInput
                  id="destination"
                  required
                  roleKind="destination"
                  allowExploreAll
                  isExploreAll={Boolean(value.exploreAll)}
                  onSelectExploreAll={() => set({ exploreAll: true, destination: '' })}
                  value={value.destination}
                  onChange={(destination) => set({ destination, exploreAll: false })}
                  placeholder={t.destinationPlaceholder}
                />
              </div>
            </div>
          ) : (
            <div className="multicity-builder">
              <div className="field" style={{ maxWidth: '380px' }}>
                <label htmlFor="origin-multi">{t.originMultiLabel}</label>
                <PlaceAutocompleteInput
                  id="origin-multi"
                  required
                  roleKind="origin"
                  value={value.origin}
                  onChange={(origin) => set({ origin })}
                  placeholder={t.originPlaceholder}
                />
              </div>

              <div className="stops-list">
                {value.stops.map((stop, idx) => (
                  <div key={stop.id} className="stop-row">
                    <span className="stop-index" aria-hidden="true">
                      {idx + 1}
                    </span>
                    <div className="field" style={{ flex: 1 }}>
                      <label htmlFor={`stop-city-${stop.id}`}>
                        {t.cityLabel} {idx + 1}
                      </label>
                      <PlaceAutocompleteInput
                        id={`stop-city-${stop.id}`}
                        required
                        roleKind="destination"
                        value={stop.city}
                        onChange={(city) => updateStop(stop.id, { city })}
                        placeholder={idx === 0 ? 'Madrid' : idx === 1 ? 'Barcelona' : 'Paris'}
                      />
                    </div>
                    <div className="field stop-nights-field">
                      <label htmlFor={`stop-nights-${stop.id}`}>{t.nightsLabel}</label>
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
                      title={t.removeCity}
                      aria-label={`${t.removeCity} ${idx + 1}`}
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
                  <Plus size={15} /> {t.addCity} ({value.stops.length}/6)
                </button>
                <div className="route-preview">
                  <strong>{t.routePreview}:</strong> {value.origin.trim() || '…'} →{' '}
                  {value.stops.map((s, i) => `${s.city.trim() || `${t.cityLabel} ${i + 1}`} (${s.nights}n)`).join(' → ')} →{' '}
                  {value.origin.trim() || '…'}
                </div>
              </div>
            </div>
          )}

          <div className="chip-row" style={{ marginTop: '10px' }}>
            {value.tripType !== 'multicity' && (
              <button
                type="button"
                className={`chip chip-explore-all ${value.exploreAll ? 'chip-active' : ''}`}
                onClick={() =>
                  set({
                    exploreAll: !value.exploreAll,
                    destination: !value.exploreAll ? '' : value.destination,
                  })
                }
              >
                <Globe size={13} /> {t.exploreAllOption}
              </button>
            )}
            {QUICK_DESTINATIONS.map((rawCity) => {
              const city = localizeCityName(rawCity, lang);
              const active =
                value.tripType !== 'multicity'
                  ? !value.exploreAll &&
                    (value.destination.trim().toLowerCase() === city.toLowerCase() ||
                      value.destination.trim().toLowerCase() === rawCity.toLowerCase())
                  : value.stops.some(
                      (s) =>
                        s.city.trim().toLowerCase() === city.toLowerCase() ||
                        s.city.trim().toLowerCase() === rawCity.toLowerCase()
                    );
              return (
                <button
                  key={rawCity}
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
              <span className="section-icon-badge badge-cyan">
                <Users size={15} />
              </span>
              {t.howManyPeople}
            </h2>
            <span className="pill pill-amber">
              {totalGuests} {totalGuests === 1 ? t.travelerSingular : t.travelerPlural}
            </span>
          </div>
          <Counter
            label={t.adults}
            hint={t.adultsHint}
            value={value.adults}
            min={1}
            max={10}
            onChange={(n) => set({ adults: n })}
          />
          <Counter
            label={t.children}
            hint={t.childrenHint}
            value={value.children}
            min={0}
            max={10}
            onChange={handleChildrenChange}
          />
          {value.children > 0 && (
            <div className="child-ages-box">
              <div className="child-ages-head">
                <span className="child-ages-title">{t.childAgesTitle}</span>
              </div>
              <div className="child-ages-grid">
                {childAges.map((age, idx) => {
                  const band = ageBand(age);
                  return (
                    <div key={idx} className="child-age-item">
                      <div className="child-age-item-head">
                        <label htmlFor={`child-age-${idx}`}>
                          {t.childNumberLabel} {idx + 1}
                        </label>
                        <span className={`child-age-badge ${band.cls}`}>{band.text}</span>
                      </div>
                      <select
                        id={`child-age-${idx}`}
                        className="select child-age-select"
                        value={age}
                        onChange={(e) => handleChildAgeChange(idx, Number(e.target.value))}
                      >
                        {Array.from({ length: 18 }, (_, a) => (
                          <option key={a} value={a}>
                            {ageLabel(a)}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
              <p className="child-ages-hint">{t.childAgesHint}</p>
            </div>
          )}
        </section>

        <section className={`form-section ${value.tripType !== 'multicity' ? 'full-width' : ''}`}>
          <div className="section-header">
            <h2 className="section-title">
              <span className="section-icon-badge badge-green">
                <Calendar size={15} />
              </span>
              {t.whenLabel}
              {isZeroNightsTrip ? (
                <span className="pill pill-amber" style={{ marginLeft: '4px' }}>
                  {t.zeroNightsBadge}
                </span>
              ) : nightsCount > 0 ? (
                <span className="pill pill-green" style={{ marginLeft: '4px' }}>
                  {nightsCount} {nightsCount === 1 ? t.nightSingular : t.nightPlural}
                </span>
              ) : null}
            </h2>
            <div className="segmented" role="tablist" aria-label="Date mode">
              <button
                type="button"
                className={value.dateMode === 'specific' ? 'active' : ''}
                onClick={() => set({ dateMode: 'specific' })}
              >
                {t.exactDates}
              </button>
              <button
                type="button"
                className={value.dateMode === 'flexible' ? 'active' : ''}
                onClick={() =>
                  set({
                    dateMode: 'flexible',
                    flexibleMonth: effectiveFlexibleMonth,
                    flexibleReturnMonth: effectiveReturnMonth,
                  })
                }
              >
                {t.flexibleDates}
              </button>
            </div>
          </div>

          {value.dateMode === 'specific' ? (
            <div className="field-row">
              <div className="field">
                <label htmlFor="dep">{t.departureDate}</label>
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
                  <label htmlFor="ret">{t.returnDate}</label>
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
              ) : value.tripType === 'oneway' ? (
                <div className="field">
                  <label htmlFor="stay-nights">{t.stayNightsOneway}</label>
                  <div className="nights-stepper">
                    <button
                      type="button"
                      aria-label={`- ${t.stayNightsOneway}`}
                      disabled={onewayNights <= 0}
                      onClick={() => applyStayNights(onewayNights - 1)}
                    >
                      <Minus size={15} />
                    </button>
                    <input
                      id="stay-nights"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      className="nights-stepper-input"
                      value={stayNightsDraft}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/[^\d]/g, '').slice(0, 2);
                        setStayNightsDraft(digits);
                        if (digits !== '') {
                          const n = Math.max(0, Math.min(30, Number(digits)));
                          set({ stayNights: n });
                        }
                      }}
                      onBlur={() => {
                        if (stayNightsDraft.trim() === '') {
                          setStayNightsDraft(String(onewayNights));
                        } else {
                          applyStayNights(Number(stayNightsDraft));
                        }
                      }}
                    />
                    <button
                      type="button"
                      aria-label={`+ ${t.stayNightsOneway}`}
                      disabled={onewayNights >= 30}
                      onClick={() => applyStayNights(onewayNights + 1)}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="field">
                  <label>{t.calculatedReturn}</label>
                  <div className="input readonly-input">
                    {estimatedReturnDate ? formatDate(estimatedReturnDate) : '—'} ({multicityTotalNights}{' '}
                    {multicityTotalNights === 1 ? t.nightSingular : t.nightPlural})
                  </div>
                </div>
              )}
            </div>
          ) : value.tripType === 'roundtrip' ? (
            <div className="field-row field-row-3">
              <div className="field">
                <label htmlFor="month">{t.depMonthLabel}</label>
                <select
                  id="month"
                  className="select"
                  value={effectiveFlexibleMonth}
                  onChange={(e) => {
                    const nextDep = e.target.value;
                    const nextDepIdx = allMonthOptions.indexOf(nextDep);
                    const curRetIdx = allMonthOptions.indexOf(effectiveReturnMonth);
                    const nextRet = curRetIdx < nextDepIdx ? nextDep : effectiveReturnMonth;
                    set({ flexibleMonth: nextDep, flexibleReturnMonth: nextRet });
                  }}
                >
                  {monthOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="ret-month">{t.retMonthLabel}</label>
                <select
                  id="ret-month"
                  className="select"
                  value={effectiveReturnMonth}
                  onChange={(e) => {
                    const nextRet = e.target.value;
                    const patch: Partial<TripQuery> = { flexibleReturnMonth: nextRet };
                    if (nextRet !== effectiveFlexibleMonth && flexNights === 0) {
                      patch.flexibleNights = 1;
                    }
                    set(patch);
                  }}
                >
                  {returnMonthOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="nights">{t.nightsCountLabel}</label>
                <div className="nights-stepper">
                  <button
                    type="button"
                    aria-label={`- ${t.nightsCountLabel}`}
                    disabled={flexNights <= 0}
                    onClick={() => applyFlexNights(flexNights - 1)}
                  >
                    <Minus size={15} />
                  </button>
                  <input
                    id="nights"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    className="nights-stepper-input"
                    value={flexNightsDraft}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/[^\d]/g, '').slice(0, 2);
                      setFlexNightsDraft(digits);
                      if (digits !== '') {
                        const nextN = Math.max(0, Math.min(60, Number(digits)));
                        const patch: Partial<TripQuery> = { flexibleNights: nextN };
                        if (nextN === 0 && effectiveReturnMonth !== effectiveFlexibleMonth) {
                          patch.flexibleReturnMonth = effectiveFlexibleMonth;
                        }
                        set(patch);
                      }
                    }}
                    onBlur={() => {
                      if (flexNightsDraft.trim() === '') {
                        setFlexNightsDraft(String(flexNights));
                      } else {
                        applyFlexNights(Number(flexNightsDraft));
                      }
                    }}
                  />
                  <button
                    type="button"
                    aria-label={`+ ${t.nightsCountLabel}`}
                    disabled={flexNights >= 60}
                    onClick={() => applyFlexNights(flexNights + 1)}
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="field-row">
              <div className="field">
                <label htmlFor="month">{t.monthLabel}</label>
                <select
                  id="month"
                  className="select"
                  value={effectiveFlexibleMonth}
                  onChange={(e) => set({ flexibleMonth: e.target.value })}
                >
                  {monthOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              {value.tripType === 'oneway' ? (
                <div className="field">
                  <label htmlFor="stay-nights-flex">{t.stayNightsOneway}</label>
                  <div className="nights-stepper">
                    <button
                      type="button"
                      aria-label={`- ${t.stayNightsOneway}`}
                      disabled={onewayNights <= 0}
                      onClick={() => applyStayNights(onewayNights - 1)}
                    >
                      <Minus size={15} />
                    </button>
                    <input
                      id="stay-nights-flex"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      className="nights-stepper-input"
                      value={stayNightsDraft}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/[^\d]/g, '').slice(0, 2);
                        setStayNightsDraft(digits);
                        if (digits !== '') {
                          const n = Math.max(0, Math.min(30, Number(digits)));
                          set({ stayNights: n });
                        }
                      }}
                      onBlur={() => {
                        if (stayNightsDraft.trim() === '') {
                          setStayNightsDraft(String(onewayNights));
                        } else {
                          applyStayNights(Number(stayNightsDraft));
                        }
                      }}
                    />
                    <button
                      type="button"
                      aria-label={`+ ${t.stayNightsOneway}`}
                      disabled={onewayNights >= 30}
                      onClick={() => applyStayNights(onewayNights + 1)}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="field">
                  <label>{t.totalNightsLabel}</label>
                  <div className="input readonly-input">
                    {multicityTotalNights} {t.distributedAcross} {value.stops.length}
                  </div>
                </div>
              )}
            </div>
          )}

          {isZeroNightsTrip && <p className="hint-text" style={{ color: '#9c6b19', fontWeight: 600 }}>{t.zeroNightsHint}</p>}
          {crossNightsTooShort ? (
            <p className="hint-text" style={{ color: '#b45309', fontWeight: 600 }}>
              {fmtTemplate(t.crossMonthMinNightsHint, {
                dep: effectiveFlexibleMonth,
                ret: effectiveReturnMonth,
                min: minCrossNights,
              })}
            </p>
          ) : isCrossMonthFlex ? (
            <p className="hint-text" style={{ color: '#1c5d99', fontWeight: 600 }}>
              {fmtTemplate(t.crossMonthHint, { dep: effectiveFlexibleMonth, ret: effectiveReturnMonth })}
            </p>
          ) : null}
          {value.tripType === 'oneway' && !isZeroNightsTrip && <p className="hint-text">{t.stayNightsHint}</p>}
          {value.dateMode === 'flexible' && !isZeroNightsTrip && !isCrossMonthFlex && (
            <p className="hint-text">{t.flexibleHint}</p>
          )}
        </section>
      </div>

      <div className="submit-bar">
        <span className="hint-text">{t.step1Footer}</span>
        <div className="submit-bar-actions">
          {onSkipTransport && !(value.exploreAll && value.tripType !== 'multicity') && (
            <button
              type="button"
              className="btn btn-secondary skip-action-btn"
              disabled={loading}
              onClick={() => {
                const nextQuery: TripQuery = {
                  ...value,
                  flexibleMonth: effectiveFlexibleMonth,
                  flexibleReturnMonth: value.tripType === 'roundtrip' ? effectiveReturnMonth : effectiveFlexibleMonth,
                };
                if (
                  nextQuery.flexibleMonth !== value.flexibleMonth ||
                  nextQuery.flexibleReturnMonth !== value.flexibleReturnMonth
                ) {
                  onChange(nextQuery);
                }
                onSkipTransport(nextQuery);
              }}
            >
              <SkipForward size={16} /> {t.continueWithoutTransport}
            </button>
          )}
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {value.exploreAll && value.tripType !== 'multicity' ? (
              <>
                <Globe size={18} /> {t.exploreAllOption}
              </>
            ) : (
              <>
                <Search size={18} />{' '}
                {value.tripType === 'multicity'
                  ? fmtTemplate(t.searchLegsBtn, { n: value.stops.length + 1 })
                  : t.searchTransportsBtn}
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
};
