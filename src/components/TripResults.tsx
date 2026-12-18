import React, { useState } from 'react';
import {
  Plane,
  Train,
  BedDouble,
  Check,
  Sparkles,
  Users,
  Calendar,
  Map,
  Send,
  BookmarkCheck,
  ExternalLink,
} from 'lucide-react';
import type {
  CategoryPlan,
  PriceTierId,
  TripPlanResponse,
  TripSearchRequest,
} from '../types/travel';
import {
  buildAccommodationBookingUrl,
  buildCategoryBookingLinks,
  buildTransportBookingUrl,
  type BookingLinkItem,
} from '../utils/bookingLinks';

interface TripResultsProps {
  plan: TripPlanResponse;
  request: TripSearchRequest;
  onRefine: (prompt: string) => void;
  refining: boolean;
}

const formatEur = (amount: number) =>
  new Intl.NumberFormat('pt-PT', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(amount);

export const TripResults: React.FC<TripResultsProps> = ({
  plan,
  request,
  onRefine,
  refining,
}) => {
  const [selectedTier, setSelectedTier] = useState<PriceTierId | null>('regular');
  const [refineInput, setRefineInput] = useState('');
  const [bookedTier, setBookedTier] = useState<CategoryPlan | null>(null);
  const [bookingLinks, setBookingLinks] = useState<BookingLinkItem[]>([]);
  const [popupBlocked, setPopupBlocked] = useState(false);

  const handleSelectAndRedirect = (cat: CategoryPlan) => {
    setSelectedTier(cat.id);
    setBookedTier(cat);
    const links = buildCategoryBookingLinks(cat, request);
    setBookingLinks(links);

    let blockedCount = 0;
    for (const item of links) {
      const win = window.open(item.url, '_blank', 'noopener,noreferrer');
      if (!win) {
        blockedCount += 1;
      }
    }
    setPopupBlocked(blockedCount > 0);
  };

  const handleRefineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refineInput.trim()) return;
    onRefine(refineInput.trim());
    setRefineInput('');
  };

  return (
    <section className="results-section" aria-label="Propostas do Agente IA">
      {/* AI Summary Banner */}
      <div className="ai-summary-banner">
        <div className="ai-summary-top">
          <h2 className="route-title">{plan.summary.routeLabel}</h2>
          <span
            className="meta-pill"
            style={{
              background: plan.livePricingActive ? '#1c7c54' : '#112233',
              color: '#fff',
            }}
          >
            <Sparkles size={14} />
            {plan.livePricingActive
              ? 'Preços ao Vivo (Amadeus)'
              : plan.generatedBy === 'gemini-ai'
                ? 'Gerado por Gemini IA'
                : 'Estimativa Offline (sem API ao vivo)'}
          </span>
        </div>

        <div className="meta-pills">
          <span className="meta-pill">
            <Calendar size={14} />
            {plan.summary.datesLabel}
          </span>
          <span className="meta-pill">
            <Users size={14} />
            {plan.summary.travelersCount}{' '}
            {plan.summary.travelersCount === 1 ? 'viajante' : 'viajantes'} ({plan.summary.ageBreakdown})
          </span>
          <span className="meta-pill">
            <Map size={14} />
            {plan.summary.stayModeLabel}
          </span>
        </div>

        <p style={{ margin: 0, fontSize: '0.92rem', color: '#334455', lineHeight: 1.55 }}>
          <strong>Análise do Agente:</strong> {plan.summary.aiReasoning}
        </p>
      </div>

      {/* Comparação de Transportes */}
      {plan.transportComparisons && plan.transportComparisons.length > 0 && (
        <div
          style={{
            background: '#fff',
            border: '1px solid #e3dcd0',
            borderRadius: '16px',
            padding: '18px 22px',
            marginBottom: '22px',
            boxShadow: '0 2px 10px rgba(17, 34, 51, 0.05)',
          }}
        >
          <h3
            style={{
              margin: '0 0 12px',
              fontSize: '1.25rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Plane size={18} color="#d46528" />
            Comparação de Transportes (Ida e Volta)
          </h3>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '12px',
            }}
          >
            {plan.transportComparisons.map((opt, i) => {
              const link = buildTransportBookingUrl(
                {
                  legType: 'ida',
                  from: request.origin,
                  to: request.mainDestination,
                  mode: opt.mode,
                  provider: opt.provider,
                  classLabel: opt.mode,
                  duration: opt.duration,
                  scheduleHint: '',
                  price: opt.estimatedRoundTripPrice,
                  notes: '',
                },
                request
              );
              return (
                <div
                  key={i}
                  style={{
                    border: '1px solid #e3dcd0',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    background: '#fcfbf9',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                    <span>{opt.provider}</span>
                    <span>
                      {opt.isLivePrice ? '' : '~'}
                      {formatEur(opt.estimatedRoundTripPrice)}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#516170' }}>
                    {opt.mode} · {opt.duration} · {opt.stopsLabel}
                  </div>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      marginTop: 'auto',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      color: '#1c5d99',
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    Ver na {link.providerName}
                    <ExternalLink size={12} />
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Booked / Selected confirmation with direct booking tabs */}
      {bookedTier && (
        <div
          style={{
            marginBottom: '20px',
            padding: '18px 20px',
            borderRadius: '14px',
            background: '#eef8f3',
            border: '1px solid #9fd4bc',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              marginBottom: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <BookmarkCheck size={22} color="#1c7c54" />
              <div>
                <strong style={{ color: '#112233' }}>
                  Proposta {bookedTier.name} selecionada — Sites de reserva abertos em novos separadores!
                </strong>
                <div style={{ fontSize: '0.85rem', color: '#334455' }}>
                  Total estimado de {formatEur(bookedTier.totalPrice)} ({formatEur(bookedTier.pricePerPerson)} / pessoa) para {plan.summary.routeLabel}.
                  {popupBlocked &&
                    ' (O navegador bloqueou alguns separadores automáticos — use os botões abaixo para abrir os restantes.)'}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '7px 14px', fontSize: '0.82rem' }}
              onClick={() => setBookedTier(null)}
            >
              Fechar
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {bookingLinks.map((item, idx) => (
              <a
                key={idx}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary"
                style={{
                  padding: '8px 13px',
                  fontSize: '0.82rem',
                  textDecoration: 'none',
                  background: '#fff',
                }}
              >
                {item.kind === 'transporte' ? <Plane size={14} /> : <BedDouble size={14} />}
                <span>
                  {item.providerName}: {item.label}
                </span>
                <ExternalLink size={13} />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Single Cheapest Option */}
      <div
        className="tiers-grid"
        style={{ gridTemplateColumns: 'minmax(0, 1fr)', maxWidth: '760px', margin: '0 auto' }}
      >
        {plan.categories.slice(0, 1).map((cat) => {
          const isSelected = selectedTier === cat.id;
          return (
            <article
              key={cat.id}
              className={`tier-card ${cat.id}`}
              style={
                isSelected
                  ? { outline: '2px solid #112233', outlineOffset: '2px' }
                  : undefined
              }
            >
              <div>
                <span className={`tier-badge ${cat.id}`}>{cat.badge}</span>
                <h3
                  style={{
                    fontSize: '1.7rem',
                    margin: '8px 0 4px',
                    fontWeight: 700,
                  }}
                >
                  {cat.name}
                </h3>
                <p style={{ margin: 0, fontSize: '0.85rem', color: '#516170' }}>
                  {cat.tagline}
                </p>
              </div>

              <div className="tier-price-box">
                <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#516170', marginBottom: '2px' }}>
                  Estimativa indicativa
                </div>
                <div className="tier-total">~{formatEur(cat.totalPrice)}</div>
                <div className="tier-subprice">
                  ~{formatEur(cat.pricePerPerson)} por pessoa · Transportes{' '}
                  {formatEur(cat.transportTotal)} + Alojamento{' '}
                  {formatEur(cat.accommodationTotal)}
                </div>
              </div>

              {/* Transportes */}
              <div>
                <h4 className="tier-block-title">
                  {cat.transports.some((t) => t.mode.toLowerCase().includes('comboio')) ? (
                    <Train size={15} />
                  ) : (
                    <Plane size={15} />
                  )}
                  Transportes ({cat.transports.length}{' '}
                  {cat.transports.length === 1 ? 'etapa' : 'etapas'})
                </h4>
                {cat.transports.map((leg, i) => {
                  const link = buildTransportBookingUrl(leg, request);
                  return (
                    <div key={i} className="leg-item">
                      <div className="leg-top">
                        <span>
                          {leg.from} → {leg.to}
                        </span>
                        <span>{formatEur(leg.price)}</span>
                      </div>
                      <div className="leg-meta">
                        <strong>{leg.mode}</strong> · {leg.provider} ({leg.classLabel})
                        <br />
                        {leg.duration} · {leg.scheduleHint}
                        <br />
                        <span>{leg.notes}</span>
                        <div style={{ marginTop: '5px' }}>
                          <a
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              color: '#1c5d99',
                              fontWeight: 600,
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            Reservar em {link.providerName}
                            <ExternalLink size={12} />
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Alojamentos */}
              <div>
                <h4 className="tier-block-title">
                  <BedDouble size={15} />
                  Alojamentos ({cat.accommodations.length}{' '}
                  {cat.accommodations.length === 1 ? 'estadia' : 'estadias'})
                </h4>
                {cat.accommodations.map((stay, i) => {
                  const link = buildAccommodationBookingUrl(stay, request);
                  return (
                    <div key={i} className="stay-item">
                      <div className="stay-top">
                        <span>
                          {stay.city} ({stay.nights}{' '}
                          {stay.nights === 1 ? 'noite' : 'noites'})
                        </span>
                        <span>{formatEur(stay.totalPrice)}</span>
                      </div>
                      <div className="stay-meta">
                        <strong>{stay.hotelName}</strong> · {stay.categoryLabel}
                        <br />
                        Zona: {stay.zone} · {stay.boardType}
                        <br />
                        Quarto: {stay.roomSetup} ({formatEur(stay.pricePerNight)}/noite)
                        <div style={{ marginTop: '5px' }}>
                          <a
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              color: '#1c5d99',
                              fontWeight: 600,
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            Ver alojamento em {link.providerName}
                            <ExternalLink size={12} />
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Inclui */}
              <div>
                <h4 className="tier-block-title">Vantagens incluídas</h4>
                <ul className="perks-list">
                  {cat.includedPerks.map((perk, idx) => (
                    <li key={idx}>
                      <Check size={15} color="#1c7c54" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="ai-tip-box">
                <strong>Conselho IA:</strong> {cat.aiTip}
              </div>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleSelectAndRedirect(cat)}
              >
                <ExternalLink size={16} />
                {bookedTier?.id === cat.id
                  ? 'Selecionada — Abrir sites de reserva'
                  : 'Reservar Opção Mais Barata'}
              </button>
            </article>
          );
        })}
      </div>

      {/* Refine with AI Agent */}
      <form className="refine-bar" onSubmit={handleRefineSubmit}>
        <Sparkles size={18} color="#d46528" />
        <input
          className="input"
          type="text"
          placeholder="Pedir ajuste ao Agente IA (ex: 'Prefiro viajar de comboio', 'Quero hotel com piscina para as crianças')..."
          value={refineInput}
          onChange={(e) => setRefineInput(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={refining}>
          <Send size={15} />
          {refining ? 'A recalcular...' : 'Ajustar Propostas'}
        </button>
        <div className="chip-row" style={{ width: '100%', marginTop: 0 }}>
          {[
            'Prefiro viajar de autocarro',
            'Prefiro viajar de comboio',
            'Quero hotel com piscina',
            'Focar em zonas centrais',
          ].map(
            (suggestion) => (
              <button
                key={suggestion}
                type="button"
                className="chip"
                onClick={() => onRefine(suggestion)}
                disabled={refining}
              >
                {suggestion}
              </button>
            )
          )}
        </div>
      </form>
    </section>
  );
};
