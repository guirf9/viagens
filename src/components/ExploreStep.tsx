import React, { useMemo, useState } from 'react';
import { ArrowLeft, Calendar, Globe, Plane, Search, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n';
import { fmtTemplate } from '../i18n/translations';
import type { ExploreCityDeal, ExploreCountryDeal, ExploreSearchResult, TripQuery } from '../types/trip';
import { diffDays } from '../utils/dates';
import { classifyQueryTravelers } from '../utils/travelers';
import { SourceBanner } from './shared';

interface Props {
  query: TripQuery;
  result: ExploreSearchResult;
  onSelectDestination: (city: string, deal: ExploreCityDeal) => void;
  onBack: () => void;
}

const ExplorePhoto: React.FC<{ imageUrl?: string; title: string; fallbackCode: string }> = ({
  imageUrl,
  title,
  fallbackCode,
}) => {
  const [broken, setBroken] = useState(false);

  if (!imageUrl || broken) {
    return (
      <div className="explore-photo-fallback" aria-hidden="true">
        <Globe size={34} />
        <span>{fallbackCode}</span>
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={title}
      className="explore-photo"
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
    />
  );
};

export const ExploreStep: React.FC<Props> = ({ query, result, onSelectDestination, onBack }) => {
  const { t, formatMoney, formatDate } = useI18n();
  const [viewMode, setViewMode] = useState<'countries' | 'cities'>('countries');
  const [selectedCountryCode, setSelectedCountryCode] = useState<string | null>(null);
  const [onlyDirect, setOnlyDirect] = useState(false);
  const [filterText, setFilterText] = useState('');

  const tb = useMemo(() => classifyQueryTravelers(query), [query]);
  const hasInfants = tb.infants > 0;
  const groupHint = hasInfants
    ? `${tb.seatedPax} ${tb.seatedPax === 1 ? t.seatShortSingular : t.seatShortPlural} + ${tb.infants} ${tb.infants === 1 ? t.infantShortSingular : t.infantShortPlural}`
    : tb.totalGuests > 1
      ? t.groupTotal
      : '';

  const qNorm = filterText
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  const matchesText = (s: string) =>
    !qNorm ||
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .includes(qNorm);

  const selectedCountry: ExploreCountryDeal | null = useMemo(() => {
    if (!selectedCountryCode) return null;
    return result.countries.find((c) => c.countryCode === selectedCountryCode) || null;
  }, [selectedCountryCode, result.countries]);

  const filteredCountries = useMemo(() => {
    return result.countries
      .map((c): ExploreCountryDeal | null => {
        const cities = onlyDirect ? c.cities.filter((ci) => ci.direct) : c.cities;
        if (cities.length === 0) return null;
        if (
          qNorm &&
          !matchesText(c.countryName) &&
          !cities.some((ci) => matchesText(ci.city) || matchesText(ci.iata))
        ) {
          return null;
        }
        const best = cities[0];
        return {
          ...c,
          minPriceTotal: best.priceTotal,
          minPricePerPerson: best.pricePerPerson,
          direct: best.direct,
          cheapestCity: best.city,
          cheapestIata: best.iata,
          cheapestAirline: best.airline,
          departureDate: best.departureDate,
          returnDate: best.returnDate,
          citiesCount: cities.length,
          cities,
        };
      })
      .filter((x): x is ExploreCountryDeal => x !== null)
      .sort((a, b) => a.minPriceTotal - b.minPriceTotal);
  }, [result.countries, onlyDirect, qNorm]);

  const filteredCities = useMemo(() => {
    const source = selectedCountry ? selectedCountry.cities : result.cities;
    return source
      .filter((ci) => {
        if (onlyDirect && !ci.direct) return false;
        if (qNorm && !matchesText(ci.city) && !matchesText(ci.countryName) && !matchesText(ci.iata)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.priceTotal - b.priceTotal);
  }, [selectedCountry, result.cities, onlyDirect, qNorm]);

  const handleCountryClick = (country: ExploreCountryDeal) => {
    if (country.cities.length <= 1 && country.cities[0]) {
      onSelectDestination(country.cities[0].city, country.cities[0]);
      return;
    }
    setSelectedCountryCode(country.countryCode);
    setFilterText('');
    window.scrollTo({ top: 180, behavior: 'smooth' });
  };

  const shortDayMonth = (iso: string) => {
    const parts = iso.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}` : formatDate(iso);
  };

  const dealDatesLabel = (dep: string, ret?: string) => {
    if (!ret || result.isOneWay) return shortDayMonth(dep);
    const n = Math.max(0, diffDays(dep, ret));
    return `${n} ${n === 1 ? t.nightSingular : t.nightPlural} · ${shortDayMonth(dep)} → ${shortDayMonth(ret)}`;
  };

  const showingCities = Boolean(selectedCountry) || viewMode === 'cities';

  return (
    <div className="step-panel explore-panel">
      <div className="step-heading step-heading-row">
        <div>
          <h2>
            {selectedCountry
              ? fmtTemplate(t.exploreCountryHeading, {
                  country: selectedCountry.countryName,
                  origin: result.originAirportLabel,
                })
              : fmtTemplate(t.exploreHeading, { origin: result.originAirportLabel })}
          </h2>
          <p>{result.note}</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={16} /> {t.changeTrip}
        </button>
      </div>

      <SourceBanner meta={result} />

      <div className="explore-toolbar card">
        <div className="explore-toolbar-left">
          {selectedCountry ? (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '7px 13px', fontSize: '0.84rem' }}
              onClick={() => {
                setSelectedCountryCode(null);
                setFilterText('');
              }}
            >
              <ArrowLeft size={15} /> {t.exploreBackCountries} ({result.countries.length})
            </button>
          ) : (
            <div className="segmented" role="tablist" aria-label="Explore view">
              <button
                type="button"
                className={viewMode === 'countries' ? 'active' : ''}
                onClick={() => setViewMode('countries')}
              >
                <Globe size={14} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
                {t.exploreTabCountries} ({result.countries.length})
              </button>
              <button
                type="button"
                className={viewMode === 'cities' ? 'active' : ''}
                onClick={() => setViewMode('cities')}
              >
                <Plane size={14} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
                {t.exploreTabCities} ({result.cities.length})
              </button>
            </div>
          )}

          <button
            type="button"
            className={`chip ${onlyDirect ? 'chip-active' : ''}`}
            onClick={() => setOnlyDirect((v) => !v)}
          >
            <Sparkles size={13} /> {t.exploreOnlyDirect}
          </button>
        </div>

        <div className="explore-search-box">
          <Search size={15} className="explore-search-icon" />
          <input
            type="text"
            className="input explore-search-input"
            value={filterText}
            placeholder={t.exploreFilterPlaceholder}
            onChange={(e) => setFilterText(e.target.value)}
          />
        </div>
      </div>

      {!showingCities ? (
        filteredCountries.length === 0 ? (
          <div className="empty">{t.exploreNoResults}</div>
        ) : (
          <div className="explore-grid">
            {filteredCountries.map((country) => {
              const cityPreview =
                country.citiesCount === 1
                  ? country.cheapestCity
                  : `${country.cities
                      .slice(0, 2)
                      .map((c) => c.city)
                      .join(', ')} · ${fmtTemplate(t.exploreCityCountPlural, { n: country.citiesCount })}`;
              return (
                <button
                  key={country.countryCode}
                  type="button"
                  className="explore-card"
                  onClick={() => handleCountryClick(country)}
                >
                  <div className="explore-photo-wrap">
                    <ExplorePhoto
                      imageUrl={country.imageUrl}
                      title={country.countryName}
                      fallbackCode={country.countryCode}
                    />
                    <span className="explore-city-badge">{cityPreview}</span>
                  </div>
                  <div className="explore-card-body">
                    <div className="explore-card-info">
                      <h3 className="explore-card-title">{country.countryName}</h3>
                      <div className="explore-card-sub">{t.exploreFlightsFrom}</div>
                      <div className="explore-card-dates">
                        <Calendar size={12} /> {dealDatesLabel(country.departureDate, country.returnDate)}
                      </div>
                      <div className={`explore-card-stops ${country.direct ? 'is-direct' : ''}`}>
                        {country.direct ? t.exploreDirectLabel : t.exploreStopsLabel}
                      </div>
                    </div>
                    <div className="explore-card-price-col">
                      <div className="explore-card-price">{formatMoney(country.minPriceTotal)}</div>
                      {groupHint && <div className="explore-card-price-sub">{groupHint}</div>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : filteredCities.length === 0 ? (
        <div className="empty">{t.exploreNoResults}</div>
      ) : (
        <div className="explore-grid">
          {filteredCities.map((city) => (
            <button
              key={`${city.countryCode}-${city.iata}-${city.city}`}
              type="button"
              className="explore-card"
              onClick={() => onSelectDestination(city.city, city)}
            >
              <div className="explore-photo-wrap">
                <ExplorePhoto imageUrl={city.imageUrl} title={city.city} fallbackCode={city.iata} />
                <span className="explore-city-badge">
                  {city.airline} · {city.iata}
                </span>
              </div>
              <div className="explore-card-body">
                <div className="explore-card-info">
                  <h3 className="explore-card-title">{city.city}</h3>
                  <div className="explore-card-sub">
                    {selectedCountry ? t.exploreFlightsFrom : `${city.countryName} · ${t.exploreFlightsFrom}`}
                  </div>
                  <div className="explore-card-dates">
                    <Calendar size={12} /> {dealDatesLabel(city.departureDate, city.returnDate)}
                  </div>
                  <div className={`explore-card-stops ${city.direct ? 'is-direct' : ''}`}>
                    {city.direct ? t.exploreDirectLabel : t.exploreStopsLabel}
                  </div>
                </div>
                <div className="explore-card-price-col">
                  <div className="explore-card-price">{formatMoney(city.priceTotal)}</div>
                  {groupHint && <div className="explore-card-price-sub">{groupHint}</div>}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
