import React, { useEffect } from 'react';
import { useI18n } from '../i18n';
import type { AppLanguage } from '../types/trip';

const GYG_PARTNER_ID = 'WXOYHKZ';

const GYG_LOCALE_BY_LANG: Record<AppLanguage, string> = {
  pt: 'pt-PT',
  en: 'en-US',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
};

interface Props {
  variant: 'city' | 'activities';
  locationId?: string;
  searchQuery?: string;
  numberOfItems?: number;
  forceLocale?: string;
}

/**
 * Widget oficial GetYourGuide compatível com React SPA.
 * Usa o MutationObserver do client-loader da GetYourGuide (carregado via pa.umd.production.min.js no index.html)
 * e força remontagem limpa quando a cidade, idioma ou moeda mudam.
 */
export const GetYourGuideWidget: React.FC<Props> = ({
  variant,
  locationId = '200',
  searchQuery,
  numberOfItems = 3,
  forceLocale,
}) => {
  const { lang, currency } = useI18n();
  const localeCode = forceLocale || GYG_LOCALE_BY_LANG[lang] || 'en-US';

  // Garante que o loader oficial do widget está presente mesmo em ambientes locais/preview
  useEffect(() => {
    const loaderSrc = 'https://widget.getyourguide.com/pw/latest/client-loader/widget.js';
    const paSrc = 'https://widget.getyourguide.com/dist/pa.umd.production.min.js';
    if (!document.querySelector(`script[src="${paSrc}"]`) && !document.querySelector(`script[src="${loaderSrc}"]`)) {
      const s = document.createElement('script');
      s.async = true;
      s.defer = true;
      s.src = paSrc;
      s.setAttribute('data-gyg-partner-id', GYG_PARTNER_ID);
      document.head.appendChild(s);
    }
  }, []);

  if (variant === 'activities' && searchQuery?.trim()) {
    const cleanQuery = searchQuery.trim();
    const widgetKey = `gyg-act-${cleanQuery}-${localeCode}-${currency}-${numberOfItems}`;
    return (
      <div className="gyg-widget-host" key={widgetKey}>
        <div
          data-gyg-href="https://widget.getyourguide.com/default/activities.frame"
          data-gyg-locale-code={localeCode}
          data-gyg-widget="activities"
          data-gyg-number-of-items={String(numberOfItems)}
          data-gyg-currency={currency}
          data-gyg-partner-id={GYG_PARTNER_ID}
          data-gyg-q={cleanQuery}
        />
      </div>
    );
  }

  const cityKey = `gyg-city-${locationId}-${localeCode}-${currency}`;
  return (
    <div className="gyg-widget-host" key={cityKey}>
      <div
        data-gyg-href="https://widget.getyourguide.com/default/city.frame"
        data-gyg-location-id={locationId}
        data-gyg-locale-code={localeCode}
        data-gyg-currency={currency}
        data-gyg-widget="city"
        data-gyg-partner-id={GYG_PARTNER_ID}
      />
    </div>
  );
};
