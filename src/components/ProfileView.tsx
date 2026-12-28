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
import { useI18n } from '../i18n';
import type { AuthUser, SavedFavoriteTrip } from '../types/trip';
import { trackPartnerClick } from '../utils/affiliateLink';
import { localizeDynamicText } from '../utils/localizeDynamic';
import { buildShareUrl } from '../utils/shareTrip';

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
  const { t, lang, formatMoney, formatDate } = useI18n();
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
                {favorites.length} {favorites.length === 1 ? t.savedTripSingular : t.savedTripPlural}
              </span>
            </div>
          </div>
        </div>
        <div className="profile-header-actions">
          <button type="button" className="btn btn-secondary" onClick={onBackToPlanner}>
            <ArrowLeft size={16} /> {t.backToPlanner}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onLogout}>
            <LogOut size={16} /> {t.navLogout}
          </button>
        </div>
      </div>

      <div className="step-heading">
        <h2>{t.yourFavoritesTitle}</h2>
        <p>{t.yourFavoritesSub}</p>
      </div>

      {loadingFavorites ? (
        <div className="card loading-panel">
          <div className="spinner" />
          <div>
            <strong>{t.loadingFavorites}</strong>
            <p>{t.loadingFavoritesSub}</p>
          </div>
        </div>
      ) : favorites.length === 0 ? (
        <div className="card summary-card" style={{ textAlign: 'center', padding: '36px 24px' }}>
          <img src="/logo-mark.png" alt="FairTryp" style={{ width: '54px', height: '54px', marginBottom: '10px' }} />
          <h3 style={{ marginBottom: '6px' }}>{t.noFavoritesTitle}</h3>
          <p className="hint-text" style={{ maxWidth: '460px', margin: '0 auto 18px' }}>
            {t.noFavoritesSub}
          </p>
          <button type="button" className="btn btn-primary" onClick={onBackToPlanner}>
            {t.planFirstTrip}
          </button>
        </div>
      ) : (
        <div className="favorites-grid">
          {favorites.map((fav) => (
            <article key={fav.id} className="card favorite-card">
              <div className="favorite-head">
                <div>
                  <div className="favorite-title">{localizeDynamicText(fav.title, lang)}</div>
                  <div className="favorite-route">{localizeDynamicText(fav.routeLabel, lang)}</div>
                  <div className="option-meta">
                    {localizeDynamicText(fav.datesLabel, lang)} · {t.savedOn} {formatDate(fav.createdAt.slice(0, 10))}
                  </div>
                </div>
                <div className="favorite-price-box">
                  <div className="price-value">{formatMoney(fav.totalPrice)}</div>
                  <div className="price-sub">{t.estimatedTotal}</div>
                </div>
              </div>

              <div className="favorite-sections">
                <div className="favorite-subblock">
                  <div className="favorite-subhead">
                    <Plane size={14} color="#1c5d99" /> {t.transportsWord} ({fav.selectedTransports.length})
                  </div>
                  <ul>
                    {fav.selectedTransports.length === 0 ? (
                      <li style={{ color: 'var(--ink-soft)' }}>{t.noTransportIncluded}</li>
                    ) : (
                      fav.selectedTransports.map((tr) =>
                        tr.segments && tr.segments.length >= 2 ? (
                          tr.segments.map((seg, sIdx) => (
                            <li key={`${tr.id}-s${sIdx}`}>
                              <span>
                                <strong>
                                  {localizeDynamicText(seg.provider, lang)} ({sIdx + 1}/2)
                                </strong>{' '}
                                · {seg.from} → {seg.to} ({formatDate(seg.date)} {seg.departTime}→{seg.arriveTime}) ·{' '}
                                <strong>{formatMoney(seg.priceTotal)}</strong>
                              </span>
                              <a
                                href={seg.bookingUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() =>
                                  trackPartnerClick({
                                    url: seg.bookingUrl,
                                    partner: seg.provider,
                                    category: 'transport',
                                    city: seg.to,
                                    lang,
                                  })
                                }
                              >
                                {t.bookLink} <ExternalLink size={11} />
                              </a>
                            </li>
                          ))
                        ) : (
                          <li key={tr.id}>
                            <span>
                              <strong>{localizeDynamicText(tr.provider, lang)}</strong> · {tr.from} → {tr.to} ({formatDate(tr.date)} {tr.departTime}→
                              {tr.arriveTime}) · <strong>{formatMoney(tr.priceTotal)}</strong>
                            </span>
                            <a
                              href={tr.bookingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() =>
                                trackPartnerClick({
                                  url: tr.bookingUrl,
                                  partner: tr.provider,
                                  category: 'transport',
                                  city: tr.to,
                                  lang,
                                })
                              }
                            >
                              {t.bookLink} <ExternalLink size={11} />
                            </a>
                          </li>
                        )
                      )
                    )}
                  </ul>
                </div>

                <div className="favorite-subblock">
                  <div className="favorite-subhead">
                    <Building2 size={14} color="#1c7c54" /> {t.lodgingsWord} ({fav.selectedLodgings.length})
                  </div>
                  <ul>
                    {fav.selectedLodgings.length === 0 ? (
                      <li style={{ color: 'var(--ink-soft)' }}>{t.noLodgingIncluded}</li>
                    ) : (
                      fav.selectedLodgings.map((l) => (
                        <li key={l.id}>
                          <span>
                            <strong>{l.name}</strong> ({l.city}) · Check-in {l.checkInTime} / Check-out {l.checkOutTime}
                            {l.priceTotal != null ? (
                              <>
                                {' '}
                                · <strong>{formatMoney(l.priceTotal)}</strong>
                              </>
                            ) : null}
                          </span>
                          <a
                            href={l.bookingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              trackPartnerClick({
                                url: l.bookingUrl,
                                partner: l.providerName || 'Booking.com',
                                category: 'lodging',
                                city: l.city,
                                lang,
                              })
                            }
                          >
                            {t.lodgingLink} <ExternalLink size={11} />
                          </a>
                        </li>
                      ))
                    )}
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
                  <FileText size={15} /> {t.openFullGuide}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '8px 14px', fontSize: '0.84rem' }}
                  onClick={async () => {
                    const { downloadGuidePdf } = await import('../utils/guidePdf');
                    downloadGuidePdf(fav.guide, {
                      user,
                      lang,
                      routeLabel: fav.routeLabel,
                      shareUrl: buildShareUrl(fav.query, lang, true),
                    });
                  }}
                >
                  <Download size={15} /> {t.downloadPdfShort}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-danger-outline"
                  style={{ padding: '8px 12px', fontSize: '0.84rem', marginLeft: 'auto' }}
                  onClick={() => onDeleteFavorite(fav.id)}
                >
                  <Trash2 size={14} /> {t.removeBtn}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
