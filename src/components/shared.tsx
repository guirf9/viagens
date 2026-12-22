import React from 'react';
import { CheckCircle2, ExternalLink } from 'lucide-react';
import type { SearchMeta } from '../types/trip';

export const eur = (n: number) =>
  new Intl.NumberFormat('pt-PT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);

export const SourceBanner: React.FC<{ meta: SearchMeta }> = ({ meta }) => (
  <div className="source-banner online">
    <div className="source-banner-head">
      <CheckCircle2 size={17} />
      <strong>Pesquisa online em tempo real</strong>
    </div>
    <p>{meta.note}</p>
    {meta.sources.length > 0 && (
      <div className="source-links">
        <span>Fontes consultadas:</span>
        {meta.sources.map((s) => (
          <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">
            {s.title.length > 40 ? `${s.title.slice(0, 40)}…` : s.title} <ExternalLink size={11} />
          </a>
        ))}
      </div>
    )}
  </div>
);

export const LoadingPanel: React.FC<{ title: string; detail: string }> = ({ title, detail }) => (
  <div className="card loading-panel" role="status" aria-live="polite">
    <div className="spinner" />
    <div>
      <strong>{title}</strong>
      <p>{detail}</p>
    </div>
  </div>
);

const STEPS = ['Viagem', 'Transportes', 'Alojamento', 'Guia PDF'];

export const Stepper: React.FC<{ current: number; maxReached: number; onGo: (step: number) => void }> = ({
  current,
  maxReached,
  onGo,
}) => (
  <ol className="stepper-bar">
    {STEPS.map((label, i) => {
      const n = i + 1;
      const state = n === current ? 'current' : n <= maxReached ? 'done' : 'todo';
      return (
        <li key={label} className={`step ${state}`}>
          <button type="button" disabled={n > maxReached || n === current} onClick={() => onGo(n)}>
            <span className="step-dot">{n}</span>
            <span className="step-label">{label}</span>
          </button>
        </li>
      );
    })}
  </ol>
);
