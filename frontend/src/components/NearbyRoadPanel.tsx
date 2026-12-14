import { useState } from 'react';
import {
  BatteryCharging,
  Car,
  Compass,
  Crosshair,
  ExternalLink,
  Fuel,
  Hospital,
  Loader2,
  MapPin,
  Navigation,
  ShoppingBag,
  Utensils,
  Wallet,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/formatters';
import type { Coordinates, NearbyPlaceItem, RoadTripPlan } from '../types/trip';

interface NearbyRoadPanelProps {
  center: Coordinates;
  destination: string;
  currency: string;
  roadTripPlan?: RoadTripPlan | null;
}

const NEARBY_CATEGORIES = [
  { id: 'attractions', label: 'Attractions', icon: Compass },
  { id: 'restaurants', label: 'Restaurants', icon: Utensils },
  { id: 'cafes', label: 'Cafes', icon: Utensils },
  { id: 'hospitals', label: 'Hospitals', icon: Hospital },
  { id: 'shopping', label: 'Shopping', icon: ShoppingBag },
  { id: 'fuel', label: 'Fuel Stations', icon: Fuel },
  { id: 'atm', label: 'ATMs', icon: Wallet },
  { id: 'ev_charging', label: 'EV Chargers', icon: BatteryCharging },
];

export function NearbyRoadPanel({
  center,
  destination,
  currency,
  roadTripPlan,
}: NearbyRoadPanelProps) {
  const [activeCat, setActiveCat] = useState('attractions');
  const [places, setPlaces] = useState<NearbyPlaceItem[]>([]);
  const [source, setSource] = useState('');
  const [loading, setLoading] = useState(false);
  const [usingUserGps, setUsingUserGps] = useState(false);
  const [searchCoords, setSearchCoords] = useState<Coordinates>(center);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);

  const runNearbySearch = async (cat: string, coords: Coordinates) => {
    setActiveCat(cat);
    setLoading(true);
    try {
      const res = await api.searchNearby(coords.latitude, coords.longitude, cat, 4000);
      setPlaces(res.places);
      setSource(res.source);
    } catch {
      setPlaces([]);
    } finally {
      setLoading(false);
    }
  };

  const handleExploreAroundMe = () => {
    if (!navigator.geolocation) {
      setGpsNotice('Browser GPS unavailable; exploring around destination center.');
      runNearbySearch(activeCat, center);
      return;
    }
    setGpsNotice('Locating your current position...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
        setSearchCoords(next);
        setUsingUserGps(true);
        setGpsNotice(
          `Using your live GPS (${next.latitude.toFixed(4)}, ${next.longitude.toFixed(4)})`
        );
        runNearbySearch(activeCat, next);
      },
      () => {
        setUsingUserGps(false);
        setGpsNotice(`Location permission declined; showing spots around ${destination}.`);
        runNearbySearch(activeCat, center);
      },
      { timeout: 6000 }
    );
  };

  return (
    <div className="space-y-6">
      {/* Smart Nearby Explorer */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-teal-600">
              <Navigation className="h-3.5 w-3.5" /> Smart Nearby Explorer
            </div>
            <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
              Explore Around {usingUserGps ? 'Me (Live GPS)' : destination}
            </h3>
            {gpsNotice && <p className="mt-0.5 text-xs text-slate-500">{gpsNotice}</p>}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExploreAroundMe}
              className="inline-flex items-center gap-2 rounded-2xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-teal-700"
            >
              <Crosshair className="h-4 w-4" /> Explore Around Me
            </button>
            {usingUserGps && (
              <button
                type="button"
                onClick={() => {
                  setUsingUserGps(false);
                  setSearchCoords(center);
                  setGpsNotice(null);
                  runNearbySearch(activeCat, center);
                }}
                className="rounded-2xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Use {destination}
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {NEARBY_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const active = activeCat === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => runNearbySearch(cat.id, searchCoords)}
                className={`inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-teal-500 dark:text-slate-950'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {cat.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
          </div>
        ) : places.length === 0 ? (
          <div className="mt-5 rounded-2xl bg-slate-50 p-5 text-center text-xs text-slate-500 dark:bg-slate-800/50">
            Select any category above or click <strong>Explore Around Me</strong> to discover live nearby spots.
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {places.map((p, idx) => (
              <div
                key={`${p.name}-${idx}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {p.name}
                  </div>
                  <div className="truncate text-xs text-slate-500">
                    {p.distance_km} km away • {p.address}
                  </div>
                  {p.tag_note && (
                    <span className="mt-1 inline-block rounded-full bg-teal-500/10 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:text-teal-300">
                      {p.tag_note}
                    </span>
                  )}
                </div>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${p.latitude},${p.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-teal-600 shadow-xs dark:bg-slate-900"
                >
                  <MapPin className="h-3.5 w-3.5" /> Go <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ))}
          </div>
        )}

        {source && (
          <div className="mt-3 text-[11px] text-slate-400">
            Data source: {source}
          </div>
        )}
      </div>

      {/* Road Trip Intelligence (if generated) */}
      {roadTripPlan && (
        <div className="rounded-3xl border border-indigo-200 bg-white p-6 shadow-xs dark:border-indigo-900/50 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <Car className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Road Trip Telemetry & Stops
              </h3>
              <p className="text-xs text-slate-500">{roadTripPlan.route_summary}</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <div className="text-xs text-slate-500">Distance</div>
              <div className="font-display text-lg font-bold">{roadTripPlan.total_distance_km} km</div>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <div className="text-xs text-slate-500">Drive Time</div>
              <div className="font-display text-lg font-bold">
                ~{roadTripPlan.estimated_drive_hours} hrs
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <div className="text-xs text-slate-500">Est. Fuel</div>
              <div className="font-display text-lg font-bold">
                {formatCurrency(roadTripPlan.estimated_fuel_cost, currency)}
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <div className="text-xs text-slate-500">Est. Tolls</div>
              <div className="font-display text-lg font-bold">
                {formatCurrency(roadTripPlan.estimated_toll_cost, currency)}
              </div>
            </div>
          </div>

          {roadTripPlan.scenic_route_recommendation && (
            <p className="mt-4 rounded-2xl bg-indigo-50/70 p-3.5 text-xs text-indigo-900 dark:bg-indigo-950/30 dark:text-indigo-200">
              <strong>Scenic Route:</strong> {roadTripPlan.scenic_route_recommendation}
            </p>
          )}

          {roadTripPlan.stops?.length > 0 && (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {roadTripPlan.stops.map((s, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="font-bold text-indigo-600">{s.stop_type}</div>
                  <div className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                    {s.name}
                  </div>
                  <div className="mt-1 text-slate-500">{s.highlight}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
