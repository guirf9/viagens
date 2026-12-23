import type { AppLanguage } from '../types/trip';

export type ClickCategory = 'transport' | 'lodging' | 'atividades' | 'seguro' | 'esim' | 'transfer' | 'other';

function isHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

/**
 * Regista o clique de parceiro em /api/affiliate/click sem alterar o href direto do link,
 * permitindo que o script Travelpayouts Emerald/LinkSwitcher converta automaticamente
 * todos os links de parceiros na página em links de afiliado.
 */
export function trackPartnerClick(args: {
  url: string;
  partner: string;
  category: ClickCategory;
  city?: string;
  lang?: AppLanguage;
}): void {
  if (!isHttpUrl(args.url)) return;
  const payload = JSON.stringify({
    url: args.url,
    partner: args.partner.slice(0, 60),
    category: args.category,
    city: args.city?.slice(0, 60) || '',
    lang: args.lang || 'pt',
  });
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon('/api/affiliate/click', blob);
      return;
    }
    void fetch('/api/affiliate/click', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore tracking errors
  }
}

/**
 * Link rastreado via redirecionador `/go?...` (usado nos PDFs e em aberturas programáticas via window.open
 * onde o LinkSwitcher do browser não reescreve a âncora <a>).
 */
export function trackedLink(args: {
  url: string;
  partner: string;
  category: ClickCategory;
  city?: string;
  lang?: AppLanguage;
}): string {
  if (!isHttpUrl(args.url)) return args.url;
  const p = new URLSearchParams({
    u: args.url,
    p: args.partner.slice(0, 60),
    c: args.category,
  });
  if (args.city) p.set('city', args.city.slice(0, 60));
  if (args.lang) p.set('lang', args.lang);
  return `/go?${p.toString()}`;
}

/** Versão absoluta `https://fairtryp.com/go?...` usada nos links clicáveis dentro do PDF descarregado. */
export function trackedAbsoluteLink(args: {
  url: string;
  partner: string;
  category: ClickCategory;
  city?: string;
  lang?: AppLanguage;
}): string {
  if (!isHttpUrl(args.url)) return args.url;
  return `https://fairtryp.com${trackedLink(args)}`;
}
