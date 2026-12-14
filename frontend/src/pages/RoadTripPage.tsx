import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BatteryCharging,
  Car,
  Compass,
  Fuel,
  Loader2,
  MapPin,
  Navigation,
  PhoneCall,
  Plus,
  Route,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import { api } from '../lib/api';
import { CURRENCIES, formatCurrency } from '../lib/formatters';
import { useAuth } from '../context/AuthContext';
import type { RoadTripCalcResponse, TripGenerateRequest } from '../types/trip';

const VEHICLE_PRESETS = [
  { name: 'Hatchback', mileage: 19, isEv: false },
  { name: 'Sedan', mileage: 16, isEv: false },
  { name: 'SUV', mileage: 12, isEv: false },
  { name: 'Motorcycle', mileage: 35, isEv: false },
  { name: 'EV Car', mileage: 7, isEv: true },
];

export function RoadTripPage() {
  const navigate = useNavigate();
  const { setPendingDraft } = useAuth();

  const [waypoints, setWaypoints] = useState<string[]>([
    'Bengaluru',
    'Mysuru',
    'Coorg',
    'Bengaluru',
  ]);
  const [newStop, setNewStop] = useState('');
  const [vehicleType, setVehicleType] = useState('SUV');
  const [isEv, setIsEv] = useState(false);
  const [mileage, setMileage] = useState(14);
  const [fuelPrice, setFuelPrice] = useState(102);
  const [currency, setCurrency] = useState('INR');
  const [travellers, setTravellers] = useState(3);
  const [durationDays, setDurationDays] = useState(3);
  const [budget, setBudget] = useState(12000);
  const [manualDistance, setManualDistance] = useState<string>('');

  const [calcLoading, setCalcLoading] = useState(false);
  const [generatingTrip, setGeneratingTrip] = useState(false);
  const [result, setResult] = useState<RoadTripCalcResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSelectVehicle = (preset: (typeof VEHICLE_PRESETS)[number]) => {
    setVehicleType(preset.name);
    setMileage(preset.mileage);
    setIsEv(preset.isEv);
    if (preset.isEv && currency === 'INR') setFuelPrice(18);
    else if (!preset.isEv && currency === 'INR') setFuelPrice(102);
  };

  const addWaypoint = () => {
    const val = newStop.trim();
    if (!val || waypoints.length >= 8) return;
    setWaypoints((prev) => [...prev, val]);
    setNewStop('');
  };

  const handleCalculate = async () => {
    if (waypoints.filter((w) => w.trim()).length < 2) {
      setError('Add at least 2 route waypoints.');
      return;
    }
    setError(null);
    setCalcLoading(true);
    try {
      const res = await api.calculateRoadTrip({
        waypoints: waypoints.filter((w) => w.trim()),
        vehicle_type: vehicleType,
        mileage_km_per_liter: Number(mileage) || 14,
        fuel_price_per_unit: Number(fuelPrice) || 100,
        is_ev: isEv,
        currency,
        estimated_distance_km: manualDistance ? Number(manualDistance) : undefined,
        travellers,
      });
      setResult(res);
    } catch (err) {
      setError((err as Error).message || 'Could not calculate road trip.');
    } finally {
      setCalcLoading(false);
    }
  };

  const handleGenerateFullRoadTrip = async () => {
    setError(null);
    setGeneratingTrip(true);
    const cleanStops = waypoints.filter((w) => w.trim());
    const today = new Date();
    const startDt = new Date(today.getTime() + 7 * 86400000);
    const endDt = new Date(startDt.getTime() + (durationDays - 1) * 86400000);
    const startDate = startDt.toISOString().split('T')[0];
    const endDate = endDt.toISOString().split('T')[0];

    const reqPayload: TripGenerateRequest = {
      destination: cleanStops.slice(1).join(' → ') || cleanStops[0],
      starting_location: cleanStops[0],
      start_date: startDate,
      end_date: endDate,
      duration_days: durationDays,
      budget,
      currency,
      travellers,
      preferences: ['Nature', 'Food', 'Adventure'],
      preferred_transport: 'Car',
      notes: `Road Trip Loop: ${cleanStops.join(' -> ')}. Vehicle: ${vehicleType} (${mileage} ${
        isEv ? 'km/kWh' : 'km/L'
      }). Include scenic routes, highway restaurants, rest stops, and ${
        isEv ? 'EV charging stations' : 'fuel stops'
      }.`,
      ai_provider: 'auto',
      multi_destinations: cleanStops,
      travel_personality: 'Road Trip Enthusiast',
      road_trip_mode: true,
      vehicle_type: vehicleType,
      vehicle_mileage: mileage,
    };

    try {
      const response = await api.generateTrip(reqPayload);
      setPendingDraft({ request: reqPayload, response });
      navigate('/results');
    } catch (err) {
      setError((err as Error).message || 'Failed to generate AI road trip itinerary.');
    } finally {
      setGeneratingTrip(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/12 px-3 py-1 text-xs font-bold text-indigo-700 dark:text-indigo-300">
            <Car className="h-3.5 w-3.5" /> Dedicated Road Trip Mode
          </div>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-white sm:text-4xl">
            Smart Road Trip Planner & Calculator
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Multi-stop route calculator, fuel & toll cost estimator, EV charging stops, highway dining & roadside help.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setWaypoints(['Bengaluru', 'Mysuru', 'Coorg', 'Bengaluru']);
            setCurrency('INR');
            setVehicleType('SUV');
            setMileage(14);
            setIsEv(false);
            setFuelPrice(102);
          }}
          className="rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-bold text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300"
        >
          Load Bengaluru → Mysuru → Coorg Loop
        </button>
      </div>

      {error && (
        <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Config */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              1. Multi-Stop Route Waypoints
            </h2>
            <div className="mt-4 space-y-2.5">
              {waypoints.map((wp, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={wp}
                    onChange={(e) =>
                      setWaypoints((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                  {waypoints.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setWaypoints((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={newStop}
                onChange={(e) => setNewStop(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addWaypoint();
                  }
                }}
                placeholder="Add stop (e.g., Ooty, Chikmagalur)"
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="button"
                onClick={addWaypoint}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white dark:bg-teal-500 dark:text-slate-950"
              >
                <Plus className="h-3.5 w-3.5" /> Stop
              </button>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              2. Vehicle & Mileage Setup
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {VEHICLE_PRESETS.map((vp) => (
                <button
                  key={vp.name}
                  type="button"
                  onClick={() => handleSelectVehicle(vp)}
                  className={`rounded-2xl px-3.5 py-1.5 text-xs font-bold transition ${
                    vehicleType === vp.name
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {vp.name}
                </button>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  {isEv ? 'Efficiency (km/kWh)' : 'Mileage (km/L)'}
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={mileage}
                  onChange={(e) => setMileage(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  {isEv ? `Charging (${currency}/kWh)` : `Fuel Price (${currency}/L)`}
                </label>
                <input
                  type="number"
                  step="1"
                  value={fuelPrice}
                  onChange={(e) => setFuelPrice(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Travellers
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={travellers}
                  onChange={(e) => setTravellers(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Trip Days (for AI Plan)
                </label>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Total Budget ({currency})
                </label>
                <input
                  type="number"
                  min={500}
                  step="500"
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="mt-3">
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Custom Total Distance km (optional — auto-computed if blank)
              </label>
              <input
                type="number"
                placeholder="Auto-estimate via route coordinates"
                value={manualDistance}
                onChange={(e) => setManualDistance(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleCalculate}
                disabled={calcLoading}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                {calcLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Route className="h-4 w-4" />}
                Calculate Fuel, Tolls & Stops
              </button>
              <button
                type="button"
                onClick={handleGenerateFullRoadTrip}
                disabled={generatingTrip}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-teal-600 to-cyan-600 px-5 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-110 disabled:opacity-60"
              >
                {generatingTrip ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Generate Full AI Road Trip Itinerary
              </button>
            </div>
          </div>
        </div>

        {/* Right Output */}
        <div className="lg:col-span-7">
          {!result ? (
            <div className="flex h-full flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white/70 p-12 text-center dark:border-slate-700 dark:bg-slate-900/40">
              <Compass className="h-12 w-12 text-indigo-500" />
              <h3 className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-white">
                Ready for the Open Road
              </h3>
              <p className="mt-2 max-w-md text-sm text-slate-500">
                Click <strong>Calculate Fuel, Tolls & Stops</strong> for instant route economics, or generate a full AI-curated road trip itinerary with scenic stops and stays.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Route Summary Strip */}
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-indigo-600">
                    <Navigation className="h-4 w-4" />
                    {result.waypoints.join(' → ')}
                  </div>
                  <a
                    href={`https://www.google.com/maps/dir/${result.waypoints
                      .map((w) => encodeURIComponent(w))
                      .join('/')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                  >
                    Open Route in Google Maps ↗
                  </a>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
                    <div className="text-xs text-slate-500">Total Distance</div>
                    <div className="mt-1 font-display text-xl font-extrabold text-slate-900 dark:text-white">
                      {result.total_distance_km} km
                    </div>
                    <div className="text-[11px] text-slate-500">~{result.estimated_drive_hours} hrs drive</div>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
                    <div className="flex items-center gap-1 text-xs text-slate-500">
                      {result.is_ev ? (
                        <BatteryCharging className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Fuel className="h-3.5 w-3.5 text-amber-500" />
                      )}
                      {result.is_ev ? 'EV Charge Cost' : 'Fuel Cost'}
                    </div>
                    <div className="mt-1 font-display text-xl font-extrabold text-slate-900 dark:text-white">
                      {formatCurrency(result.estimated_fuel_cost, result.currency)}
                    </div>
                    <div className="text-[11px] text-slate-500">{result.vehicle_type}</div>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
                    <div className="text-xs text-slate-500">Est. Tolls</div>
                    <div className="mt-1 font-display text-xl font-extrabold text-slate-900 dark:text-white">
                      {formatCurrency(result.estimated_toll_cost, result.currency)}
                    </div>
                    <div className="text-[11px] text-slate-500">FASTag / Highway</div>
                  </div>
                  <div className="rounded-2xl bg-teal-50 p-3.5 dark:bg-teal-950/40">
                    <div className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                      Total Drive Split
                    </div>
                    <div className="mt-1 font-display text-xl font-extrabold text-teal-800 dark:text-teal-200">
                      {formatCurrency(result.per_person_road_cost, result.currency)}
                    </div>
                    <div className="text-[11px] text-teal-600">
                      per person ({formatCurrency(result.total_road_cost, result.currency)} total)
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-300">
                  <span className="rounded-full bg-slate-100 px-3 py-1 dark:bg-slate-800">
                    Rest Stops Recommended: <strong>{result.recommended_rest_stops_count}</strong>
                  </span>
                  {result.is_ev && (
                    <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-semibold text-emerald-700 dark:text-emerald-300">
                      EV Charging Stops Needed: {result.ev_charging_stops_needed}
                    </span>
                  )}
                  <span className="rounded-full bg-slate-100 px-3 py-1 dark:bg-slate-800">
                    Est. CO₂: <strong>{result.co2_kg_estimate} kg</strong>
                  </span>
                </div>
              </div>

              {/* Highway Stops & Restaurants */}
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2">
                  <Utensils className="h-5 w-5 text-teal-600" />
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Recommended Rest Stops, Highway Dining & Chargers
                  </h3>
                </div>
                <div className="mt-4 space-y-3">
                  {result.suggested_stops.map((stop, i) => (
                    <div
                      key={i}
                      className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                            {stop.stop_type}
                          </span>
                          <span className="text-xs font-semibold text-slate-500">
                            ~{stop.distance_from_start_km} km • {stop.eta_note}
                          </span>
                        </div>
                        <div className="mt-1 font-display font-bold text-slate-900 dark:text-white">
                          {stop.name}
                        </div>
                        <div className="text-xs text-slate-500">{stop.highlight}</div>
                      </div>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${stop.latitude},${stop.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-teal-600 shadow-xs dark:bg-slate-900"
                      >
                        <MapPin className="h-3.5 w-3.5" /> Map
                      </a>
                    </div>
                  ))}
                </div>
              </div>

              {/* Roadside Assistance */}
              <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-5 dark:border-amber-900/50 dark:bg-amber-950/20">
                <div className="flex items-center gap-2 font-display text-base font-bold text-amber-900 dark:text-amber-300">
                  <PhoneCall className="h-4 w-4" /> Roadside Assistance & Safety Checklist
                </div>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-amber-900/90 dark:text-amber-200">
                  {result.roadside_assistance_numbers.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
