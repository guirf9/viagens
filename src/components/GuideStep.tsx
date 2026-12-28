import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Car,
  Check,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Heart,
  Lightbulb,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Ticket,
  Wifi,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { fmtTemplate } from '../i18n/translations';
import type { AuthUser, GuideExtraKind, GuideItemKind, TripGuide, TripQuery } from '../types/trip';
import { trackPartnerClick } from '../utils/affiliateLink';
import { localizeDynamicText } from '../utils/localizeDynamic';
import { buildShareUrl } from '../utils/shareTrip';
import { GetYourGuideWidget } from './GetYourGuideWidget';
import { ShareTripBar } from './ShareTripBar';

interface Props {
  query: TripQuery;
  guide: TripGuide;
  user: AuthUser | null;
  routeLabel?: string;
  isSavedFavorite: boolean;
  savingFavorite: boolean;
  isLoggedIn: boolean;
  skippedLodging?: boolean;
  skippedTransport?: boolean;
  hasLodgingStep?: boolean;
  hasTransportStep?: boolean;
  onSaveFavorite: () => void;
  onOpenProfile: () => void;
  onBack: () => void;
  onRestart: () => void;
}

export const GuideStep: React.FC<Props> = ({
  query,
  guide,
  user,
  routeLabel,
  isSavedFavorite,
  savingFavorite,
  isLoggedIn,
  skippedLodging = false,
  skippedTransport = false,
  hasLodgingStep = true,
  hasTransportStep = true,
  onSaveFavorite,
  onOpenProfile,
  onBack,
  onRestart,
}) => {
  const { t, lang, formatMoney } = useI18n();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const localizePrices = (text: string): string =>
    text.replace(/(\d+(?:[.,]\d{1,2})?)\s*(?:EUR|€)\b/g, (_m, num: string) => {
      const val = Number(num.replace(',', '.'));
      return Number.isFinite(val) ? formatMoney(val) : _m;
    });

  const promoCopyLabels: Record<string, { copied: string; label: string }> = {
    pt: { copied: 'copiado!', label: 'Código promo:' },
    en: { copied: 'copied!', label: 'Promo code:' },
    es: { copied: '¡copiado!', label: 'Código promo:' },
    fr: { copied: 'copié !', label: 'Code promo :' },
    de: { copied: 'kopiert!', label: 'Promo-Code:' },
  };
  const promoText = promoCopyLabels[lang] || promoCopyLabels.pt;

  const handleCopyCode = (code: string) => {
    try {
      void navigator.clipboard.writeText(code);
    } catch {
      // fallback silently
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode((cur) => (cur === code ? null : cur)), 2500);
  };

  const kindLabel: Record<GuideItemKind, string> = {
    transporte: t.kindTransporte,
    alojamento: t.kindAlojamento,
    atividade: t.kindAtividade,
    refeicao: t.kindRefeicao,
    aviso: t.kindAviso,
  };

  const totalTripPrice =
    Math.round(((guide.costs.transport ?? 0) + (guide.costs.lodging ?? 0)) * 100) / 100;
  const prodShareUrl = buildShareUrl(query, lang, true);
  const primaryCityName =
    query.tripType === 'multicity'
      ? query.stops[0]?.city?.trim() || guide.attractions[0]?.city || ''
      : query.destination.trim() || guide.attractions[0]?.city || '';

  const handleDownload = async () => {
    setDownloadingPdf(true);
    try {
      const { downloadGuidePdf } = await import('../utils/guidePdf');
      downloadGuidePdf(guide, { user, lang, routeLabel, shareUrl: prodShareUrl });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const renderExtraIcon = (kind: GuideExtraKind) => {
    if (kind === 'atividades') return <Ticket size={18} color="#d46528" />;
    if (kind === 'seguro') return <ShieldCheck size={18} color="#1c7c54" />;
    if (kind === 'esim') return <Wifi size={18} color="#0cafd5" />;
    return <Car size={18} color="#1c5d99" />;
  };

  return (
    <div className="step-panel">
      <div className="step-heading">
        <h2>{guide.title}</h2>
        <p>{guide.subtitle}</p>
      </div>

      <div className="action-bar top">
        <button
          type="button"
          className="btn btn-primary"
          disabled={downloadingPdf}
          onClick={() => void handleDownload()}
        >
          <Download size={17} /> {downloadingPdf ? t.authProcessing : t.downloadPdfFull}
        </button>
        {isSavedFavorite ? (
          <button type="button" className="btn btn-secondary" onClick={onOpenProfile}>
            <Check size={16} color="#1c7c54" /> {t.savedToFavoritesView}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={savingFavorite}
            onClick={onSaveFavorite}
          >
            <Heart size={16} color="#d46528" />{' '}
            {savingFavorite
              ? t.savingLabel
              : isLoggedIn
                ? t.saveToFavorites
                : t.loginToSaveFavorites}
          </button>
        )}
        <span className="hint-text">{guide.sourceNote}</span>
      </div>

      <div className="share-guide-strip">
        <ShareTripBar
          query={query}
          routeLabel={routeLabel || guide.title}
          priceLabel={totalTripPrice > 0 ? formatMoney(totalTripPrice) : null}
        />
      </div>

      {guide.cityOverview && (
        <div className="card summary-card">
          <h3>
            <Compass size={18} style={{ verticalAlign: '-3px', marginRight: '6px' }} />
            {t.aboutDestination}
          </h3>
          <p style={{ margin: 0, fontSize: '0.93rem', lineHeight: 1.6, color: '#334455', whiteSpace: 'pre-line' }}>
            {guide.cityOverview}
          </p>
        </div>
      )}

      <div className="card summary-card">
        <h3>{t.tripSummaryReserves}</h3>
        {(guide.costs.transport != null || guide.costs.lodging != null) && (
          <div className="guide-cost-strip">
            {guide.costs.transport != null && (
              <div className="guide-cost-pill">
                <span>{t.stepTransport}</span>
                <strong>{formatMoney(guide.costs.transport)}</strong>
              </div>
            )}
            {guide.costs.lodging != null && (
              <div className="guide-cost-pill">
                <span>{t.lodgingLabel}</span>
                <strong>{formatMoney(guide.costs.lodging)}</strong>
              </div>
            )}
            <div className="guide-cost-pill total">
              <span>{t.tripTotalLabel}</span>
              <strong>{formatMoney(totalTripPrice)}</strong>
            </div>
          </div>
        )}
        <ul>
          {guide.summaryLines.map((l) => (
            <li key={l}>{localizePrices(localizeDynamicText(l, lang))}</li>
          ))}
        </ul>
        {guide.bookingLinks.length > 0 && (
          <div className="chip-row" style={{ marginTop: '14px' }}>
            {guide.bookingLinks.map((link) => (
              <a
                key={link.url + link.title}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary"
                style={{ padding: '7px 12px', fontSize: '0.82rem', textDecoration: 'none' }}
                onClick={() =>
                  trackPartnerClick({
                    url: link.url,
                    partner: link.title.split('—')[1]?.trim() || link.title,
                    category: /alojamento|stay|lodging|alojamiento|hébergement|unterkunft/i.test(link.title)
                      ? 'lodging'
                      : 'transport',
                    lang,
                  })
                }
              >
                {localizeDynamicText(link.title, lang)} <ExternalLink size={13} />
              </a>
            ))}
          </div>
        )}
      </div>

      {guide.warnings.length > 0 && (
        <div className="source-banner estimate">
          <div className="source-banner-head">
            <AlertTriangle size={17} /> <strong>{t.importantWarnings}</strong>
          </div>
          <ul className="plain-list">
            {guide.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="days">
        {guide.days.map((day) => (
          <section key={day.date} className="card day-card">
            <h3>{day.heading}</h3>
            <ul className="timeline">
              {day.items.map((item, i) => (
                <li key={`${item.time}-${i}`} className={`tl-item kind-${item.kind}`}>
                  <span className="tl-time">{item.time}</span>
                  <div>
                    <div className="tl-title">
                      <span className={`kind-tag kind-${item.kind}`}>{kindLabel[item.kind]}</span> {item.title}
                    </div>
                    {item.details && <div className="tl-details">{localizePrices(item.details)}</div>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {guide.attractions.length > 0 && (
        <div className="card summary-card">
          <h3>
            <MapPin size={18} style={{ verticalAlign: '-3px', marginRight: '6px' }} />
            {fmtTemplate(t.detailedAttractions, { n: guide.attractions.length })}
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
            {guide.attractions.map((a, idx) => (
              <div
                key={`${a.city || ''}-${a.name}-${idx}`}
                style={{
                  border: '1px solid #e3dcd0',
                  borderRadius: '12px',
                  padding: '12px 14px',
                  background: '#fcfbf9',
                }}
              >
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: '0.94rem',
                    marginBottom: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    flexWrap: 'wrap',
                  }}
                >
                  {a.name}
                  {a.city && <span className="pill pill-amber">{a.city}</span>}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#d46528', fontWeight: 600, marginBottom: '6px' }}>
                  {[a.category, a.distanceKm != null ? `${a.distanceKm} ${t.kmFromCenter}` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
                <div style={{ fontSize: '0.82rem', color: '#516170', lineHeight: 1.5 }}>{a.description}</div>
                <div style={{ marginTop: '8px' }}>
                  {(() => {
                    const gygUrl = `https://www.getyourguide.com/s/?q=${encodeURIComponent(`${a.name} ${a.city || ''}`.trim())}&searchSource=3&partner_id=WXOYHKZ&travel_agent=1&cmp=share_to_earn`;
                    return (
                      <a
                        href={gygUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackPartnerClick({
                            url: gygUrl,
                            partner: 'GetYourGuide',
                            category: 'atividades',
                            city: a.city,
                            lang,
                          })
                        }
                        style={{
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          color: '#1c5d99',
                          textDecoration: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <Ticket size={12} /> {t.findTickets} <ExternalLink size={11} />
                      </a>
                    );
                  })()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {guide.extras && guide.extras.length > 0 && (
        <div className="card summary-card">
          <h3>
            <Sparkles size={18} color="#0cafd5" style={{ verticalAlign: '-3px', marginRight: '6px' }} />
            {t.extrasTitle}
          </h3>
          <p className="hint-text" style={{ margin: '0 0 14px' }}>
            {t.extrasSub}
          </p>
          <div className="extras-grid">
            {guide.extras.map((ex, idx) => (
              <div key={`${ex.kind}-${ex.partner}-${idx}`} className="extra-card">
                <div className="extra-head">
                  <span className="extra-icon-wrap">{renderExtraIcon(ex.kind)}</span>
                  {ex.badge && <span className="pill pill-green">{ex.badge}</span>}
                </div>
                <div className="extra-title">{ex.title}</div>
                <p className="extra-desc">{ex.description}</p>
                {ex.promoCode && (
                  <button
                    type="button"
                    className="promo-copy-btn"
                    onClick={() => handleCopyCode(ex.promoCode!)}
                  >
                    {copiedCode === ex.promoCode ? (
                      <>
                        <Check size={13} /> <strong>{ex.promoCode}</strong> {promoText.copied}
                      </>
                    ) : (
                      <>
                        <Copy size={13} /> {promoText.label} <strong>{ex.promoCode}</strong>
                      </>
                    )}
                  </button>
                )}
                <div className="extra-cta-group">
                  <a
                    href={ex.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary extra-cta"
                    onClick={() =>
                      trackPartnerClick({
                        url: ex.url,
                        partner: ex.partner,
                        category: ex.kind,
                        city: ex.city,
                        lang,
                      })
                    }
                  >
                    {ex.ctaLabel} <ExternalLink size={13} />
                  </a>
                  {ex.secondaryCta && (
                    <a
                      href={ex.secondaryCta.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary extra-cta"
                      onClick={() =>
                        trackPartnerClick({
                          url: ex.secondaryCta!.url,
                          partner: ex.secondaryCta!.partner,
                          category: ex.kind,
                          city: ex.city,
                          lang,
                        })
                      }
                    >
                      {ex.secondaryCta.ctaLabel} <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
          <p className="hint-text" style={{ marginTop: '12px', fontSize: '0.76rem' }}>
            {t.extrasZeroFeesNote}
          </p>
        </div>
      )}

      {primaryCityName && (
        <section className="card gyg-widget-card" aria-label={fmtTemplate(t.gygDestWidgetTitle, { city: primaryCityName })}>
          <div className="gyg-widget-head">
            <h3>
              <Ticket size={18} color="#d46528" style={{ verticalAlign: '-3px', marginRight: '6px' }} />
              {fmtTemplate(t.gygDestWidgetTitle, { city: primaryCityName })}
            </h3>
            <p>{t.gygExploreSub}</p>
          </div>
          <GetYourGuideWidget variant="activities" searchQuery={primaryCityName} numberOfItems={3} />
        </section>
      )}

      {(guide.gettingAround || guide.foodAndDrink) && (
        <div className="card summary-card">
          <h3>{t.localPracticalInfo}</h3>
          {guide.gettingAround && (
            <p style={{ margin: '0 0 10px', fontSize: '0.88rem', lineHeight: 1.55, color: '#334455' }}>
              <strong>{t.gettingAround}</strong> {guide.gettingAround}
            </p>
          )}
          {guide.foodAndDrink && (
            <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.55, color: '#334455' }}>
              <strong>{t.gastronomy}</strong> {guide.foodAndDrink}
            </p>
          )}
        </div>
      )}

      <div className="card summary-card">
        <h3>
          <Lightbulb size={17} style={{ verticalAlign: '-3px', marginRight: '6px' }} />
          {t.usefulTips}
        </h3>
        <ul>
          {guide.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </div>

      <div className="action-bar">
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={16} />{' '}
          {hasLodgingStep
            ? t.changeLodging
            : !skippedTransport && hasTransportStep
              ? t.changeTransports
              : skippedLodging && hasTransportStep
                ? t.changeTransports
                : t.changeTrip}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onRestart}>
          <RotateCcw size={16} /> {t.newTrip}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={downloadingPdf}
          onClick={() => void handleDownload()}
        >
          <Download size={16} /> {downloadingPdf ? t.authProcessing : t.downloadPdfShort}
        </button>
      </div>
    </div>
  );
};
