import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Loader } from '@googlemaps/js-api-loader';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import type {
  AccommodationSuggestion,
  ActivityItem,
  Coordinates,
  DayPlan,
} from '../types/trip';
import { useTheme } from '../context/ThemeContext';
import { formatCurrency } from '../lib/formatters';

interface TripMapProps {
  center: Coordinates;
  destinationName?: string;
  currency?: string;
  days: DayPlan[];
  stays?: AccommodationSuggestion[];
  selectedDay: number | 'all';
  selectedActivityId?: string | null;
  selectedStayName?: string | null;
  onSelectActivity?: (activityId: string, dayNumber: number) => void;
}

interface PlotPoint {
  activity: ActivityItem;
  lat: number;
  lng: number;
  dayNumber: number;
  orderIndex: number;
}

interface StayPin {
  stay: AccommodationSuggestion;
  name: string;
  lat: number;
  lng: number;
}

const DAY_COLORS = ['#0d9488', '#2563eb', '#9333ea', '#e11d48', '#d97706', '#059669', '#4f46e5'];

const GOOGLE_MAPS_API_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';
const hasGoogleMapsKey = Boolean(
  GOOGLE_MAPS_API_KEY && !GOOGLE_MAPS_API_KEY.startsWith('your-')
);

export function TripMap({
  center,
  destinationName,
  currency = 'USD',
  days,
  stays = [],
  selectedDay,
  selectedActivityId,
  selectedStayName,
  onSelectActivity,
}: TripMapProps) {
  const { resolvedTheme } = useTheme();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const leafletLayerRef = useRef<L.LayerGroup | null>(null);
  const googleMapRef = useRef<any>(null);
  const googleMarkersRef = useRef<any[]>([]);
  const googlePolylineRef = useRef<any>(null);
  const [mapEngine, setMapEngine] = useState<'google' | 'leaflet'>(
    hasGoogleMapsKey ? 'google' : 'leaflet'
  );
  const [mapError, setMapError] = useState<string | null>(null);

  const safeCenter = useMemo(() => {
    const lat = Number(center?.latitude);
    const lng = Number(center?.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
      return { latitude: lat, longitude: lng };
    }
    for (const d of days) {
      for (const a of d.activities) {
        const alat = Number(a.latitude);
        const alng = Number(a.longitude);
        if (Number.isFinite(alat) && Number.isFinite(alng) && (alat !== 0 || alng !== 0)) {
          return { latitude: alat, longitude: alng };
        }
      }
    }
    return { latitude: 48.8566, longitude: 2.3522 };
  }, [center, days]);

  const points: PlotPoint[] = useMemo(() => {
    const list: PlotPoint[] = [];
    const targetDays =
      selectedDay === 'all' ? days : days.filter((d) => d.day_number === selectedDay);
    let idx = 1;
    for (const day of targetDays) {
      for (const activity of day.activities) {
        const lat = Number(activity.latitude);
        const lng = Number(activity.longitude);
        if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
          list.push({ activity, lat, lng, dayNumber: day.day_number, orderIndex: idx++ });
        }
      }
    }
    return list;
  }, [days, selectedDay]);

  const stayPins: StayPin[] = useMemo(() => {
    return stays
      .map((stay) => ({
        stay,
        name: stay.stay_name || stay.example_stays?.[0] || `${stay.tier} Stay`,
        lat: Number(stay.latitude),
        lng: Number(stay.longitude),
      }))
      .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng) && (s.lat !== 0 || s.lng !== 0));
  }, [stays]);

  const activeGoogleMapsUrl = useMemo(() => {
    const selectedPt = points.find((p) => p.activity.id === selectedActivityId);
    if (selectedPt) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${selectedPt.activity.name} ${destinationName || ''}`
      )}`;
    }
    const selectedStay = stayPins.find((s) => s.name === selectedStayName);
    if (selectedStay) {
      return `https://www.google.com/maps/search/?api=1&query=${selectedStay.lat},${selectedStay.lng}`;
    }
    if (points.length > 0) {
      const origin = `${points[0].lat},${points[0].lng}`;
      const dest = `${points[points.length - 1].lat},${points[points.length - 1].lng}`;
      const waypoints = points
        .slice(1, -1)
        .slice(0, 8)
        .map((p) => `${p.lat},${p.lng}`)
        .join('|');
      return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}${
        waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : ''
      }`;
    }
    return `https://www.google.com/maps/search/?api=1&query=${safeCenter.latitude},${safeCenter.longitude}`;
  }, [points, stayPins, selectedActivityId, selectedStayName, destinationName, safeCenter]);

  // Google Maps Engine
  useEffect(() => {
    if (mapEngine !== 'google' || !hasGoogleMapsKey || !mapContainerRef.current) return;

    let cancelled = false;
    const loader = new Loader({
      apiKey: GOOGLE_MAPS_API_KEY,
      version: 'weekly',
    });

    loader
      .load()
      .then((google) => {
        if (cancelled || !mapContainerRef.current) return;

        if (!googleMapRef.current) {
          googleMapRef.current = new google.maps.Map(mapContainerRef.current, {
            center: { lat: safeCenter.latitude, lng: safeCenter.longitude },
            zoom: 12,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true,
          });
        }

        const map = googleMapRef.current;
        googleMarkersRef.current.forEach((m) => m.setMap(null));
        googleMarkersRef.current = [];
        googlePolylineRef.current?.setMap(null);

        const bounds = new google.maps.LatLngBounds();
        const pathCoords: Array<{ lat: number; lng: number }> = [];
        const infoWindow = new google.maps.InfoWindow();

        points.forEach((pt) => {
          const pos = { lat: pt.lat, lng: pt.lng };
          pathCoords.push(pos);
          bounds.extend(pos);

          const color = DAY_COLORS[(pt.dayNumber - 1) % DAY_COLORS.length];
          const isSelected = pt.activity.id === selectedActivityId;

          const marker = new google.maps.Marker({
            position: pos,
            map,
            label: {
              text: String(pt.orderIndex),
              color: '#ffffff',
              fontWeight: 'bold',
              fontSize: '11px',
            },
            icon: {
              path: google.maps.SymbolPath.CIRCLE,
              scale: isSelected ? 14 : 11,
              fillColor: color,
              fillOpacity: 1,
              strokeColor: '#ffffff',
              strokeWeight: isSelected ? 3 : 2,
            },
            title: pt.activity.name,
          });

          marker.addListener('click', () => {
            infoWindow.setContent(
              `<div style="font-family:Inter,sans-serif;max-width:220px;color:#0f172a;">
                <div style="font-size:11px;font-weight:700;color:${color};margin-bottom:2px;">Day ${pt.dayNumber} • ${pt.activity.time_slot}</div>
                <div style="font-size:14px;font-weight:700;margin-bottom:4px;">${pt.activity.name}</div>
                <div style="font-size:12px;color:#475569;">${pt.activity.address || pt.activity.description}</div>
              </div>`
            );
            infoWindow.open(map, marker);
            onSelectActivity?.(pt.activity.id, pt.dayNumber);
          });

          if (isSelected) {
            map.panTo(pos);
            map.setZoom(14);
          }

          googleMarkersRef.current.push(marker);
        });

        stayPins.forEach((s) => {
          const pos = { lat: s.lat, lng: s.lng };
          bounds.extend(pos);
          const isSelected = s.name === selectedStayName;
          const marker = new google.maps.Marker({
            position: pos,
            map,
            label: { text: 'H', color: '#ffffff', fontWeight: 'bold', fontSize: '10px' },
            icon: {
              path: google.maps.SymbolPath.CIRCLE,
              scale: isSelected ? 13 : 10,
              fillColor: '#4f46e5',
              fillOpacity: 1,
              strokeColor: '#ffffff',
              strokeWeight: 2,
            },
            title: s.name,
          });
          marker.addListener('click', () => {
            infoWindow.setContent(
              `<div style="font-family:Inter,sans-serif;max-width:220px;color:#0f172a;">
                <div style="font-size:11px;font-weight:700;color:#4f46e5;">${s.stay.stay_type || 'Stay'} • ${s.stay.tier}</div>
                <div style="font-size:14px;font-weight:700;margin:2px 0;">${s.name}</div>
                <div style="font-size:12px;color:#0f766e;font-weight:700;">${formatCurrency(s.stay.estimated_nightly_rate, currency)} / night</div>
              </div>`
            );
            infoWindow.open(map, marker);
          });
          if (isSelected) {
            map.panTo(pos);
            map.setZoom(14);
          }
          googleMarkersRef.current.push(marker);
        });

        if (pathCoords.length > 1) {
          googlePolylineRef.current = new google.maps.Polyline({
            path: pathCoords,
            geodesic: true,
            strokeColor: '#0d9488',
            strokeOpacity: 0.75,
            strokeWeight: 3,
            map,
          });
        }

        if (!selectedActivityId && !selectedStayName && (points.length > 0 || stayPins.length > 0)) {
          map.fitBounds(bounds, 48);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMapError('Google Maps failed to load; switched to OpenStreetMap.');
          setMapEngine('leaflet');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    mapEngine,
    safeCenter,
    points,
    stayPins,
    currency,
    selectedActivityId,
    selectedStayName,
    onSelectActivity,
  ]);

  // Leaflet / OpenStreetMap Engine (init + teardown handled cleanly in sync with StrictMode)
  useEffect(() => {
    if (mapEngine !== 'leaflet' || !mapContainerRef.current) return;

    const container = mapContainerRef.current;
    const map = L.map(container, {
      center: [safeCenter.latitude, safeCenter.longitude],
      zoom: 12,
      zoomControl: true,
    });
    leafletMapRef.current = map;
    const layerGroup = L.layerGroup().addTo(map);
    leafletLayerRef.current = layerGroup;

    const primaryUrl =
      resolvedTheme === 'dark'
        ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
        : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    const tileLayer = L.tileLayer(primaryUrl, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    let fallbackLoaded = false;
    tileLayer.on('tileerror', () => {
      if (!fallbackLoaded && resolvedTheme === 'dark') {
        fallbackLoaded = true;
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
        }).addTo(map);
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(container);
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(timer);
      resizeObserver.disconnect();
      map.remove();
      leafletMapRef.current = null;
      leafletLayerRef.current = null;
    };
  }, [mapEngine, resolvedTheme]);

  // Plot / Update Leaflet markers & polyline whenever data or selection changes
  useEffect(() => {
    if (mapEngine !== 'leaflet' || !leafletMapRef.current || !leafletLayerRef.current) return;

    const map = leafletMapRef.current;
    const layerGroup = leafletLayerRef.current;
    layerGroup.clearLayers();

    const latLngs: L.LatLngTuple[] = [];
    const allBounds: L.LatLngTuple[] = [];

    points.forEach((pt) => {
      const tuple: L.LatLngTuple = [pt.lat, pt.lng];
      latLngs.push(tuple);
      allBounds.push(tuple);
      const color = DAY_COLORS[(pt.dayNumber - 1) % DAY_COLORS.length];
      const isSelected = pt.activity.id === selectedActivityId;

      const icon = L.divIcon({
        className: 'custom-map-pin',
        html: `<div style="
          width:${isSelected ? 32 : 26}px;
          height:${isSelected ? 32 : 26}px;
          border-radius:9999px;
          background:${color};
          color:#fff;
          font-weight:700;
          font-size:12px;
          display:flex;
          align-items:center;
          justify-content:center;
          border:${isSelected ? '3px solid #fff' : '2px solid #fff'};
          box-shadow:0 4px 12px rgba(0,0,0,0.28);
          cursor:pointer;
        ">${pt.orderIndex}</div>`,
        iconSize: [isSelected ? 32 : 26, isSelected ? 32 : 26],
        iconAnchor: [isSelected ? 16 : 13, isSelected ? 16 : 13],
      });

      const marker = L.marker(tuple, { icon }).addTo(layerGroup);
      marker.bindPopup(
        `<div style="font-family:Inter,sans-serif;min-width:180px;">
          <div style="font-size:11px;font-weight:700;color:${color};">Day ${pt.dayNumber} • ${pt.activity.time_slot}</div>
          <div style="font-size:13px;font-weight:700;margin:2px 0;">${pt.activity.name}</div>
          <div style="font-size:11px;color:#64748b;">${pt.activity.address || pt.activity.category}</div>
        </div>`
      );
      marker.on('click', () => {
        onSelectActivity?.(pt.activity.id, pt.dayNumber);
      });

      if (isSelected) {
        map.setView(tuple, 14, { animate: true });
        marker.openPopup();
      }
    });

    stayPins.forEach((s) => {
      const tuple: L.LatLngTuple = [s.lat, s.lng];
      allBounds.push(tuple);
      const isSelected = s.name === selectedStayName;
      const icon = L.divIcon({
        className: 'custom-stay-pin',
        html: `<div style="
          width:${isSelected ? 32 : 26}px;
          height:${isSelected ? 32 : 26}px;
          border-radius:8px;
          background:#4f46e5;
          color:#fff;
          font-weight:800;
          font-size:11px;
          display:flex;
          align-items:center;
          justify-content:center;
          border:2px solid #fff;
          box-shadow:0 4px 12px rgba(0,0,0,0.28);
          cursor:pointer;
        ">🏠</div>`,
        iconSize: [isSelected ? 32 : 26, isSelected ? 32 : 26],
        iconAnchor: [isSelected ? 16 : 13, isSelected ? 16 : 13],
      });

      const marker = L.marker(tuple, { icon }).addTo(layerGroup);
      marker.bindPopup(
        `<div style="font-family:Inter,sans-serif;min-width:180px;">
          <div style="font-size:11px;font-weight:700;color:#4f46e5;">${s.stay.stay_type || 'Stay'} • ${s.stay.tier}</div>
          <div style="font-size:13px;font-weight:700;margin:2px 0;">${s.name}</div>
          <div style="font-size:12px;font-weight:700;color:#0f766e;">${formatCurrency(s.stay.estimated_nightly_rate, currency)} / night</div>
        </div>`
      );

      if (isSelected) {
        map.setView(tuple, 14, { animate: true });
        marker.openPopup();
      }
    });

    if (latLngs.length > 1) {
      L.polyline(latLngs, {
        color: '#0d9488',
        weight: 3,
        opacity: 0.75,
        dashArray: '6 6',
      }).addTo(layerGroup);
    }

    if (!selectedActivityId && !selectedStayName) {
      if (allBounds.length > 1) {
        map.fitBounds(L.latLngBounds(allBounds), { padding: [36, 36] });
      } else if (allBounds.length === 1) {
        map.setView(allBounds[0], 13);
      } else {
        map.setView([safeCenter.latitude, safeCenter.longitude], 12);
      }
    }

    map.invalidateSize();
  }, [
    mapEngine,
    safeCenter,
    points,
    stayPins,
    currency,
    selectedActivityId,
    selectedStayName,
    onSelectActivity,
  ]);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Navigation className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <span className="text-sm font-semibold text-slate-900 dark:text-white">
            Interactive Map
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {points.length} places{stayPins.length > 0 ? ` • ${stayPins.length} stays` : ''}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={activeGoogleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-slate-700 dark:bg-teal-500 dark:text-slate-950"
          >
            Open in Google Maps <ExternalLink className="h-3 w-3" />
          </a>
          <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-medium text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
            <MapPin className="h-3 w-3" />
            {mapEngine === 'google' ? 'Google Maps' : 'OpenStreetMap'}
          </span>
        </div>
      </div>

      {mapError && (
        <div className="bg-amber-50 px-4 py-1.5 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          {mapError}
        </div>
      )}

      <div ref={mapContainerRef} className="h-[380px] w-full bg-slate-100 dark:bg-slate-800 lg:h-[440px]" />
    </div>
  );
}
