import React from 'react';
import { ArrowLeft, ExternalLink, FileText, Star } from 'lucide-react';
import type { LodgingOption, LodgingSearchResult, TripQuery } from '../types/trip';
import { formatDatePt } from '../utils/dates';
import { SourceBanner, eur } from './shared';

interface Props {
  query: TripQuery;
  result: LodgingSearchResult;
  transportTotal: number;
  selected: LodgingOption | null;
  onSelect: (l: LodgingOption) => void;
  onBack: () => void;
  onContinue: () => void;
}

export const LodgingStep: React.FC<Props> = ({
  query,
  result,
  transportTotal,
  selected,
  onSelect,
  onBack,
  onContinue,
}) => {
  const priced = result.options.filter((o) => o.priceTotal != null);
  const cheapest = priced.length > 0 ? Math.min(...priced.map((o) => o.priceTotal as number)) : null;

  return (
    <div className="step-panel">
      <div className="step-heading">
        <h2>Alojamento em {query.destination}</h2>
        <p>
          Check-in a <strong>{formatDatePt(result.checkIn)}</strong> · check-out a{' '}
          <strong>{formatDatePt(result.checkOut)}</strong> ({result.nights} {result.nights === 1 ? 'noite' : 'noites'}) · as
          datas seguem os transportes que escolheu.
        </p>
      </div>

      <SourceBanner meta={result} />

      {result.extraPlatforms && result.extraPlatforms.length > 0 && (
        <div className="action-bar top" style={{ marginBottom: 0 }}>
          <span className="hint-text" style={{ fontWeight: 600 }}>
            Pesquisar também nestes sites com as suas datas ({query.adults + query.children}{' '}
            {query.adults + query.children === 1 ? 'pessoa' : 'pessoas'}):
          </span>
          {result.extraPlatforms.map((plat) => (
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

      <div className="option-list" role="radiogroup" aria-label="Opções de alojamento">
        {result.options.map((o) => {
          const isSel = selected?.id === o.id;
          return (
            <div
              key={o.id}
              className={`option-card ${isSel ? 'selected' : ''}`}
              role="radio"
              aria-checked={isSel}
              tabIndex={0}
              onClick={() => onSelect(o)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(o);
                }
              }}
            >
              <div className="option-main">
                <div className="option-body">
                  <div className="option-title">
                    {o.name}
                    {cheapest != null && o.priceTotal === cheapest && <span className="pill pill-green">Mais barato</span>}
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
                    Check-in a partir das <strong>{o.checkInTime}</strong> · check-out até às <strong>{o.checkOutTime}</strong>
                  </div>
                  {o.notes && <div className="option-meta">{o.notes}</div>}
                  <div className="option-links">
                    <a href={o.bookingUrl} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                      Ir direto para reserva (Booking.com) <ExternalLink size={12} />
                    </a>
                    {o.directHotelUrl && (
                      <a href={o.directHotelUrl} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                        Ver ofertas ({o.providerName || 'TripAdvisor'}) <ExternalLink size={12} />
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

      <div className="action-bar sticky-bar">
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={16} /> Alterar transportes
        </button>
        <div className="action-summary">
          {selected ? (
            <span>
              <strong>{selected.name}</strong>
              {selected.priceTotal != null
                ? ` (${eur(selected.priceTotal)}) · Total viagem: `
                : ' · Transporte: '}
              <strong>{eur(transportTotal + (selected.priceTotal ?? 0))}</strong>
            </span>
          ) : (
            <span>Escolha um dos 6 alojamentos para gerar o guia em PDF</span>
          )}
        </div>
        <button type="button" className="btn btn-primary" disabled={!selected} onClick={onContinue}>
          <FileText size={16} /> Gerar guia de viagem
        </button>
      </div>
    </div>
  );
};
