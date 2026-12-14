import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Leaf,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { api } from '../lib/api';
import type { GeneratedItinerary, RiskAdvisory, TripHealthReport } from '../types/trip';

interface IntelligencePanelProps {
  itinerary: GeneratedItinerary;
  onFixWithAI?: (instruction: string) => void;
  fixing?: boolean;
}

export function IntelligencePanel({
  itinerary,
  onFixWithAI,
  fixing = false,
}: IntelligencePanelProps) {
  const [liveRisk, setLiveRisk] = useState<RiskAdvisory | null>(itinerary.risk_advisory || null);
  const [weatherLine, setWeatherLine] = useState(itinerary.weather_summary || '');
  const [checkingRisk, setCheckingRisk] = useState(false);
  const [health, setHealth] = useState<TripHealthReport | null>(itinerary.trip_health || null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const handleRefreshRisk = async () => {
    setCheckingRisk(true);
    try {
      const res = await api.checkWeatherRisk(
        itinerary.destination,
        itinerary.destination_coordinates?.latitude,
        itinerary.destination_coordinates?.longitude
      );
      setLiveRisk(res.risk_advisory);
      setWeatherLine(res.weather_summary);
    } finally {
      setCheckingRisk(false);
    }
  };

  const handleRunHealthCheck = async () => {
    setCheckingHealth(true);
    try {
      const report = await api.runHealthCheck(itinerary);
      setHealth(report);
    } finally {
      setCheckingHealth(false);
    }
  };

  const carbon = itinerary.carbon_estimate;

  return (
    <div className="space-y-6">
      {/* 1. Trip Health Check */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Activity className="h-5 w-5 text-teal-600" />
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                AI Trip Health Check
              </h3>
              <p className="text-xs text-slate-500">
                Detects unrealistic pacing, long cross-city zig-zags, missing meals, and budget gaps.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRunHealthCheck}
              disabled={checkingHealth}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {checkingHealth ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Re-Scan Schedule
            </button>
            {onFixWithAI && health && health.score < 90 && (
              <button
                type="button"
                disabled={fixing}
                onClick={() =>
                  onFixWithAI(
                    'Fix all Trip Health Check pacing warnings: group nearby stops cleanly, ensure comfortable daily transitions, and keep total within budget.'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" /> Auto-Fix with AI
              </button>
            )}
          </div>
        </div>

        {health && (
          <div className="mt-5">
            <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
              <div
                className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl font-display text-2xl font-extrabold text-white ${
                  health.score >= 85
                    ? 'bg-emerald-500'
                    : health.score >= 68
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
                }`}
              >
                {health.score}
              </div>
              <div>
                <div className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {health.status}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">{health.summary}</p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {health.warnings.map((w, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    {w.severity === 'info' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                    )}
                    {w.title}
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">{w.detail}</p>
                  {w.suggested_fix && (
                    <p className="mt-1 font-medium text-teal-700 dark:text-teal-300">
                      Fix: {w.suggested_fix}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. AI Travel Risk Detector */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 text-amber-500" />
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                AI Travel Risk Detector (Live Weather & Advisories)
              </h3>
              <p className="text-xs text-slate-500">
                {weatherLine || `Checking live weather and road conditions for ${itinerary.destination}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRefreshRisk}
            disabled={checkingRisk}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300"
          >
            {checkingRisk ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Refresh Live Forecast
          </button>
        </div>

        {liveRisk ? (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-3 text-xs">
              <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold dark:bg-slate-800">
                Safety Score: <strong>{liveRisk.safety_score}/100</strong>
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold dark:bg-slate-800">
                Temp: {liveRisk.temperature_summary}
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold dark:bg-slate-800">
                Rain: {liveRisk.rainfall_risk}
              </span>
            </div>

            {liveRisk.alerts.map((al, i) => (
              <div
                key={i}
                className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="font-bold text-slate-900 dark:text-white">
                  [{al.category}] {al.title}
                </div>
                <p className="mt-1 text-slate-600 dark:text-slate-300">{al.detail}</p>
                {al.alternative_suggestion && (
                  <p className="mt-1 text-teal-700 dark:text-teal-300">
                    Suggestion: {al.alternative_suggestion}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xs text-slate-500">
            Click <strong>Refresh Live Forecast</strong> to fetch real-time Open-Meteo risk alerts.
          </p>
        )}
      </div>

      {/* 3. Travel Carbon Calculator */}
      {carbon && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Leaf className="h-5 w-5 text-emerald-600" />
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Travel Carbon Calculator
                </h3>
                <p className="text-xs text-slate-500">
                  Estimated environmental footprint across transport options
                </p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              {carbon.total_kg_co2} kg CO₂e ({carbon.rating})
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {carbon.mode_comparison.map((m) => (
              <div
                key={m.mode}
                className="rounded-2xl border border-slate-100 bg-slate-50 p-3 text-center dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="text-[11px] font-semibold text-slate-500">{m.mode}</div>
                <div className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
                  {m.kg_co2} kg
                </div>
              </div>
            ))}
          </div>

          <ul className="mt-4 list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-300">
            {carbon.eco_tips.map((tip, i) => (
              <li key={i}>{tip}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
