import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Building2, Check, ExternalLink, Layers, MapPin, Maximize2, Star, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { fmtTemplate } from '../i18n/translations';
import type { LodgingOption } from '../types/trip';
import { trackedLink } from '../utils/affiliateLink';
import { localizeDynamicText } from '../utils/localizeDynamic';

interface Props {
  city: string;
  options: LodgingOption[];
  centerLat?: number;
  centerLon?: number;
  selectedId?: string | null;
  focusedId?: string | null;
  cheapestPrice?: number | null;
  onSelectHotel?: (hotel: LodgingOption) => void;
}

type MapStyle = 'streets' | 'satellite';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const TILE_LAYERS: Record<MapStyle, { url: string; attribution: string; maxZoom: number }> = {
  streets: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; OpenStreetMap contributors',
    maxZoom: 18,
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    maxZoom: 18,
  },
};

export const LodgingMap: React.FC<Props> = ({
  city,
  options,
  centerLat,
  centerLon,
  selectedId,
  focusedId,
  cheapestPrice,
  onSelectHotel,
}) => {
  const { t, lang, formatMoney } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const boundsRef = useRef<L.LatLngBounds | null>(null);

  const [mapStyle, setMapStyle] = useState<MapStyle>('streets');
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [brokenCardImg, setBrokenCardImg] = useState(false);

  const geoOptions = useMemo(
    () =>
      options.filter(
        (o): o is LodgingOption & { lat: number; lon: number } =>
          typeof o.lat === 'number' &&
          typeof o.lon === 'number' &&
          Number.isFinite(o.lat) &&
          Number.isFinite(o.lon)
      ),
    [options]
  );

  const activeHotel = useMemo(
    () => (activeCardId ? geoOptions.find((o) => o.id === activeCardId) ?? null : null),
    [activeCardId, geoOptions]
  );

  useEffect(() => {
    setBrokenCardImg(false);
  }, [activeCardId]);

  // Limpa o cartão flutuante se mudarmos de cidade ou de gama de preços
  useEffect(() => {
    if (activeCardId && !geoOptions.some((o) => o.id === activeCardId)) {
      setActiveCardId(null);
    }
  }, [city, geoOptions, activeCardId]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
      tileRef.current = null;
      markersRef.current.clear();
    }

    const fallbackLat = centerLat ?? geoOptions[0]?.lat ?? 38.7223;
    const fallbackLon = centerLon ?? geoOptions[0]?.lon ?? -9.1393;

    const map = L.map(el, {
      center: [fallbackLat, fallbackLon],
      zoom: 13,
      scrollWheelZoom: false,
      zoomControl: false,
    });
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    mapRef.current = map;

    const cfg = TILE_LAYERS[mapStyle];
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);

    const bounds = L.latLngBounds([]);

    for (const hotel of geoOptions) {
      const isSelected = hotel.id === selectedId;
      const isFocused = hotel.id === focusedId || hotel.id === activeCardId;
      const isCheapest = cheapestPrice != null && hotel.priceTotal === cheapestPrice;

      const labelText =
        hotel.priceTotal != null
          ? formatMoney(hotel.priceTotal)
          : hotel.pricePerNight != null
            ? `${formatMoney(hotel.pricePerNight)}${t.perNight}`
            : t.priceOnSite;

      const pinClass = [
        'price-pin',
        isSelected ? 'selected' : '',
        isFocused ? 'focused' : '',
        isCheapest ? 'cheapest' : '',
      ]
        .filter(Boolean)
        .join(' ');

      const icon = L.divIcon({
        className: 'price-pin-wrapper',
        html: `<div class="${pinClass}">${escapeHtml(labelText)}</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([hotel.lat, hotel.lon], {
        icon,
        zIndexOffset: isFocused ? 1200 : isSelected ? 700 : isCheapest ? 350 : 50,
      }).addTo(map);

      const tooltipHtml = `
        <div class="map-tooltip-card">
          ${
            hotel.imageUrl
              ? `<img src="${escapeHtml(hotel.imageUrl)}" alt="${escapeHtml(hotel.name)}" class="map-tooltip-img" referrerpolicy="no-referrer" />`
              : ''
          }
          <div class="map-tooltip-body">
            <div class="map-tooltip-name">${escapeHtml(hotel.name)}</div>
            <div class="map-tooltip-meta">
              ${hotel.priceTotal != null ? `<strong>${escapeHtml(formatMoney(hotel.priceTotal))}</strong>` : escapeHtml(t.priceOnSite)}
              ${hotel.pricePerNight != null ? ` · ${escapeHtml(formatMoney(hotel.pricePerNight))}${escapeHtml(t.perNight)}` : ''}
              ${hotel.rating ? ` · ★ ${hotel.rating.toFixed(1)}` : ''}
            </div>
            <div class="map-tooltip-cta">${escapeHtml(t.mapTooltipCta)}</div>
          </div>
        </div>
      `;

      marker.bindTooltip(tooltipHtml, {
        direction: 'top',
        offset: [0, -22],
        opacity: 1,
        className: 'fairtryp-map-tooltip',
      });

      marker.on('click', () => {
        setActiveCardId(hotel.id);
        map.panTo([hotel.lat, hotel.lon], { animate: true });
      });

      markersRef.current.set(hotel.id, marker);
      bounds.extend([hotel.lat, hotel.lon]);
    }

    boundsRef.current = bounds.isValid() ? bounds : null;

    if (geoOptions.length >= 2) {
      map.fitBounds(bounds, { padding: [54, 54], maxZoom: 15 });
    } else if (geoOptions.length === 1) {
      map.setView([geoOptions[0].lat, geoOptions[0].lon], 15);
    }

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      markersRef.current.clear();
    };
  }, [city, geoOptions, centerLat, centerLon, selectedId, focusedId, activeCardId, cheapestPrice, formatMoney, t, mapStyle]);

  useEffect(() => {
    if (!focusedId || !mapRef.current) return;
    const target = geoOptions.find((o) => o.id === focusedId);
    const marker = markersRef.current.get(focusedId);
    if (!target || !marker) return;
    setActiveCardId(focusedId);
    mapRef.current.setView([target.lat, target.lon], Math.max(mapRef.current.getZoom(), 15), {
      animate: true,
    });
  }, [focusedId, geoOptions]);

  const handleResetView = () => {
    const map = mapRef.current;
    if (!map) return;
    if (boundsRef.current && geoOptions.length >= 2) {
      map.fitBounds(boundsRef.current, { padding: [54, 54], maxZoom: 15, animate: true });
    } else if (geoOptions.length === 1) {
      map.setView([geoOptions[0].lat, geoOptions[0].lon], 15, { animate: true });
    }
  };

  const activeBookingUrl = activeHotel
    ? trackedLink({
        url: activeHotel.bookingUrl,
        partner: activeHotel.providerName || 'Booking.com',
        category: 'lodging',
        city: activeHotel.city || city,
        lang,
      })
    : '#';

  return (
    <section id="lodging-map-section" className="card lodging-map-card">
      <div className="lodging-map-head">
        <div className="lodging-map-title-wrap">
          <span className="map-title-badge" aria-hidden="true">
            <MapPin size={18} />
          </span>
          <div>
            <div className="lodging-map-title-row">
              <h3>{fmtTemplate(t.mapTitle, { city })}</h3>
              {geoOptions.length > 0 && (
                <span className="map-count-pill">
                  {fmtTemplate(t.mapStaysCount, { n: geoOptions.length })}
                </span>
              )}
            </div>
            <p>
              {t.mapSub} <strong>{t.mapClickHint}</strong>
            </p>
          </div>
        </div>
        <div className="map-legend">
          <span className="map-legend-chip">
            <span className="legend-dot cheapest" /> {t.cheapest}
          </span>
          <span className="map-legend-chip">
            <span className="legend-dot selected" /> {t.mapSelected}
          </span>
          <span className="map-legend-chip">
            <span className="legend-dot available" /> {t.mapAvailable}
          </span>
        </div>
      </div>

      {geoOptions.length > 0 ? (
        <div className="lodging-map-stage">
          <div className="map-floating-controls">
            <div className="map-style-toggle" role="group" aria-label="Map style">
              <button
                type="button"
                className={mapStyle === 'streets' ? 'active' : ''}
                onClick={() => setMapStyle('streets')}
              >
                <Layers size={13} /> {t.mapStyleMap}
              </button>
              <button
                type="button"
                className={mapStyle === 'satellite' ? 'active' : ''}
                onClick={() => setMapStyle('satellite')}
              >
                {t.mapStyleSatellite}
              </button>
            </div>
            <button
              type="button"
              className="map-reset-btn"
              title={t.mapResetView}
              onClick={handleResetView}
            >
              <Maximize2 size={13} /> <span>{t.mapResetView}</span>
            </button>
          </div>

          <div
            ref={containerRef}
            className="lodging-map-canvas"
            aria-label={fmtTemplate(t.mapTitle, { city })}
          />

          {activeHotel && (
            <div className="map-preview-card" role="dialog" aria-label={activeHotel.name}>
              <button
                type="button"
                className="map-preview-close"
                aria-label={t.closeLabel}
                onClick={() => setActiveCardId(null)}
              >
                <X size={15} />
              </button>
              <a
                href={activeBookingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="map-preview-thumb-wrap"
              >
                {activeHotel.imageUrl && !brokenCardImg ? (
                  <img
                    src={activeHotel.imageUrl}
                    alt={activeHotel.name}
                    className="map-preview-thumb"
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenCardImg(true)}
                  />
                ) : (
                  <div className="map-preview-thumb map-preview-placeholder">
                    <Building2 size={24} />
                  </div>
                )}
                {cheapestPrice != null && activeHotel.priceTotal === cheapestPrice && (
                  <span className="map-preview-tag">{t.cheapest}</span>
                )}
              </a>
              <div className="map-preview-body">
                <div className="map-preview-name">{activeHotel.name}</div>
                <div className="map-preview-meta">
                  <span>{localizeDynamicText(activeHotel.kind, lang)}</span>
                  {activeHotel.stars ? <span>· {activeHotel.stars}★</span> : null}
                  {activeHotel.rating ? (
                    <span className="map-preview-rating">
                      <Star size={11} fill="currentColor" /> {activeHotel.rating.toFixed(1)}
                    </span>
                  ) : null}
                </div>
                <div className="map-preview-price-row">
                  <strong>
                    {activeHotel.priceTotal != null
                      ? formatMoney(activeHotel.priceTotal)
                      : t.priceOnSite}
                  </strong>
                  {activeHotel.pricePerNight != null && (
                    <span>
                      {formatMoney(activeHotel.pricePerNight)}
                      {t.perNight}
                      {activeHotel.providerName ? ` · ${activeHotel.providerName}` : ''}
                    </span>
                  )}
                </div>
                <div className="map-preview-actions">
                  {onSelectHotel && (
                    <button
                      type="button"
                      className={`btn ${selectedId === activeHotel.id ? 'btn-secondary map-btn-chosen' : 'btn-secondary'} map-preview-btn`}
                      onClick={() => onSelectHotel(activeHotel)}
                    >
                      {selectedId === activeHotel.id ? (
                        <>
                          <Check size={14} /> {t.mapSelectedStayBtn}
                        </>
                      ) : (
                        t.mapSelectStayBtn
                      )}
                    </button>
                  )}
                  <a
                    href={activeBookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary map-preview-btn"
                    style={{ textDecoration: 'none' }}
                  >
                    {t.mapOpenStayBtn} <ExternalLink size={13} />
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="empty" style={{ margin: '12px 0 0' }}>
          {t.mapNoCoords}
        </div>
      )}

      {geoOptions.length < options.length && geoOptions.length > 0 && (
        <div className="hint-text" style={{ marginTop: '12px' }}>
          {fmtTemplate(t.mapShowingPartial, { shown: geoOptions.length, total: options.length })}{' '}
          {options
            .filter((o) => o.lat == null || o.lon == null)
            .map((o) => (
              <a
                key={o.id}
                href={o.bookingUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ marginLeft: '8px', fontWeight: 600, color: '#1c5d99' }}
              >
                {o.name} <ExternalLink size={11} style={{ verticalAlign: '-1px' }} />
              </a>
            ))}
        </div>
      )}
    </section>
  );
};
