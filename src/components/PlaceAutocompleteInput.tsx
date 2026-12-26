import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Globe, Loader2, MapPin, Plane, X } from 'lucide-react';
import { suggestPlaces, type PlaceSuggestion } from '../api';
import { useI18n } from '../i18n';
import { LANGUAGE_META } from '../i18n/translations';
import type { AppLanguage } from '../types/trip';
import { CITY_EXONYMS, localizeCityName } from '../utils/localizeDynamic';

interface CuratedPlace extends PlaceSuggestion {
  aliases?: string[];
  names?: Partial<Record<AppLanguage, string>>;
}

function localizeCountry(code: string, fallback: string, lang: AppLanguage): string {
  if (!code || code.length !== 2) return fallback;
  try {
    const dn = new Intl.DisplayNames([LANGUAGE_META[lang].code], { type: 'region' });
    return dn.of(code.toUpperCase()) || fallback;
  } catch {
    return fallback;
  }
}

function localizeCuratedPlace(p: CuratedPlace, lang: AppLanguage): PlaceSuggestion {
  return {
    ...p,
    name: localizeCityName(p.name, lang),
    country: localizeCountry(p.countryCode, p.country, lang),
  };
}

const CURATED_PLACES: CuratedPlace[] = [
  // Portugal
  { name: 'Lisboa', country: 'Portugal', countryCode: 'PT', iata: 'LIS', aliases: ['lisbon', 'lisbonne'] },
  { name: 'Porto', country: 'Portugal', countryCode: 'PT', iata: 'OPO', aliases: ['oporto'] },
  { name: 'Faro', country: 'Portugal', countryCode: 'PT', iata: 'FAO', aliases: ['algarve'] },
  { name: 'Funchal', country: 'Portugal', countryCode: 'PT', iata: 'FNC', aliases: ['madeira'] },
  { name: 'Ponta Delgada', country: 'Portugal', countryCode: 'PT', iata: 'PDL', aliases: ['acores', 'azores', 'sao miguel'] },
  { name: 'Leiria', country: 'Portugal', countryCode: 'PT' },
  { name: 'Coimbra', country: 'Portugal', countryCode: 'PT' },
  { name: 'Braga', country: 'Portugal', countryCode: 'PT' },
  { name: 'Aveiro', country: 'Portugal', countryCode: 'PT' },
  { name: 'Évora', country: 'Portugal', countryCode: 'PT', aliases: ['evora'] },
  { name: 'Guimarães', country: 'Portugal', countryCode: 'PT', aliases: ['guimaraes'] },
  { name: 'Viseu', country: 'Portugal', countryCode: 'PT' },
  { name: 'Setúbal', country: 'Portugal', countryCode: 'PT', aliases: ['setubal'] },
  { name: 'Fátima', country: 'Portugal', countryCode: 'PT', aliases: ['fatima'] },
  { name: 'Lagos', country: 'Portugal', countryCode: 'PT' },
  { name: 'Albufeira', country: 'Portugal', countryCode: 'PT' },
  { name: 'Portimão', country: 'Portugal', countryCode: 'PT', aliases: ['portimao'] },
  { name: 'Viana do Castelo', country: 'Portugal', countryCode: 'PT' },
  { name: 'Sintra', country: 'Portugal', countryCode: 'PT' },
  { name: 'Cascais', country: 'Portugal', countryCode: 'PT' },
  // Espanha & Andorra
  { name: 'Madrid', country: 'Espanha', countryCode: 'ES', iata: 'MAD' },
  { name: 'Barcelona', country: 'Espanha', countryCode: 'ES', iata: 'BCN' },
  { name: 'Sevilha', country: 'Espanha', countryCode: 'ES', iata: 'SVQ', aliases: ['sevilla', 'seville'] },
  { name: 'Málaga', country: 'Espanha', countryCode: 'ES', iata: 'AGP', aliases: ['malaga'] },
  { name: 'Valência', country: 'Espanha', countryCode: 'ES', iata: 'VLC', aliases: ['valencia'] },
  { name: 'Bilbau', country: 'Espanha', countryCode: 'ES', iata: 'BIO', aliases: ['bilbao'] },
  { name: 'Palma de Maiorca', country: 'Espanha', countryCode: 'ES', iata: 'PMI', aliases: ['mallorca', 'palma'] },
  { name: 'Ibiza', country: 'Espanha', countryCode: 'ES', iata: 'IBZ' },
  { name: 'Tenerife', country: 'Espanha', countryCode: 'ES', iata: 'TFS' },
  { name: 'Vigo', country: 'Espanha', countryCode: 'ES', iata: 'VGO' },
  { name: 'Santiago de Compostela', country: 'Espanha', countryCode: 'ES', iata: 'SCQ' },
  { name: 'Granada', country: 'Espanha', countryCode: 'ES', iata: 'GRX' },
  { name: 'Andorra la Vella', country: 'Andorra', countryCode: 'AD', aliases: ['andorra'] },
  // Europa Ocidental & Central
  { name: 'Paris', country: 'França', countryCode: 'FR', iata: 'PAR' },
  { name: 'Lyon', country: 'França', countryCode: 'FR', iata: 'LYS' },
  { name: 'Marselha', country: 'França', countryCode: 'FR', iata: 'MRS', aliases: ['marseille'] },
  { name: 'Nice', country: 'França', countryCode: 'FR', iata: 'NCE', aliases: ['niza'] },
  { name: 'Bordéus', country: 'França', countryCode: 'FR', iata: 'BOD', aliases: ['bordeaux'] },
  { name: 'Londres', country: 'Reino Unido', countryCode: 'GB', iata: 'LON', aliases: ['london'] },
  { name: 'Manchester', country: 'Reino Unido', countryCode: 'GB', iata: 'MAN' },
  { name: 'Edimburgo', country: 'Reino Unido', countryCode: 'GB', iata: 'EDI', aliases: ['edinburgh'] },
  { name: 'Dublin', country: 'Irlanda', countryCode: 'IE', iata: 'DUB' },
  { name: 'Roma', country: 'Itália', countryCode: 'IT', iata: 'ROM', aliases: ['rome'] },
  { name: 'Milão', country: 'Itália', countryCode: 'IT', iata: 'MIL', aliases: ['milan', 'milano', 'bergamo'] },
  { name: 'Veneza', country: 'Itália', countryCode: 'IT', iata: 'VCE', aliases: ['venice', 'venezia'] },
  { name: 'Florença', country: 'Itália', countryCode: 'IT', iata: 'FLR', aliases: ['florence', 'firenze'] },
  { name: 'Nápoles', country: 'Itália', countryCode: 'IT', iata: 'NAP', aliases: ['naples', 'napoli'] },
  { name: 'Bolonha', country: 'Itália', countryCode: 'IT', iata: 'BLQ', aliases: ['bologna'] },
  { name: 'Amesterdão', country: 'Países Baixos', countryCode: 'NL', iata: 'AMS', aliases: ['amsterdam'] },
  { name: 'Bruxelas', country: 'Bélgica', countryCode: 'BE', iata: 'BRU', aliases: ['brussels', 'bruxelles', 'charleroi'] },
  { name: 'Berlim', country: 'Alemanha', countryCode: 'DE', iata: 'BER', aliases: ['berlin'] },
  { name: 'Munique', country: 'Alemanha', countryCode: 'DE', iata: 'MUC', aliases: ['munich', 'munchen'] },
  { name: 'Frankfurt', country: 'Alemanha', countryCode: 'DE', iata: 'FRA' },
  { name: 'Zurique', country: 'Suíça', countryCode: 'CH', iata: 'ZRH', aliases: ['zurich'] },
  { name: 'Genebra', country: 'Suíça', countryCode: 'CH', iata: 'GVA', aliases: ['geneva', 'geneve'] },
  { name: 'Viena', country: 'Áustria', countryCode: 'AT', iata: 'VIE', aliases: ['vienna', 'wien'] },
  { name: 'Praga', country: 'Chéquia', countryCode: 'CZ', iata: 'PRG', aliases: ['prague', 'praha'] },
  { name: 'Budapeste', country: 'Hungria', countryCode: 'HU', iata: 'BUD', aliases: ['budapest'] },
  { name: 'Cracóvia', country: 'Polónia', countryCode: 'PL', iata: 'KRK', aliases: ['krakow', 'cracovia'] },
  { name: 'Varsóvia', country: 'Polónia', countryCode: 'PL', iata: 'WAW', aliases: ['warsaw', 'warszawa'] },
  // Balcãs, Mediterrâneo & Nórdicos
  { name: 'Zagreb', country: 'Croácia', countryCode: 'HR', iata: 'ZAG' },
  { name: 'Split', country: 'Croácia', countryCode: 'HR', iata: 'SPU' },
  { name: 'Dubrovnik', country: 'Croácia', countryCode: 'HR', iata: 'DBV' },
  { name: 'Atenas', country: 'Grécia', countryCode: 'GR', iata: 'ATH', aliases: ['athens', 'atenas'] },
  { name: 'Santorini', country: 'Grécia', countryCode: 'GR', iata: 'JTR' },
  { name: 'Malta', country: 'Malta', countryCode: 'MT', iata: 'MLA', aliases: ['valletta', 'la valeta'] },
  { name: 'Copenhaga', country: 'Dinamarca', countryCode: 'DK', iata: 'CPH', aliases: ['copenhagen', 'kobenhavn'] },
  { name: 'Estocolmo', country: 'Suécia', countryCode: 'SE', iata: 'ARN', aliases: ['stockholm'] },
  { name: 'Oslo', country: 'Noruega', countryCode: 'NO', iata: 'OSL' },
  { name: 'Reiquiavique', country: 'Islândia', countryCode: 'IS', iata: 'KEF', aliases: ['reykjavik', 'iceland', 'islandia'] },
  { name: 'Istambul', country: 'Turquia', countryCode: 'TR', iata: 'IST', aliases: ['istanbul'] },
  { name: 'Marraquexe', country: 'Marrocos', countryCode: 'MA', iata: 'RAK', aliases: ['marrakech', 'marrakesh'] },
  // Intercontinentais
  { name: 'Nova Iorque', country: 'Estados Unidos', countryCode: 'US', iata: 'NYC', aliases: ['new york', 'nueva york', 'jfk'] },
  { name: 'Miami', country: 'Estados Unidos', countryCode: 'US', iata: 'MIA' },
  { name: 'Rio de Janeiro', country: 'Brasil', countryCode: 'BR', iata: 'RIO', aliases: ['gig'] },
  { name: 'São Paulo', country: 'Brasil', countryCode: 'BR', iata: 'SAO', aliases: ['sao paulo', 'gru'] },
  { name: 'Tóquio', country: 'Japão', countryCode: 'JP', iata: 'TYO', aliases: ['tokyo', 'tokio'] },
  { name: 'Banguecoque', country: 'Tailândia', countryCode: 'TH', iata: 'BKK', aliases: ['bangkok'] },
  { name: 'Dubai', country: 'Emirados Árabes Unidos', countryCode: 'AE', iata: 'DXB' },
  { name: 'Singapura', country: 'Singapura', countryCode: 'SG', iata: 'SIN', aliases: ['singapore'] },
  { name: 'Bali', country: 'Indonésia', countryCode: 'ID', iata: 'DPS', aliases: ['denpasar'] },
  { name: 'Toronto', country: 'Canadá', countryCode: 'CA', iata: 'YTO' },
  { name: 'Cancún', country: 'México', countryCode: 'MX', iata: 'CUN', aliases: ['cancun'] },
  { name: 'Cidade do Cabo', country: 'África do Sul', countryCode: 'ZA', iata: 'CPT', aliases: ['cape town'] },
];

const DEFAULT_ORIGIN_NAMES = ['Lisboa', 'Porto', 'Faro', 'Funchal', 'Madrid', 'Leiria'];
const DEFAULT_DEST_NAMES = ['Madrid', 'Paris', 'Londres', 'Roma', 'Zagreb', 'Barcelona', 'Porto', 'Atenas'];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

const remoteCache = new Map<string, PlaceSuggestion[]>();

interface Props {
  id?: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  required?: boolean;
  roleKind?: 'origin' | 'destination';
  allowExploreAll?: boolean;
  isExploreAll?: boolean;
  onSelectExploreAll?: () => void;
}

export const PlaceAutocompleteInput: React.FC<Props> = ({
  id,
  value,
  onChange,
  placeholder,
  required,
  roleKind = 'destination',
  allowExploreAll = false,
  isExploreAll = false,
  onSelectExploreAll,
}) => {
  const { lang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [remoteItems, setRemoteItems] = useState<PlaceSuggestion[]>([]);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const displayValue = isExploreAll ? t.exploreAllOption : value;
  const qNorm = isExploreAll ? '' : normalize(value);
  const showExploreAllInMenu =
    allowExploreAll &&
    Boolean(onSelectExploreAll) &&
    (!qNorm ||
      /^(explor|todos|qualquer|mundo|every|anywhere|all|partout|alle|welt)/.test(qNorm) ||
      normalize(t.exploreAllOption).includes(qNorm));

  const localMatches = useMemo(() => {
    if (!qNorm) {
      const defaults = roleKind === 'origin' ? DEFAULT_ORIGIN_NAMES : DEFAULT_DEST_NAMES;
      return defaults
        .map((n) => CURATED_PLACES.find((p) => p.name === n))
        .filter((p): p is CuratedPlace => Boolean(p))
        .map((p) => localizeCuratedPlace(p, lang));
    }

    const scored: Array<{ place: PlaceSuggestion; score: number }> = [];
    for (const p of CURATED_PLACES) {
      const localized = localizeCuratedPlace(p, lang);
      const nameN = normalize(p.name);
      const locNameN = normalize(localized.name);
      const countryN = normalize(localized.country);
      const iataN = p.iata ? p.iata.toLowerCase() : '';
      const aliasMatches = [...(p.aliases || []), ...Object.values(CITY_EXONYMS[p.name] || {})].map(normalize);

      let score = 0;
      if (nameN === qNorm || locNameN === qNorm || iataN === qNorm || aliasMatches.includes(qNorm)) score = 100;
      else if (nameN.startsWith(qNorm) || locNameN.startsWith(qNorm) || aliasMatches.some((a) => a.startsWith(qNorm))) score = 80;
      else if (iataN && iataN.startsWith(qNorm)) score = 70;
      else if (nameN.includes(qNorm) || locNameN.includes(qNorm) || aliasMatches.some((a) => a.includes(qNorm))) score = 50;
      else if (countryN.startsWith(qNorm)) score = 35;

      if (score > 0) scored.push({ place: localized, score });
    }
    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((s) => s.place);
  }, [qNorm, roleKind, lang]);

  // Pesquisa online em tempo real (Open-Meteo Geocoding via /api/places/suggest) para qualquer cidade do mundo
  useEffect(() => {
    if (!open || qNorm.length < 2) {
      setRemoteItems([]);
      setLoadingRemote(false);
      return;
    }

    const cacheKey = `${lang}|${qNorm}`;
    const cached = remoteCache.get(cacheKey);
    if (cached) {
      setRemoteItems(cached);
      setLoadingRemote(false);
      return;
    }

    let cancelled = false;
    setLoadingRemote(true);
    const timer = setTimeout(() => {
      void suggestPlaces(value.trim(), lang).then((list) => {
        if (cancelled) return;
        remoteCache.set(cacheKey, list);
        setRemoteItems(list);
        setLoadingRemote(false);
      });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, qNorm, value, lang]);

  // Junta sugestões instantâneas + sugestões online sem duplicados
  const items = useMemo<PlaceSuggestion[]>(() => {
    const out: PlaceSuggestion[] = [...localMatches];
    const seen = new Set(out.map((p) => `${normalize(p.name)}|${p.countryCode.toLowerCase()}`));
    for (const r of remoteItems) {
      const k = `${normalize(r.name)}|${(r.countryCode || '').toLowerCase()}`;
      if (!seen.has(k)) {
        seen.add(k);
        out.push(r);
      }
      if (out.length >= 8) break;
    }
    return out;
  }, [localMatches, remoteItems]);

  // Fecha ao clicar fora
  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const selectPlace = (place: PlaceSuggestion) => {
    onChange(place.name);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      setActiveIndex(0);
      return;
    }
    if (!open || items.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? items.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && items[activeIndex]) {
      e.preventDefault();
      selectPlace(items[activeIndex]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div className="autocomplete-wrap" ref={wrapRef}>
      <div className={`autocomplete-input-box ${open ? 'is-open' : ''} ${isExploreAll ? 'is-explore-all' : ''}`}>
        <span className="autocomplete-lead-icon" aria-hidden="true">
          {isExploreAll ? (
            <Globe size={16} color="#0cafd5" />
          ) : roleKind === 'origin' ? (
            <MapPin size={16} />
          ) : (
            <Plane size={15} />
          )}
        </span>
        <input
          ref={inputRef}
          id={id}
          type="text"
          className="input autocomplete-input"
          autoComplete="off"
          required={required && !isExploreAll}
          value={displayValue}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
        />
        {loadingRemote ? (
          <span className="autocomplete-clear-btn" aria-hidden="true">
            <Loader2 size={14} className="spin" />
          </span>
        ) : (
          (value.length > 0 || isExploreAll) && (
            <button
              type="button"
              className="autocomplete-clear-btn"
              aria-label={t.closeLabel}
              tabIndex={-1}
              onMouseDown={(e) => {
                e.preventDefault();
                onChange('');
                setOpen(true);
                setActiveIndex(-1);
                inputRef.current?.focus();
              }}
            >
              <X size={14} />
            </button>
          )
        )}
      </div>

      {open && (showExploreAllInMenu || items.length > 0 || loadingRemote) && (
        <ul className="autocomplete-menu" role="listbox">
          {showExploreAllInMenu && onSelectExploreAll && (
            <li
              role="option"
              aria-selected={isExploreAll}
              className={`autocomplete-option explore-all-opt ${isExploreAll ? 'is-active' : ''}`}
              onMouseDown={(e) => {
                e.preventDefault();
                onSelectExploreAll();
                setOpen(false);
                setActiveIndex(-1);
              }}
            >
              <span className="autocomplete-opt-pin explore-pin" aria-hidden="true">
                <Globe size={15} />
              </span>
              <span className="autocomplete-opt-main">
                <strong>{t.exploreAllOption}</strong>
                <small>{t.exploreAllOptionSub}</small>
              </span>
            </li>
          )}
          {!qNorm && (
            <li className="autocomplete-group-label" aria-hidden="true">
              {t.popularPlacesHeading}
            </li>
          )}
          {items.map((item, idx) => (
            <li
              key={`${item.name}-${item.countryCode}-${item.region || idx}`}
              role="option"
              aria-selected={idx === activeIndex}
              className={`autocomplete-option ${idx === activeIndex ? 'is-active' : ''}`}
              onMouseEnter={() => setActiveIndex(idx)}
              onMouseDown={(e) => {
                e.preventDefault();
                selectPlace(item);
              }}
            >
              <span className="autocomplete-opt-pin" aria-hidden="true">
                {item.iata ? <Plane size={14} /> : <MapPin size={14} />}
              </span>
              <span className="autocomplete-opt-main">
                <strong>{item.name}</strong>
                <small>
                  {item.region ? `${item.region}, ` : ''}
                  {item.country}
                </small>
              </span>
              <span className="autocomplete-opt-tags">
                {item.iata && <span className="autocomplete-iata">{item.iata}</span>}
                {item.countryCode && <span className="autocomplete-cc">{item.countryCode}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
