'use client';

import { useEffect, useRef } from 'react';
import { MapPin } from 'lucide-react';
import { MAP_CONFIG } from '../map-config';
import type { VenueRecord } from '../location-types';

export function VenueOverviewMap({ venues, onSelect }: { venues: VenueRecord[]; onSelect: (id: string) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const pins = useRef<any>(null);
  const located = venues.filter((venue) => Number.isFinite(Number(venue.latitude)) && Number.isFinite(Number(venue.longitude)) && venue.latitude != null && venue.longitude != null);
  useEffect(() => {
    let alive = true;
    void (async () => {
      const L = (await import('leaflet')).default;
      if (!document.getElementById('leaflet-css')) {
        const link = document.createElement('link'); link.id = 'leaflet-css'; link.rel = 'stylesheet'; link.href = MAP_CONFIG.leafletCssUrl; document.head.appendChild(link);
      }
      if (!alive || !container.current) return;
      if (!map.current) {
        map.current = L.map(container.current).setView([MAP_CONFIG.defaultCenter.latitude, MAP_CONFIG.defaultCenter.longitude], MAP_CONFIG.defaultCenter.zoom);
        L.tileLayer(MAP_CONFIG.tileUrl, { maxZoom: MAP_CONFIG.maxZoom, attribution: MAP_CONFIG.tileAttribution }).addTo(map.current);
        pins.current = L.featureGroup().addTo(map.current);
      }
      pins.current.clearLayers();
      located.forEach((venue) => {
        const marker = L.marker([Number(venue.latitude), Number(venue.longitude)]).bindTooltip(venue.name);
        marker.on('click', () => onSelect(venue.id));
        pins.current.addLayer(marker);
      });
      if (located.length) map.current.fitBounds(pins.current.getBounds().pad(0.15), { maxZoom: 14 });
      setTimeout(() => map.current?.invalidateSize(), 50);
    })();
    return () => { alive = false; };
  }, [venues, onSelect, located.length]);
  useEffect(() => () => { map.current?.remove(); map.current = null; }, []);
  return <section className="surface-card" style={{ padding: '1rem' }} aria-label="OpenStreetMap venue map">
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '.7rem' }}><div><h2 style={{ display: 'flex', alignItems: 'center', gap: '.4rem' }}><MapPin size={17}/>Venue map</h2><p className="muted">OpenStreetMap · {located.length} of {venues.length} listed venues have coordinates. Click a marker to open venue details.</p></div></div>
    <div ref={container} style={{ height: 360, width: '100%', borderRadius: 10, zIndex: 1 }} />
    {located.length === 0 && <p className="muted" style={{ marginTop: '.5rem' }}>Add latitude and longitude to a venue to show it on this map.</p>}
  </section>;
}
