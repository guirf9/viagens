import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Compass,
  Download,
  ExternalLink,
  Heart,
  Lightbulb,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import type { GuideItemKind, TripGuide } from '../types/trip';
import { downloadGuidePdf } from '../utils/guidePdf';

const KIND_LABEL: Record<GuideItemKind, string> = {
  transporte: 'Transporte',
  alojamento: 'Alojamento',
  atividade: 'Ponto Turístico',
  refeicao: 'Refeição',
  aviso: 'Aviso',
};

interface Props {
  guide: TripGuide;
  isSavedFavorite: boolean;
  savingFavorite: boolean;
  isLoggedIn: boolean;
  onSaveFavorite: () => void;
  onOpenProfile: () => void;
  onBack: () => void;
  onRestart: () => void;
}

export const GuideStep: React.FC<Props> = ({
  guide,
  isSavedFavorite,
  savingFavorite,
  isLoggedIn,
  onSaveFavorite,
  onOpenProfile,
  onBack,
  onRestart,
}) => (
  <div className="step-panel">
    <div className="step-heading">
      <h2>{guide.title}</h2>
      <p>{guide.subtitle}</p>
    </div>

    <div className="action-bar top">
      <button type="button" className="btn btn-primary" onClick={() => downloadGuidePdf(guide)}>
        <Download size={17} /> Descarregar guia completo em PDF
      </button>
      {isSavedFavorite ? (
        <button type="button" className="btn btn-secondary" onClick={onOpenProfile}>
          <Check size={16} color="#1c7c54" /> Guardada nos favoritos · Ver perfil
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
            ? 'A guardar…'
            : isLoggedIn
              ? 'Guardar viagem nos favoritos'
              : 'Entrar para guardar nos favoritos'}
        </button>
      )}
      <span className="hint-text">{guide.sourceNote}</span>
    </div>

    {guide.cityOverview && (
      <div className="card summary-card">
        <h3>
          <Compass size={18} style={{ verticalAlign: '-3px', marginRight: '6px' }} />
          Sobre o destino
        </h3>
        <p style={{ margin: 0, fontSize: '0.93rem', lineHeight: 1.6, color: '#334455', whiteSpace: 'pre-line' }}>
          {guide.cityOverview}
        </p>
      </div>
    )}

    <div className="card summary-card">
      <h3>Resumo da viagem e reservas</h3>
      <ul>
        {guide.summaryLines.map((l) => (
          <li key={l}>{l}</li>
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
            >
              {link.title} <ExternalLink size={13} />
            </a>
          ))}
        </div>
      )}
    </div>

    {guide.warnings.length > 0 && (
      <div className="source-banner estimate">
        <div className="source-banner-head">
          <AlertTriangle size={17} /> <strong>Avisos importantes</strong>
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
                    <span className={`kind-tag kind-${item.kind}`}>{KIND_LABEL[item.kind]}</span> {item.title}
                  </div>
                  {item.details && <div className="tl-details">{item.details}</div>}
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
          Pontos turísticos detalhados ({guide.attractions.length})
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
              <div style={{ fontWeight: 700, fontSize: '0.94rem', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                {a.name}
                {a.city && <span className="pill pill-amber">{a.city}</span>}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#d46528', fontWeight: 600, marginBottom: '6px' }}>
                {[a.category, a.distanceKm != null ? `${a.distanceKm} km do centro` : null]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
              <div style={{ fontSize: '0.82rem', color: '#516170', lineHeight: 1.5 }}>
                {a.description}
              </div>
            </div>
          ))}
        </div>
      </div>
    )}

    {(guide.gettingAround || guide.foodAndDrink) && (
      <div className="card summary-card">
        <h3>Informação prática local</h3>
        {guide.gettingAround && (
          <p style={{ margin: '0 0 10px', fontSize: '0.88rem', lineHeight: 1.55, color: '#334455' }}>
            <strong>Como circular:</strong> {guide.gettingAround}
          </p>
        )}
        {guide.foodAndDrink && (
          <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.55, color: '#334455' }}>
            <strong>Gastronomia:</strong> {guide.foodAndDrink}
          </p>
        )}
      </div>
    )}

    <div className="card summary-card">
      <h3>
        <Lightbulb size={17} style={{ verticalAlign: '-3px', marginRight: '6px' }} />
        Dicas úteis
      </h3>
      <ul>
        {guide.tips.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </div>

    <div className="action-bar">
      <button type="button" className="btn btn-secondary" onClick={onBack}>
        <ArrowLeft size={16} /> Alterar alojamento
      </button>
      <button type="button" className="btn btn-secondary" onClick={onRestart}>
        <RotateCcw size={16} /> Nova viagem
      </button>
      <button type="button" className="btn btn-primary" onClick={() => downloadGuidePdf(guide)}>
        <Download size={16} /> Descarregar PDF
      </button>
    </div>
  </div>
);
