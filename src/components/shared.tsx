import React from 'react';
import { CheckCircle2, ExternalLink } from 'lucide-react';
import { useI18n } from '../i18n';
import type { SearchMeta } from '../types/trip';
import { localizeDynamicText } from '../utils/localizeDynamic';

export const eur = (n: number) =>
  new Intl.NumberFormat('pt-PT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);

export const SourceBanner: React.FC<{ meta: SearchMeta }> = ({ meta }) => {
  const { t, lang } = useI18n();
  return (
    <div className="source-banner online">
      <div className="source-banner-head">
        <CheckCircle2 size={17} />
        <strong>{t.liveSearchHeader}</strong>
      </div>
      <p>{localizeDynamicText(meta.note, lang)}</p>
      {meta.sources.length > 0 && (
        <div className="source-links">
          <span>{t.sourcesConsulted}</span>
          {meta.sources.map((s) => {
            const label = localizeDynamicText(s.title, lang);
            return (
              <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">
                {label.length > 42 ? `${label.slice(0, 42)}…` : label} <ExternalLink size={11} />
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const LoadingPanel: React.FC<{ title: string; detail: string }> = ({ title, detail }) => (
  <div className="card loading-panel" role="status" aria-live="polite">
    <div className="spinner" />
    <div>
      <strong>{title}</strong>
      <p>{detail}</p>
    </div>
  </div>
);

export const Stepper: React.FC<{
  current: number;
  maxReached: number;
  skippedSteps?: number[];
  onGo: (step: number) => void;
}> = ({ current, maxReached, skippedSteps = [], onGo }) => {
  const { t } = useI18n();
  const steps = [t.stepTrip, t.stepTransport, t.stepLodging, t.stepGuide];

  return (
    <ol className="stepper-bar">
      {steps.map((label, i) => {
        const n = i + 1;
        const isSkipped = skippedSteps.includes(n);
        const state = isSkipped ? 'skipped' : n === current ? 'current' : n <= maxReached ? 'done' : 'todo';
        return (
          <li key={label} className={`step ${state}`}>
            <button type="button" disabled={isSkipped || n > maxReached || n === current} onClick={() => onGo(n)}>
              <span className="step-dot">{isSkipped ? '–' : n}</span>
              <span className="step-label">{label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
};
