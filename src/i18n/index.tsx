import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { AppCurrency, AppLanguage } from '../types/trip';
import { formatDateLocale } from '../utils/dates';
import { LANGUAGE_META, MONTH_NAMES_BY_LANG, TRANSLATIONS, type Translations } from './translations';

const LANG_KEY = 'fairtryp_lang';
const CURR_KEY = 'fairtryp_currency';

const VALID_LANGS: AppLanguage[] = ['pt', 'en', 'es', 'fr', 'de'];
const VALID_CURRENCIES: AppCurrency[] = ['EUR', 'USD', 'GBP', 'CHF', 'BRL'];

/** Taxas aproximadas de conversão visual a partir de EUR (os preços base reais são obtidos em EUR). */
export const EUR_TO_CURRENCY_RATE: Record<AppCurrency, number> = {
  EUR: 1,
  USD: 1.09,
  GBP: 0.84,
  CHF: 0.94,
  BRL: 6.25,
};

function detectInitialLang(): AppLanguage {
  try {
    const saved = localStorage.getItem(LANG_KEY) as AppLanguage | null;
    if (saved && VALID_LANGS.includes(saved)) return saved;
  } catch {
    // ignore
  }
  if (typeof navigator !== 'undefined' && navigator.language) {
    const base = navigator.language.slice(0, 2).toLowerCase() as AppLanguage;
    if (VALID_LANGS.includes(base)) return base;
  }
  return 'pt';
}

function detectInitialCurrency(): AppCurrency {
  try {
    const saved = localStorage.getItem(CURR_KEY) as AppCurrency | null;
    if (saved && VALID_CURRENCIES.includes(saved)) return saved;
  } catch {
    // ignore
  }
  return 'EUR';
}

interface I18nContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  currency: AppCurrency;
  setCurrency: (currency: AppCurrency) => void;
  t: Translations;
  monthNames: string[];
  formatMoney: (eurAmount: number) => string;
  formatDate: (dateStr: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(detectInitialLang);
  const [currency, setCurrencyState] = useState<AppCurrency>(detectInitialCurrency);

  useEffect(() => {
    document.documentElement.lang = LANGUAGE_META[lang].code;
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(CURR_KEY, currency);
    } catch {
      // ignore
    }
  }, [currency]);

  const value = useMemo<I18nContextValue>(() => {
    const locale = LANGUAGE_META[lang].code;
    const rate = EUR_TO_CURRENCY_RATE[currency] || 1;
    const formatMoney = (eurAmount: number) => {
      const converted = Math.round(eurAmount * rate * 100) / 100;
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        minimumFractionDigits: Number.isInteger(converted) ? 0 : 2,
        maximumFractionDigits: 2,
      }).format(converted);
    };
    const formatDate = (dateStr: string) => formatDateLocale(dateStr, lang);

    return {
      lang,
      setLang: setLangState,
      currency,
      setCurrency: setCurrencyState,
      t: TRANSLATIONS[lang],
      monthNames: MONTH_NAMES_BY_LANG[lang],
      formatMoney,
      formatDate,
    };
  }, [lang, currency]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
