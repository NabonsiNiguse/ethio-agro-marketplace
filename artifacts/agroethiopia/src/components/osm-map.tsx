/**
 * OsmMap — interactive OpenStreetMap component using Leaflet via CDN.
 * No npm install required. Leaflet is loaded inside an iframe blob URL
 * so it never conflicts with the host app's bundle.
 *
 * Props:
 *   markers  — array of { lat, lng, label, color? }
 *   center   — { lat, lng } — defaults to first marker or Addis Ababa
 *   zoom     — default 12
 *   height   — CSS height string, default "320px"
 *   className
 */

import { useMemo } from "react";

export interface MapMarker {
  lat: number;
  lng: number;
  label: string;
  color?: "blue" | "red" | "green" | "orange" | "purple";
}

interface OsmMapProps {
  markers: MapMarker[];
  center?: { lat: number; lng: number };
  zoom?: number;
  height?: string;
  className?: string;
}

// Addis Ababa default center
const DEFAULT_CENTER = { lat: 9.032, lng: 38.7469 };

const COLOR_HEX: Record<string, string> = {
  blue:   "#2563eb",
  red:    "#dc2626",
  green:  "#16a34a",
  orange: "#ea580c",
  purple: "#9333ea",
};

export function OsmMap({ markers, center, zoom = 12, height = "320px", className = "" }: OsmMapProps) {
  const mapCenter = center ?? (markers[0] ? { lat: markers[0].lat, lng: markers[0].lng } : DEFAULT_CENTER);

  // Build the full HTML page that runs inside the iframe
  const html = useMemo(() => {
    const markersJson = JSON.stringify(
      markers.map((m) => ({
        lat: m.lat,
        lng: m.lng,
        label: m.label,
        color: COLOR_HEX[m.color ?? "blue"] ?? COLOR_HEX.blue,
      })),
    );

    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  html, body, #map { width:100%; height:100%; }
</style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  var map = L.map('map').setView([${mapCenter.lat}, ${mapCenter.lng}], ${zoom});
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19
  }).addTo(map);

  var markers = ${markersJson};
  markers.forEach(function(m) {
    var icon = L.divIcon({
      className: '',
      html: '<div style="width:14px;height:14px;border-radius:50%;background:' + m.color + ';border:2px solid white;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>',
      iconSize: [14, 14],
      iconAnchor: [7, 7],
      popupAnchor: [0, -10]
    });
    L.marker([m.lat, m.lng], { icon: icon })
      .addTo(map)
      .bindPopup('<b>' + m.label + '</b><br/>' + m.lat.toFixed(5) + ', ' + m.lng.toFixed(5));
  });

  // Fit bounds if multiple markers
  if (markers.length > 1) {
    var bounds = L.latLngBounds(markers.map(function(m){ return [m.lat, m.lng]; }));
    map.fitBounds(bounds, { padding: [30, 30] });
  }
</script>
</body>
</html>`;
  }, [markers, mapCenter.lat, mapCenter.lng, zoom]);

  // Create a blob URL from the HTML string
  const src = useMemo(() => {
    const blob = new Blob([html], { type: "text/html" });
    return URL.createObjectURL(blob);
  }, [html]);

  if (markers.length === 0) {
    return (
      <div
        className={`flex items-center justify-center bg-muted/30 rounded-lg border border-dashed text-sm text-muted-foreground ${className}`}
        style={{ height }}
      >
        No location data available yet
      </div>
    );
  }

  return (
    <iframe
      src={src}
      className={`w-full rounded-lg border overflow-hidden ${className}`}
      style={{ height }}
      title="Delivery location map"
      sandbox="allow-scripts allow-same-origin"
    />
  );
}
