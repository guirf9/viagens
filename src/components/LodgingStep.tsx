import React, { useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  ExternalLink,
  FileText,
  MapPin,
  Star,
} from 'lucide-react';
import type { LodgingOption, LodgingSearchResult, TripQuery } from '../types/trip';
import { formatDatePt } from '../utils/dates';
import { LodgingMap } from './LodgingMap';
import { SourceBanner, eur } from './shared';

interface Props {
  query: TripQuery;
  result: LodgingSearchResult;
  transportTotal: number;
  selectedByCity: Record<string, LodgingOption>;
  onSelectCityLodging: (city: string, l: LodgingOption) => void;
  onBack: () => void;
  onContinue: () => void;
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
        alt={`Fotografia de ${name}`}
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
  transportTotal,
  selectedByCity,
  onSelectCityLodging,
  onBack,
  onContinue,
}) => {
  const [activeCityIdx, setActiveCityIdx] = useState(0);
  const [focusedHotelId, setFocusedHotelId] = useState<string | null>(null);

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

  return (
    <div className="step-panel">
      <div className="step-heading">
        <h2>
          {isMultiCity
            ? `Alojamento nas ${result.cities.length} cidades`
            : `Alojamento em ${activeGroup.city}`}
        </h2>
        <p>
          {isMultiCity ? (
            <>
              Escolha 1 alojamento em cada cidade. Em baixo pode ver todos no mapa interativo e clicar nos pins de preço
              para abrir cada alojamento.
            </>
          ) : (
            <>
              Check-in a <strong>{formatDatePt(activeGroup.checkIn)}</strong> · check-out a{' '}
              <strong>{formatDatePt(activeGroup.checkOut)}</strong> ({activeGroup.nights}{' '}
              {activeGroup.nights === 1 ? 'noite' : 'noites'}) · as datas seguem os transportes que escolheu.
            </>
          )}
        </p>
      </div>

      <SourceBanner meta={result} />

      {isMultiCity && (
        <div className="card" style={{ padding: '14px 18px', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '10px' }}>
            Cidades da viagem ({chosenCount}/{result.cities.length} alojamentos escolhidos)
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
                      {group.nights} {group.nights === 1 ? 'noite' : 'noites'}
                    </span>
                  </span>
                  <span className="leg-tab-route">
                    {formatDatePt(group.checkIn)} → {formatDatePt(group.checkOut)}
                  </span>
                  <span className="leg-tab-price">
                    {sel
                      ? `${sel.name.slice(0, 22)}${sel.name.length > 22 ? '…' : ''} · ${sel.priceTotal != null ? eur(sel.priceTotal) : ''}`
                      : `${group.options.length} opções disponíveis`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {isMultiCity && (
        <div className="hint-text" style={{ margin: 0, fontWeight: 600 }}>
          A mostrar <strong>{activeGroup.city}</strong>: check-in {formatDatePt(activeGroup.checkIn)} → check-out{' '}
          {formatDatePt(activeGroup.checkOut)} ({activeGroup.nights} {activeGroup.nights === 1 ? 'noite' : 'noites'}).
        </div>
      )}

      {activeGroup.extraPlatforms && activeGroup.extraPlatforms.length > 0 && (
        <div className="action-bar top" style={{ marginBottom: 0 }}>
          <span className="hint-text" style={{ fontWeight: 600 }}>
            Pesquisar também em {activeGroup.city} ({query.adults + query.children}{' '}
            {query.adults + query.children === 1 ? 'pessoa' : 'pessoas'}):
          </span>
          {activeGroup.extraPlatforms.map((plat) => (
            <a
              key={plat.url}
              href={plat.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
              style={{ padding: '7px 12px', fontSize: '0.82rem', textDecoration: 'none' }}
            >
              {plat.title} <ExternalLink size={13} />
            </a>
          ))}
        </div>
      )}

      {activeGroup.options.length === 0 ? (
        <div className="empty">
          Não foram encontrados alojamentos automáticos disponíveis em {activeGroup.city} para estas datas. Use os links
          das plataformas acima para reservar diretamente.
        </div>
      ) : (
        <div className="option-list" role="radiogroup" aria-label={`Opções de alojamento em ${activeGroup.city}`}>
          {activeGroup.options.map((o) => {
            const isSel = selectedByCity[activeGroup.city]?.id === o.id;
            const gmapsUrl =
              o.lat != null && o.lon != null
                ? `https://www.google.com/maps/search/?api=1&query=${o.lat},${o.lon}`
                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${o.name} ${o.city}`)}`;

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
                        <span className="pill pill-green">Mais barato</span>
                      )}
                      {o.availableConfirmed && <span className="pill pill-green">Disponível</span>}
                    </div>
                    <div className="option-meta">
                      {o.kind}
                      {o.stars ? ` · ${o.stars} ★` : ''} · {o.area}
                      {o.rating ? (
                        <>
                          {' '}
                          · <Star size={12} style={{ verticalAlign: '-1px' }} /> {o.rating.toFixed(1)}/10
                        </>
                      ) : null}
                    </div>
                    <div className="option-meta">
                      Check-in a partir das <strong>{o.checkInTime}</strong> · check-out até às{' '}
                      <strong>{o.checkOutTime}</strong>
                    </div>
                    {o.notes && <div className="option-meta">{o.notes}</div>}
                    <div className="option-links">
                      <a
                        href={o.bookingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Ir direto para reserva ({o.providerName || 'Booking.com'}) <ExternalLink size={12} />
                      </a>
                      <button
                        type="button"
                        className="link-btn"
                        onClick={(e) => handleViewOnMap(o, e)}
                      >
                        <MapPin size={13} /> Ver no mapa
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
                          Ver ofertas <ExternalLink size={12} />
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
                        {eur(o.priceTotal)}
                      </div>
                      <div className="price-sub">
                        {o.pricePerNight != null ? `${eur(o.pricePerNight)}/noite` : ''}
                        {o.roomsCount && o.roomsCount > 1 ? ` (${o.roomsCount} quartos)` : ''}
                        {o.providerName ? ` · ${o.providerName}` : ''}
                      </div>
                    </>
                  ) : (
                    <div className="price-sub">Preço no site</div>
                  )}
                  <div className={`radio-dot ${isSel ? 'on' : ''}`} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Mapa interativo no fim da página de alojamentos com pin de preço clicável para a página do alojamento */}
      <LodgingMap
        city={activeGroup.city}
        options={activeGroup.options}
        centerLat={activeGroup.centerLat}
        centerLon={activeGroup.centerLon}
        selectedId={selectedByCity[activeGroup.city]?.id ?? null}
        focusedId={focusedHotelId}
        cheapestPrice={cheapest}
      />

      <div className="action-bar sticky-bar">
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={16} /> Alterar transportes
        </button>
        <div className="action-summary">
          {allCitiesSelected ? (
            <span>
              Alojamento ({chosenCount} {chosenCount === 1 ? 'cidade' : 'cidades'}):{' '}
              <strong>{eur(lodgingTotal)}</strong> · Total viagem:{' '}
              <strong>{eur(transportTotal + lodgingTotal)}</strong>
            </span>
          ) : (
            <span>
              {isMultiCity
                ? `Escolhidos ${chosenCount} de ${result.cities.length} alojamentos`
                : 'Escolha um dos 6 alojamentos para gerar o guia em PDF'}
            </span>
          )}
        </div>
        <button type="button" className="btn btn-primary" disabled={!allCitiesSelected} onClick={onContinue}>
          <FileText size={16} /> Gerar guia de viagem
        </button>
      </div>
    </div>
  );
};
