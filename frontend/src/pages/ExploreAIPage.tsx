import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  Camera,
  CloudSun,
  Compass,
  Gem,
  Loader2,
  Scale,
  Sparkles,
  Upload,
} from 'lucide-react';
import { api } from '../lib/api';
import { CURRENCIES, formatCurrency } from '../lib/formatters';
import { getSafeHeroCover } from '../lib/mediaFallback';
import { getStoredPersonality } from '../lib/travelStore';
import type {
  CompareDestinationsResponse,
  DestinationPredictResponse,
  PhotoToTripResponse,
} from '../types/trip';

type ExploreTab = 'compare' | 'predict' | 'photo';

export function ExploreAIPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialTab = (searchParams.get('tab') as ExploreTab) || 'compare';
  const [tab, setTab] = useState<ExploreTab>(
    initialTab === 'predict' || initialTab === 'photo' ? initialTab : 'compare'
  );

  // Compare 3 destinations state
  const [dest1, setDest1] = useState('Coorg, Karnataka');
  const [dest2, setDest2] = useState('Chikmagalur, Karnataka');
  const [dest3, setDest3] = useState('Ooty, Tamil Nadu');
  const [compOrigin, setCompOrigin] = useState('Bengaluru, India');
  const [compDays, setCompDays] = useState(3);
  const [compBudget, setCompBudget] = useState(12000);
  const [compCurrency, setCompCurrency] = useState('INR');
  const [compLoading, setCompLoading] = useState(false);
  const [compResult, setCompResult] = useState<CompareDestinationsResponse | null>(null);

  // Destination Predictor state
  const [predMonth, setPredMonth] = useState('December');
  const [predWeather, setPredWeather] = useState('Cool & Misty Hills');
  const [predBudget, setPredBudget] = useState(15000);
  const [predDays, setPredDays] = useState(3);
  const [predLoading, setPredLoading] = useState(false);
  const [predResult, setPredResult] = useState<DestinationPredictResponse | null>(null);

  // Photo-to-Trip state
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState('image/jpeg');
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoResult, setPhotoResult] = useState<PhotoToTripResponse | null>(null);

  const [error, setError] = useState<string | null>(null);
  const personality = getStoredPersonality();

  const handleCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const list = [dest1, dest2, dest3].map((d) => d.trim()).filter(Boolean);
    if (list.length < 2) {
      setError('Enter at least 2 destinations to compare.');
      return;
    }
    setCompLoading(true);
    try {
      const res = await api.compareDestinations({
        destinations: list,
        starting_location: compOrigin,
        duration_days: compDays,
        budget: compBudget,
        currency: compCurrency,
        travellers: 2,
        travel_personality: personality,
      });
      setCompResult(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCompLoading(false);
    }
  };

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPredLoading(true);
    try {
      const res = await api.predictDestinations({
        starting_location: compOrigin,
        travel_month: predMonth,
        preferred_weather: predWeather,
        budget: predBudget,
        currency: compCurrency,
        duration_days: predDays,
        travel_personality: personality,
      });
      setPredResult(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPredLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoMime(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoPreview(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzePhoto = async () => {
    if (!photoPreview) return;
    setError(null);
    setPhotoLoading(true);
    try {
      const res = await api.photoToTrip({
        image_base64: photoPreview,
        mime_type: photoMime,
        starting_location: compOrigin,
        budget: compBudget,
        currency: compCurrency,
        duration_days: compDays,
      });
      setPhotoResult(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPhotoLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-700 dark:text-teal-300">
          <Sparkles className="h-3.5 w-3.5" /> Next-Level AI Discovery
        </div>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-white sm:text-4xl">
          Compare, Predict & Photo-to-Trip
        </h1>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: 'compare' as ExploreTab, label: 'AI Trip Comparison (3 Destinations)', icon: Scale },
          { id: 'predict' as ExploreTab, label: 'AI Destination Predictor (Season & Weather)', icon: CloudSun },
          { id: 'photo' as ExploreTab, label: 'Photo-to-Trip Vision AI', icon: Camera },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${
                active
                  ? 'bg-slate-900 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* TAB 1: COMPARE 3 DESTINATIONS */}
      {tab === 'compare' && (
        <div className="mt-6 space-y-6">
          <form
            onSubmit={handleCompare}
            className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">Destination 1</label>
                <input
                  type="text"
                  required
                  value={dest1}
                  onChange={(e) => setDest1(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">Destination 2</label>
                <input
                  type="text"
                  required
                  value={dest2}
                  onChange={(e) => setDest2(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">Destination 3</label>
                <input
                  type="text"
                  value={dest3}
                  onChange={(e) => setDest3(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">Starting City</label>
                <input
                  type="text"
                  value={compOrigin}
                  onChange={(e) => setCompOrigin(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">Days</label>
                <input
                  type="number"
                  min={1}
                  max={21}
                  value={compDays}
                  onChange={(e) => setCompDays(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">Budget</label>
                <input
                  type="number"
                  min={100}
                  value={compBudget}
                  onChange={(e) => setCompBudget(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">Currency</label>
                <select
                  value={compCurrency}
                  onChange={(e) => setCompCurrency(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={compLoading}
                className="inline-flex items-center gap-2 rounded-2xl bg-teal-600 px-6 py-3 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {compLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scale className="h-4 w-4" />}
                Compare Destinations with AI
              </button>
            </div>
          </form>

          {compResult && (
            <div className="space-y-6">
              <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-6 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                <div className="flex items-center gap-2 text-xs font-bold uppercase text-emerald-700 dark:text-emerald-300">
                  <Award className="h-4 w-4" /> AI Best Match: {compResult.winner_destination}
                </div>
                <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">
                  {compResult.verdict_summary}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                {compResult.comparisons.map((item) => {
                  const isWinner =
                    item.destination.toLowerCase() === compResult.winner_destination.toLowerCase();
                  return (
                    <div
                      key={item.destination}
                      className={`flex flex-col overflow-hidden rounded-3xl border bg-white shadow-xs dark:bg-slate-900 ${
                        isWinner
                          ? 'border-teal-500 ring-2 ring-teal-500/20'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                        <img
                          src={getSafeHeroCover(item.image_url, item.destination)}
                          alt={item.destination}
                          className="h-40 w-full object-cover"
                        />
                      <div className="flex flex-1 flex-col p-5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                              {item.destination}
                            </h3>
                            <span className="text-xs text-slate-500">
                              {item.distance_km} km • {item.travel_time_note}
                            </span>
                          </div>
                          {isWinner && (
                            <span className="rounded-full bg-teal-500 px-2.5 py-0.5 text-[10px] font-bold text-white">
                              WINNER
                            </span>
                          )}
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
                          <div>
                            <span className="text-slate-500">Est. Cost</span>
                            <div className="font-bold text-slate-900 dark:text-white">
                              {formatCurrency(item.estimated_total_cost, compResult.currency)}
                            </div>
                          </div>
                          <div>
                            <span className="text-slate-500">Experience</span>
                            <div className="font-bold text-teal-600">{item.experience_score}/100</div>
                          </div>
                          <div>
                            <span className="text-slate-500">Weather</span>
                            <div className="font-medium truncate">{item.weather_outlook}</div>
                          </div>
                          <div>
                            <span className="text-slate-500">Crowds</span>
                            <div className="font-medium">{item.crowd_level}</div>
                          </div>
                        </div>

                        <div className="mt-3 text-xs">
                          <strong className="text-purple-600">Hidden Gem:</strong> {item.hidden_gem}
                        </div>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-300">
                          {item.pros.map((p, i) => (
                            <li key={i}>{p}</li>
                          ))}
                        </ul>

                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/create?destination=${encodeURIComponent(item.destination)}`)
                          }
                          className="mt-auto pt-4"
                        >
                          <span className="block w-full rounded-xl bg-slate-900 py-2.5 text-center text-xs font-bold text-white hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950">
                            Plan {item.destination} →
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DESTINATION PREDICTOR */}
      {tab === 'predict' && (
        <div className="mt-6 space-y-6">
          <form
            onSubmit={handlePredict}
            className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">Travel Month</label>
                <select
                  value={predMonth}
                  onChange={(e) => setPredMonth(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {[
                    'January',
                    'February',
                    'March',
                    'April',
                    'May',
                    'June',
                    'July',
                    'August',
                    'September',
                    'October',
                    'November',
                    'December',
                  ].map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">Desired Weather</label>
                <select
                  value={predWeather}
                  onChange={(e) => setPredWeather(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  <option>Cool & Misty Hills</option>
                  <option>Warm Sunny Beaches</option>
                  <option>Crisp Autumn / Snow</option>
                  <option>Pleasant Dry Sightseeing</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Budget ({compCurrency})
                </label>
                <input
                  type="number"
                  value={predBudget}
                  onChange={(e) => setPredBudget(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">Duration (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={21}
                  value={predDays}
                  onChange={(e) => setPredDays(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={predLoading}
                className="inline-flex items-center gap-2 rounded-2xl bg-sky-600 px-6 py-3 text-sm font-bold text-white hover:bg-sky-700 disabled:opacity-60"
              >
                {predLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CloudSun className="h-4 w-4" />
                )}
                Predict Best Destinations
              </button>
            </div>
          </form>

          {predResult && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-sky-50 p-4 text-sm text-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
                {predResult.season_summary}
              </div>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {predResult.predictions.map((p) => (
                  <div
                    key={p.destination}
                    className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                      <img
                        src={getSafeHeroCover(p.image_url, p.destination)}
                        alt={p.destination}
                        className="h-44 w-full object-cover"
                      />
                    <div className="p-5">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                          {p.destination}
                        </h3>
                        <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          {p.match_score}% Match
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        {p.weather_in_month} ({p.temperature_range}) • Crowds: {p.crowd_outlook} •{' '}
                        {formatCurrency(p.estimated_budget, predResult.currency)}
                      </div>
                      <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300">{p.why_now}</p>
                      <div className="mt-3 flex items-center gap-1.5 text-xs text-purple-600">
                        <Gem className="h-3.5 w-3.5" /> Hidden Gem: {p.hidden_gem_spot}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/create?destination=${encodeURIComponent(p.destination)}`)
                        }
                        className="mt-4 w-full rounded-xl bg-teal-600 py-2.5 text-xs font-bold text-white hover:bg-teal-700"
                      >
                        Create Itinerary for {p.destination}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PHOTO-TO-TRIP */}
      {tab === 'photo' && (
        <div className="mt-6 space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Upload a Travel Photo — AI Finds Matching Destinations
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Drop a photo of a beach, mountain, cafe street, or temple and Gemini/OpenAI Vision will identify the vibe and suggest trips matching your budget.
            </p>

            <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row">
              <label className="flex h-44 w-full cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800/50 sm:w-80">
                <Upload className="h-8 w-8 text-teal-600" />
                <span className="mt-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                  Choose Image (JPG / PNG / WebP)
                </span>
                <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
              </label>

              {photoPreview && (
                <img
                  src={photoPreview}
                  alt="Uploaded preview"
                  className="h-44 w-full rounded-3xl object-cover shadow-md sm:w-72"
                />
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                disabled={!photoPreview || photoLoading}
                onClick={handleAnalyzePhoto}
                className="inline-flex items-center gap-2 rounded-2xl bg-purple-600 px-6 py-3 text-sm font-bold text-white hover:bg-purple-700 disabled:opacity-50"
              >
                {photoLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Compass className="h-4 w-4" />
                )}
                Find Similar Destinations
              </button>
            </div>
          </div>

          {photoResult && (
            <div className="space-y-5">
              <div className="rounded-3xl border border-purple-200 bg-purple-50/70 p-5 dark:border-purple-900 dark:bg-purple-950/30">
                <div className="text-xs font-bold uppercase text-purple-700 dark:text-purple-300">
                  Detected Place / Aesthetic
                </div>
                <div className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                  {photoResult.detected_place_or_vibe}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {photoResult.architectural_and_scenery_cues.map((cue, i) => (
                    <span
                      key={i}
                      className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {cue}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                {photoResult.matching_destinations.map((m) => (
                  <div
                    key={m.destination}
                    className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                      <img
                        src={getSafeHeroCover(m.image_url, m.destination)}
                        alt={m.destination}
                        className="h-40 w-full object-cover"
                      />
                    <div className="p-5">
                      <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                        {m.destination}
                      </h3>
                      <div className="mt-1 text-xs text-teal-600 font-semibold">
                        Est. {formatCurrency(m.estimated_budget, compCurrency)} • Best: {m.best_season}
                      </div>
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                        {m.similarity_reason}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/create?destination=${encodeURIComponent(m.destination)}`)
                        }
                        className="mt-4 w-full rounded-xl bg-slate-900 py-2 text-xs font-bold text-white dark:bg-teal-500 dark:text-slate-950"
                      >
                        Plan This Trip →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
