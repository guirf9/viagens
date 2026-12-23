import type { AppLanguage } from '../types/trip';

export type ClickCategory = 'transport' | 'lodging' | 'atividades' | 'seguro' | 'esim' | 'transfer' | 'other';

function isHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

/**
 * Converte um link de parceiro num link rastreado `/go?...` (no browser)
 * que aplica os IDs de afiliado configurados no Cloudflare Worker e regista o clique na D1.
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
