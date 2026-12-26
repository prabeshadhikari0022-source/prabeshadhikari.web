import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { formatNPR, JOLT_RATES } from '../lib/billing';
import type { JoltEvent } from '../types';

interface Props {
  jolts: JoltEvent[];
}

const KATHMANDU_CENTER: [number, number] = [27.7172, 85.324];

const SEVERITY_COLORS: Record<JoltEvent['severity'], string> = {
  severe: '#dc143c',
  major: '#f97316',
  minor: '#eab308',
};

export function PotholeMap({ jolts }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  const gpsJolts = jolts.filter((j) => j.lat !== null && j.lng !== null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: KATHMANDU_CENTER,
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (gpsJolts.length === 0) {
      map.setView(KATHMANDU_CENTER, 12);
      return;
    }

    const bounds: [number, number][] = [];
    for (const jolt of gpsJolts) {
      const lat = jolt.lat!;
      const lng = jolt.lng!;
      bounds.push([lat, lng]);

      const marker = L.circleMarker([lat, lng], {
        radius: jolt.severity === 'severe' ? 9 : jolt.severity === 'major' ? 7 : 5,
        color: '#ffffff',
        weight: 1.5,
        fillColor: SEVERITY_COLORS[jolt.severity],
        fillOpacity: 0.9,
      });

      marker.bindPopup(
        `<strong>${jolt.severity.toUpperCase()} JOLT</strong><br/>` +
          `Bill: ${formatNPR(JOLT_RATES[jolt.severity])}<br/>` +
          `Impact: ${jolt.gForce.toFixed(2)}g · ${jolt.speedKmh.toFixed(0)} km/h`
      );
      marker.addTo(layer);
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 15);
    } else {
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 15 });
    }
  }, [gpsJolts]);

  return (
    <div className="map-card">
      <div className="map-header">
        <span>Nepal Pothole Map</span>
        <small>{gpsJolts.length} GPS pins</small>
      </div>
      <div ref={containerRef} className="leaflet-box" />
    </div>
  );
}
