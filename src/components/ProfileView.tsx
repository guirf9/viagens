import React from 'react';
import {
  ArrowLeft,
  Building2,
  Download,
  ExternalLink,
  FileText,
  Heart,
  LogOut,
  Plane,
  Trash2,
} from 'lucide-react';
import type { AuthUser, SavedFavoriteTrip } from '../types/trip';
import { formatDatePt } from '../utils/dates';
import { downloadGuidePdf } from '../utils/guidePdf';
import { eur } from './shared';

interface Props {
  user: AuthUser;
  favorites: SavedFavoriteTrip[];
  loadingFavorites: boolean;
  onOpenTrip: (trip: SavedFavoriteTrip) => void;
  onDeleteFavorite: (id: string) => void;
  onBackToPlanner: () => void;
  onLogout: () => void;
}

export const ProfileView: React.FC<Props> = ({
  user,
  favorites,
  loadingFavorites,
  onOpenTrip,
  onDeleteFavorite,
  onBackToPlanner,
  onLogout,
}) => {
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="step-panel">
      <div className="card profile-header-card">
        <div className="profile-identity">
          <div className="profile-avatar" aria-hidden="true">
            {initials || 'FT'}
          </div>
          <div>
            <h2>{user.name}</h2>
            <p>{user.email}</p>
            <div className="chip-row" style={{ marginTop: '6px' }}>
              <span className="pill pill-green">
                <Heart size={11} style={{ verticalAlign: '-1px', marginRight: '3px' }} />
                {favorites.length} {favorites.length === 1 ? 'viagem guardada' : 'viagens guardadas'}
              </span>
            </div>
          </div>
        </div>
        <div className="profile-header-actions">
          <button type="button" className="btn btn-secondary" onClick={onBackToPlanner}>
            <ArrowLeft size={16} /> Voltar ao planeador
          </button>
          <button type="button" className="btn btn-secondary" onClick={onLogout}>
            <LogOut size={16} /> Sair
          </button>
        </div>
      </div>

      <div className="step-heading">
        <h2>As suas viagens favoritas</h2>
        <p>
          Cada viagem guardada conserva os transportes escolhidos, os alojamentos com links diretos e o guia completo em PDF.
        </p>
      </div>

      {loadingFavorites ? (
        <div className="card loading-panel">
          <div className="spinner" />
          <div>
            <strong>A carregar favoritos…</strong>
            <p>A obter as suas viagens guardadas.</p>
          </div>
        </div>
      ) : favorites.length === 0 ? (
        <div className="card summary-card" style={{ textAlign: 'center', padding: '36px 24px' }}>
          <img src="/logo-mark.png" alt="FairTryp" style={{ width: '54px', height: '54px', marginBottom: '10px' }} />
          <h3 style={{ marginBottom: '6px' }}>Ainda não tem viagens guardadas</h3>
          <p className="hint-text" style={{ maxWidth: '460px', margin: '0 auto 18px' }}>
            Pesquise os seus transportes e alojamentos no planeador FairTryp, gere o guia em PDF e clique em{' '}
            <strong>Guardar nos favoritos</strong> para manter tudo organizado aqui.
          </p>
          <button type="button" className="btn btn-primary" onClick={onBackToPlanner}>
            Planear primeira viagem
          </button>
        </div>
      ) : (
        <div className="favorites-grid">
          {favorites.map((fav) => (
            <article key={fav.id} className="card favorite-card">
              <div className="favorite-head">
                <div>
                  <div className="favorite-title">{fav.title}</div>
                  <div className="favorite-route">{fav.routeLabel}</div>
                  <div className="option-meta">
                    {fav.datesLabel} · Guardada a {formatDatePt(fav.createdAt.slice(0, 10))}
                  </div>
                </div>
                <div className="favorite-price-box">
                  <div className="price-value">{eur(fav.totalPrice)}</div>
                  <div className="price-sub">total estimado</div>
                </div>
              </div>

              <div className="favorite-sections">
                <div className="favorite-subblock">
                  <div className="favorite-subhead">
                    <Plane size={14} color="#1c5d99" /> Transportes ({fav.selectedTransports.length})
                  </div>
                  <ul>
                    {fav.selectedTransports.map((t) => (
                      <li key={t.id}>
                        <span>
                          <strong>{t.provider}</strong> · {t.from} → {t.to} ({formatDatePt(t.date)} {t.departTime}→
                          {t.arriveTime}) · <strong>{eur(t.priceTotal)}</strong>
                        </span>
                        <a href={t.bookingUrl} target="_blank" rel="noopener noreferrer">
                          Reservar <ExternalLink size={11} />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="favorite-subblock">
                  <div className="favorite-subhead">
                    <Building2 size={14} color="#1c7c54" /> Alojamentos ({fav.selectedLodgings.length})
                  </div>
                  <ul>
                    {fav.selectedLodgings.map((l) => (
                      <li key={l.id}>
                        <span>
                          <strong>{l.name}</strong> ({l.city}) · Check-in {l.checkInTime} / Check-out {l.checkOutTime}
                          {l.priceTotal != null ? (
                            <>
                              {' '}
                              · <strong>{eur(l.priceTotal)}</strong>
                            </>
                          ) : null}
                        </span>
                        <a href={l.bookingUrl} target="_blank" rel="noopener noreferrer">
                          Alojamento <ExternalLink size={11} />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="favorite-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: '8px 14px', fontSize: '0.84rem' }}
                  onClick={() => onOpenTrip(fav)}
                >
                  <FileText size={15} /> Ver guia completo
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '8px 14px', fontSize: '0.84rem' }}
                  onClick={() => downloadGuidePdf(fav.guide)}
                >
                  <Download size={15} /> Descarregar PDF
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-danger-outline"
                  style={{ padding: '8px 12px', fontSize: '0.84rem', marginLeft: 'auto' }}
                  onClick={() => onDeleteFavorite(fav.id)}
                >
                  <Trash2 size={14} /> Remover
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
