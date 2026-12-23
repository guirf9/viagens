import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ExternalLink, MapPin } from 'lucide-react';
import type { LodgingOption } from '../types/trip';
import { eur } from './shared';

interface Props {
  city: string;
  options: LodgingOption[];
  centerLat?: number;
  centerLon?: number;
  selectedId?: string | null;
  focusedId?: string | null;
  cheapestPrice?: number | null;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const LodgingMap: React.FC<Props> = ({
  city,
  options,
  centerLat,
  centerLon,
  selectedId,
  focusedId,
  cheapestPrice,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());

  const geoOptions = options.filter(
    (o): o is LodgingOption & { lat: number; lon: number } =>
      typeof o.lat === 'number' &&
      typeof o.lon === 'number' &&
      Number.isFinite(o.lat) &&
      Number.isFinite(o.lon)
  );

  // Inicializa / reconstrói mapa sempre que mudam as opções ou a cidade
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
      markersRef.current.clear();
    }

    const fallbackLat = centerLat ?? geoOptions[0]?.lat ?? 38.7223;
    const fallbackLon = centerLon ?? geoOptions[0]?.lon ?? -9.1393;

    const map = L.map(el, {
      center: [fallbackLat, fallbackLon],
      zoom: 13,
      scrollWheelZoom: false,
    });
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    const bounds = L.latLngBounds([]);

    for (const hotel of geoOptions) {
      const isSelected = hotel.id === selectedId;
      const isFocused = hotel.id === focusedId;
      const isCheapest = cheapestPrice != null && hotel.priceTotal === cheapestPrice;

      const labelText =
        hotel.priceTotal != null
          ? eur(hotel.priceTotal)
          : hotel.pricePerNight != null
            ? `${eur(hotel.pricePerNight)}/n`
            : 'Ver preço';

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
        zIndexOffset: isFocused ? 1000 : isSelected ? 600 : isCheapest ? 300 : 0,
      }).addTo(map);

      const tooltipHtml = `
        <div class="map-tooltip-card">
          ${
            hotel.imageUrl
              ? `<img src="${escapeHtml(hotel.imageUrl)}" alt="${escapeHtml(hotel.name)}" class="map-tooltip-img" />`
              : ''
          }
          <div class="map-tooltip-body">
            <div class="map-tooltip-name">${escapeHtml(hotel.name)}</div>
            <div class="map-tooltip-meta">
              ${hotel.priceTotal != null ? `<strong>${escapeHtml(eur(hotel.priceTotal))}</strong> total` : 'Ver preço'}
              ${hotel.pricePerNight != null ? ` · ${escapeHtml(eur(hotel.pricePerNight))}/noite` : ''}
              ${hotel.rating ? ` · ★ ${hotel.rating.toFixed(1)}` : ''}
            </div>
            <div class="map-tooltip-cta">Clique no pin para abrir a página do alojamento ↗</div>
          </div>
        </div>
      `;

      marker.bindTooltip(tooltipHtml, {
        direction: 'top',
        offset: [0, -18],
        opacity: 1,
        className: 'fairtryp-map-tooltip',
      });

      // Clicar no pin leva diretamente para a página do alojamento numa nova tab
      marker.on('click', () => {
        window.open(hotel.bookingUrl, '_blank', 'noopener,noreferrer');
      });

      markersRef.current.set(hotel.id, marker);
      bounds.extend([hotel.lat, hotel.lon]);
    }

    if (geoOptions.length >= 2) {
      map.fitBounds(bounds, { padding: [46, 46], maxZoom: 15 });
    } else if (geoOptions.length === 1) {
      map.setView([geoOptions[0].lat, geoOptions[0].lon], 15);
    }

    // Garante que os tiles se ajustam corretamente após o layout estabilizar
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
  }, [city, options, centerLat, centerLon, selectedId, focusedId, cheapestPrice]);

  // Quando o utilizador clica em "Ver no mapa" num cartão, centra o mapa nesse pin e abre o tooltip
  useEffect(() => {
    if (!focusedId || !mapRef.current) return;
    const target = geoOptions.find((o) => o.id === focusedId);
    const marker = markersRef.current.get(focusedId);
    if (!target || !marker) return;
    mapRef.current.setView([target.lat, target.lon], Math.max(mapRef.current.getZoom(), 15), {
      animate: true,
    });
    marker.openTooltip();
  }, [focusedId, geoOptions]);

  return (
    <section id="lodging-map-section" className="card lodging-map-card">
      <div className="lodging-map-head">
        <div>
          <h3>
            <MapPin size={18} color="#d46528" style={{ verticalAlign: '-3px', marginRight: '6px' }} />
            Mapa dos alojamentos em {city}
          </h3>
          <p>
            Cada pin mostra a localização real e o preço total da estadia.{' '}
            <strong>Clique em qualquer pin para ir diretamente para a página do alojamento.</strong>
          </p>
        </div>
        <div className="map-legend">
          <span className="legend-dot cheapest" /> Mais barato
          <span className="legend-dot selected" /> Selecionado
        </div>
      </div>

      {geoOptions.length > 0 ? (
        <div ref={containerRef} className="lodging-map-canvas" aria-label={`Mapa de alojamentos em ${city}`} />
      ) : (
        <div className="empty" style={{ margin: '12px 0 0' }}>
          As coordenadas exatas destes alojamentos não foram devolvidas pelas plataformas, mas pode abrir a localização de
          cada um diretamente no Google Maps ou na página de reserva.
        </div>
      )}

      {geoOptions.length < options.length && geoOptions.length > 0 && (
        <div className="hint-text" style={{ marginTop: '10px' }}>
          A mostrar {geoOptions.length} de {options.length} alojamentos com coordenadas GPS confirmadas.{' '}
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
