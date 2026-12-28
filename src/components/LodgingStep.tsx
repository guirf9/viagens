import React, { Suspense, lazy, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Crown,
  ExternalLink,
  FileText,
  MapPin,
  SkipForward,
  Sparkles,
  Star,
  Tag,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { fmtTemplate } from '../i18n/translations';
import type { LodgingOption, LodgingSearchResult, LodgingTier, TripQuery } from '../types/trip';
import { trackPartnerClick } from '../utils/affiliateLink';
import { localizeDynamicText } from '../utils/localizeDynamic';
import { ShareTripBar } from './ShareTripBar';
import { SourceBanner } from './shared';

const LodgingMap = lazy(() => import('./LodgingMap').then((m) => ({ default: m.LodgingMap })));

interface Props {
  query: TripQuery;
  result: LodgingSearchResult;
  tier: LodgingTier;
  loadingTier: boolean;
  transportTotal: number;
  skippedTransport?: boolean;
  hasTransportStep?: boolean;
  selectedByCity: Record<string, LodgingOption>;
  onSelectCityLodging: (city: string, l: LodgingOption) => void;
  onChangeTier: (tier: LodgingTier) => void;
  onBack: () => void;
  onContinue: () => void;
  onSkipLodging: () => void;
}

const HotelPhoto: React.FC<{ imageUrl?: string; name: string; city: string }> = ({
  imageUrl,
  name,
  city,
}) => {
  const [broken, setBroken] = useState(false);

  if (!imageUrl || broken) {
    return (
      <div className="hotel-thumb hotel-thumb-placeholder" aria-hidden="true">
        <Building2 size={26} />
        <span>{city}</span>
      </div>
    );
  }

  return (
    <div className="hotel-thumb">
      <img
        src={imageUrl}
        alt={name}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
      />
    </div>
  );
};

export const LodgingStep: React.FC<Props> = ({
  query,
  result,
  tier,
  loadingTier,
  transportTotal,
  skippedTransport = false,
  hasTransportStep = true,
  selectedByCity,
  onSelectCityLodging,
  onChangeTier,
  onBack,
  onContinue,
  onSkipLodging,
}) => {
  const { t, lang, formatMoney, formatDate } = useI18n();
  const [activeCityIdx, setActiveCityIdx] = useState(0);
  const [focusedHotelId, setFocusedHotelId] = useState<string | null>(null);

  const tierOptions: Array<{
    id: LodgingTier;
    label: string;
    desc: string;
    icon: React.ReactNode;
  }> = [
    { id: 'budget', label: t.lodgingTierBudget, desc: t.lodgingTierBudgetDesc, icon: <Tag size={15} /> },
    { id: 'midrange', label: t.lodgingTierMidrange, desc: t.lodgingTierMidrangeDesc, icon: <Sparkles size={15} /> },
    { id: 'luxury', label: t.lodgingTierLuxury, desc: t.lodgingTierLuxuryDesc, icon: <Crown size={15} /> },
  ];
  const activeTierLabel = tierOptions.find((x) => x.id === tier)?.label || t.lodgingTierBudget;

  const isMultiCity = result.cities.length > 1;
  const activeGroup = result.cities[Math.min(activeCityIdx, result.cities.length - 1)];

  const priced = activeGroup.options.filter((o) => o.priceTotal != null);
  const cheapest = priced.length > 0 ? Math.min(...priced.map((o) => o.priceTotal as number)) : null;

  const chosenCount = result.cities.filter((c) => Boolean(selectedByCity[c.city])).length;
  const allCitiesSelected = chosenCount === result.cities.length;
  const lodgingTotal = result.cities.reduce(
    (sum, c) => sum + (selectedByCity[c.city]?.priceTotal ?? 0),
    0
  );

  const guests = query.adults + query.children;
  const guestsText = `${guests} ${guests === 1 ? t.personSingular : t.personPlural}`;
  const activeNightsText = `${activeGroup.nights} ${activeGroup.nights === 1 ? t.nightSingular : t.nightPlural}`;

  const handleViewOnMap = (hotel: LodgingOption, e: React.MouseEvent) => {
    e.stopPropagation();
    if (hotel.lat != null && hotel.lon != null) {
      setFocusedHotelId(hotel.id);
      const mapEl = document.getElementById('lodging-map-section');
      mapEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      const q = encodeURIComponent(`${hotel.name} ${hotel.city}`);
      window.open(`https://www.google.com/maps/search/?api=1&query=${q}`, '_blank', 'noopener,noreferrer');
    }
  };

  const routeLabel = isMultiCity
    ? `${query.origin} → ${result.cities.map((c) => c.city).join(' → ')}`
    : `${query.origin} → ${activeGroup.city}`;
  const combinedTotal = transportTotal + lodgingTotal;

  return (
    <div className="step-panel">
      <div className="step-heading step-heading-row">
        <div>
          <h2>
            {isMultiCity
              ? fmtTemplate(t.lodgingInCities, { n: result.cities.length })
              : fmtTemplate(t.lodgingIn, { city: activeGroup.city })}
          </h2>
          <p>
            {isMultiCity
              ? t.lodgingMultiSub
              : fmtTemplate(t.lodgingSingleSub, {
                  in: formatDate(activeGroup.checkIn),
                  out: formatDate(activeGroup.checkOut),
                  nights: activeNightsText,
                })}
          </p>
        </div>
        <ShareTripBar
          query={query}
          routeLabel={routeLabel}
          priceLabel={combinedTotal > 0 ? formatMoney(combinedTotal) : null}
          compact
        />
      </div>

      <SourceBanner meta={result} />

      <div className="lodging-controls-row">
        <div className="tier-filter-card" role="group" aria-label={t.lodgingTierLabel}>
          <span className="tier-filter-heading">{t.lodgingTierLabel}</span>
          <div className="tier-pills">
            {tierOptions.map((opt) => {
              const isActive = tier === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={loadingTier}
                  className={`tier-pill tier-${opt.id} ${isActive ? 'active' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => {
                    if (opt.id !== tier) {
                      setFocusedHotelId(null);
                      onChangeTier(opt.id);
                    }
                  }}
                >
                  <span className="tier-pill-icon">{opt.icon}</span>
                  <span className="tier-pill-copy">
                    <strong>{opt.label}</strong>
                    <small>{opt.desc}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="skip-step-banner skip-lodging-inline">
          <div className="skip-step-copy">
            <SkipForward size={16} color="#0cafd5" />
            <span>{t.continueWithoutLodgingHint}</span>
          </div>
          <button type="button" className="btn btn-secondary skip-step-btn" onClick={onSkipLodging}>
            {t.continueWithoutLodging} <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {isMultiCity && (
        <div className="card" style={{ padding: '14px 18px', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '10px' }}>
            {fmtTemplate(t.citiesChosen, { done: chosenCount, total: result.cities.length })}
          </div>
          <div className="leg-tabs" role="tablist">
            {result.cities.map((group, idx) => {
              const sel = selectedByCity[group.city];
              const active = idx === activeCityIdx;
              return (
                <button
                  key={group.city}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`leg-tab ${active ? 'active' : ''} ${sel ? 'done' : ''}`}
                  onClick={() => {
                    setActiveCityIdx(idx);
                    setFocusedHotelId(null);
                  }}
                >
                  <span className="leg-tab-head">
                    <strong>
                      {sel ? <Check size={13} style={{ verticalAlign: '-2px' }} /> : null} {group.city}
                    </strong>
                    <span className="leg-tab-date">
                      {group.nights} {group.nights === 1 ? t.nightSingular : t.nightPlural}
                    </span>
                  </span>
                  <span className="leg-tab-route">
                    {formatDate(group.checkIn)} → {formatDate(group.checkOut)}
                  </span>
                  <span className="leg-tab-price">
                    {sel
                      ? `${sel.name.slice(0, 22)}${sel.name.length > 22 ? '…' : ''} · ${sel.priceTotal != null ? formatMoney(sel.priceTotal) : ''}`
                      : fmtTemplate(t.optionsCount, { n: group.options.length })}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {isMultiCity && (
        <div className="hint-text" style={{ margin: 0, fontWeight: 600 }}>
          {fmtTemplate(t.showingCity, {
            city: activeGroup.city,
            in: formatDate(activeGroup.checkIn),
            out: formatDate(activeGroup.checkOut),
            nights: activeNightsText,
          })}
        </div>
      )}

      {activeGroup.extraPlatforms && activeGroup.extraPlatforms.length > 0 && (
        <div className="action-bar top" style={{ marginBottom: 0 }}>
          <span className="hint-text" style={{ fontWeight: 600 }}>
            {fmtTemplate(t.searchAlsoIn, { city: activeGroup.city, guests: guestsText })}
          </span>
          {activeGroup.extraPlatforms.map((plat) => (
            <a
              key={plat.url}
              href={plat.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
              style={{ padding: '7px 12px', fontSize: '0.82rem', textDecoration: 'none' }}
              onClick={() =>
                trackPartnerClick({
                  url: plat.url,
                  partner: plat.title,
                  category: 'lodging',
                  city: activeGroup.city,
                  lang,
                })
              }
            >
              {localizeDynamicText(plat.title, lang)} <ExternalLink size={13} />
            </a>
          ))}
        </div>
      )}

      {loadingTier ? (
        <div className="card loading-panel" role="status" aria-live="polite">
          <div className="spinner" />
          <div>
            <strong>{fmtTemplate(t.lodgingTierLoading, { tier: activeTierLabel })}</strong>
            <p>{t.loadingLodgingDetail}</p>
          </div>
        </div>
      ) : activeGroup.options.length === 0 ? (
        <div className="empty">
          <p style={{ margin: '0 0 12px' }}>{fmtTemplate(t.noAutoLodging, { city: activeGroup.city })}</p>
          <button type="button" className="btn btn-primary" onClick={onSkipLodging}>
            <SkipForward size={15} /> {t.continueWithoutLodging}
          </button>
        </div>
      ) : (
        <div className="option-list" role="radiogroup" aria-label={activeGroup.city}>
          {activeGroup.options.map((o) => {
            const isSel = selectedByCity[activeGroup.city]?.id === o.id;
            const gmapsUrl =
              o.lat != null && o.lon != null
                ? `https://www.google.com/maps/search/?api=1&query=${o.lat},${o.lon}`
                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${o.name} ${o.city}`)}`;
            const googleHotelsUrl =
              o.googleHotelsUrl ||
              `https://www.google.com/travel/search?q=${encodeURIComponent(`${o.name} ${o.city} ${activeGroup.checkIn} to ${activeGroup.checkOut}`)}&hl=${lang}&curr=EUR`;

            return (
              <div
                key={o.id}
                className={`option-card hotel-card ${isSel ? 'selected' : ''}`}
                role="radio"
                aria-checked={isSel}
                tabIndex={0}
                onClick={() => {
                  onSelectCityLodging(activeGroup.city, o);
                  if (isMultiCity) {
                    const nextMissing = result.cities.findIndex(
                      (c, i) => i !== activeCityIdx && !selectedByCity[c.city]
                    );
                    if (nextMissing >= 0) {
                      setTimeout(() => {
                        setActiveCityIdx(nextMissing);
                        setFocusedHotelId(null);
                      }, 180);
                    }
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCityLodging(activeGroup.city, o);
                  }
                }}
              >
                <div className="hotel-card-left">
                  <HotelPhoto imageUrl={o.imageUrl} name={o.name} city={activeGroup.city} />
                  <div className="option-body">
                    <div className="option-title">
                      {o.name}
                      {cheapest != null && o.priceTotal === cheapest && (
                        <span className="pill pill-green">{t.cheapest}</span>
                      )}
                      {o.availableConfirmed && <span className="pill pill-green">{t.available}</span>}
                    </div>
                    <div className="option-meta">
                      {localizeDynamicText(o.kind, lang)}
                      {o.stars ? ` · ${o.stars} ★` : ''} · {localizeDynamicText(o.area, lang)}
                      {o.rating ? (
                        <>
                          {' '}
                          · <Star size={12} style={{ verticalAlign: '-1px' }} /> {o.rating.toFixed(1)}/10
                        </>
                      ) : null}
                    </div>
                    <div className="option-meta">
                      {t.checkInFrom} <strong>{o.checkInTime}</strong> · {t.checkOutUntil}{' '}
                      <strong>{o.checkOutTime}</strong>
                    </div>
                    {o.notes && <div className="option-meta">{localizeDynamicText(o.notes, lang)}</div>}
                    <div className="option-links">
                      <a
                        href={o.bookingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          e.stopPropagation();
                          trackPartnerClick({
                            url: o.bookingUrl,
                            partner: o.providerName || 'Booking.com',
                            category: 'lodging',
                            city: o.city,
                            lang,
                          });
                        }}
                      >
                        {t.goDirectBooking} ({o.providerName || 'Booking.com'}) <ExternalLink size={12} />
                      </a>
                      <a
                        href={googleHotelsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          e.stopPropagation();
                          trackPartnerClick({
                            url: googleHotelsUrl,
                            partner: 'Google Hotels',
                            category: 'lodging',
                            city: o.city,
                            lang,
                          });
                        }}
                      >
                        {t.compareGoogleHotels} <ExternalLink size={11} />
                      </a>
                      <button type="button" className="link-btn" onClick={(e) => handleViewOnMap(o, e)}>
                        <MapPin size={13} /> {t.viewOnMap}
                      </button>
                      <a
                        href={gmapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Google Maps <ExternalLink size={11} />
                      </a>
                      {o.directHotelUrl && o.directHotelUrl !== o.bookingUrl && (
                        <a
                          href={o.directHotelUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {t.viewOffers} <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
                <div className="option-price">
                  {o.priceTotal != null ? (
                    <>
                      <div className="price-value">
                        {o.approximate ? '~' : ''}
                        {formatMoney(o.priceTotal)}
                      </div>
                      <div className="price-sub">
                        {o.pricePerNight != null ? `${formatMoney(o.pricePerNight)}${t.perNight}` : ''}
                        {o.roomsCount && o.roomsCount > 1 ? ` (${o.roomsCount} ${t.roomsWord})` : ''}
                        {o.providerName ? ` · ${o.providerName}` : ''}
                      </div>
                    </>
                  ) : (
                    <div className="price-sub">{t.priceOnSite}</div>
                  )}
                  <div className={`radio-dot ${isSel ? 'on' : ''}`} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loadingTier && (
        <Suspense
          fallback={
            <section className="card lodging-map-card">
              <div className="empty" style={{ margin: 0 }}>
                {activeGroup.city}…
              </div>
            </section>
          }
        >
          <LodgingMap
            city={activeGroup.city}
            options={activeGroup.options}
            centerLat={activeGroup.centerLat}
            centerLon={activeGroup.centerLon}
            selectedId={selectedByCity[activeGroup.city]?.id ?? null}
            focusedId={focusedHotelId}
            cheapestPrice={cheapest}
            onSelectHotel={(hotel) => onSelectCityLodging(activeGroup.city, hotel)}
          />
        </Suspense>
      )}

      <div className="action-bar sticky-bar">
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={16} /> {hasTransportStep ? t.changeTransports : t.changeTrip}
        </button>
        <div className="action-summary">
          {allCitiesSelected ? (
            <span>
              {t.lodgingLabel}: <strong>{formatMoney(lodgingTotal)}</strong>
              {!skippedTransport && transportTotal > 0 ? (
                <>
                  {' '}· {t.tripTotalLabel}: <strong>{formatMoney(transportTotal + lodgingTotal)}</strong>
                </>
              ) : null}
            </span>
          ) : (
            <span>
              {isMultiCity
                ? fmtTemplate(t.chosenLodgingsCount, { done: chosenCount, total: result.cities.length })
                : t.chooseLodgingHint}
            </span>
          )}
        </div>
        <div className="action-bar-buttons">
          <button
            type="button"
            className="btn btn-secondary skip-action-btn"
            onClick={onSkipLodging}
          >
            <SkipForward size={15} /> {t.continueWithoutLodging}
          </button>
          <button type="button" className="btn btn-primary" disabled={!allCitiesSelected || loadingTier} onClick={onContinue}>
            <FileText size={16} /> {t.generateGuideBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
