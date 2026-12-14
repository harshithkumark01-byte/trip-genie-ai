import { useState } from 'react';
import {
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Loader2,
  Sliders,
  Sparkles,
  Train,
  Users,
  Wallet,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/formatters';
import type { GeneratedItinerary, TransportMode, WhatIfResponse } from '../types/trip';

interface WhatIfPanelProps {
  itinerary: GeneratedItinerary;
  travellers: number;
  onApplySimulatedItinerary: (updated: GeneratedItinerary) => void;
}

export function WhatIfPanel({
  itinerary,
  travellers,
  onApplySimulatedItinerary,
}: WhatIfPanelProps) {
  const [budgetDelta, setBudgetDelta] = useState(0);
  const [daysDelta, setDaysDelta] = useState(0);
  const [travellersDelta, setTravellersDelta] = useState(0);
  const [newTransport, setNewTransport] = useState<TransportMode | ''>('');
  const [customQuestion, setCustomQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [simResult, setSimResult] = useState<WhatIfResponse | null>(null);

  const presetBump = itinerary.currency === 'INR' ? 2000 : 200;

  const runSimulation = async (overrides?: {
    budgetDelta?: number;
    daysDelta?: number;
    travellersDelta?: number;
    newTransport?: TransportMode | '';
    customQuestion?: string;
  }) => {
    const bDelta = overrides?.budgetDelta ?? budgetDelta;
    const dDelta = overrides?.daysDelta ?? daysDelta;
    const tDelta = overrides?.travellersDelta ?? travellersDelta;
    const tr = overrides?.newTransport ?? newTransport;
    const cq = overrides?.customQuestion ?? customQuestion;

    setLoading(true);
    setError(null);
    try {
      const res = await api.simulateWhatIf({
        current_itinerary: itinerary,
        budget_delta: bDelta,
        days_delta: dDelta,
        travellers_delta: tDelta,
        new_transport: tr || null,
        custom_question: cq,
        current_travellers: travellers,
      });
      setSimResult(res);
    } catch (err) {
      setError((err as Error).message || 'What If simulation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5">
          <Sliders className="h-5 w-5 text-teal-600" />
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              What If? Dynamic Trip Simulator
            </h3>
            <p className="text-xs text-slate-500">
              Experiment with budget, transport, duration, or group size—AI recalculates the entire trip instantly.
            </p>
          </div>
        </div>

        {/* One-Click Scenarios */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setBudgetDelta(presetBump);
              runSimulation({ budgetDelta: presetBump });
            }}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <Wallet className="h-3.5 w-3.5" /> What if +{formatCurrency(presetBump, itinerary.currency)} budget?
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setNewTransport('Train');
              runSimulation({ newTransport: 'Train' });
            }}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-bold text-sky-800 hover:bg-sky-100 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-300"
          >
            <Train className="h-3.5 w-3.5" /> What if Train instead of {itinerary.transport_recommendations.primary_mode}?
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setDaysDelta(1);
              runSimulation({ daysDelta: 1 });
            }}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300"
          >
            <CalendarPlus className="h-3.5 w-3.5" /> What if +1 extra day?
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setTravellersDelta(2);
              runSimulation({ travellersDelta: 2 });
            }}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300"
          >
            <Users className="h-3.5 w-3.5" /> What if +2 more friends?
          </button>
        </div>

        {/* Custom Sliders & Question */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500">
              Budget Change ({itinerary.currency})
            </label>
            <input
              type="number"
              step={itinerary.currency === 'INR' ? 500 : 50}
              value={budgetDelta}
              onChange={(e) => setBudgetDelta(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500">Days Change</label>
            <input
              type="number"
              min={-5}
              max={7}
              value={daysDelta}
              onChange={(e) => setDaysDelta(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500">Friends Change</label>
            <input
              type="number"
              min={-5}
              max={10}
              value={travellersDelta}
              onChange={(e) => setTravellersDelta(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500">Switch Transport</label>
            <select
              value={newTransport}
              onChange={(e) => setNewTransport(e.target.value as TransportMode | '')}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">Keep ({itinerary.transport_recommendations.primary_mode})</option>
              <option value="Flight">Flight</option>
              <option value="Train">Train</option>
              <option value="Bus">Bus</option>
              <option value="Car">Car</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={customQuestion}
            onChange={(e) => setCustomQuestion(e.target.value)}
            placeholder="Custom scenario (e.g., 'What if we upgrade to a luxury villa and focus on food?')"
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => runSimulation()}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-6 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Simulate Scenario
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}
      </div>

      {simResult && (
        <div className="rounded-3xl border border-teal-200 bg-teal-50/50 p-6 dark:border-teal-900 dark:bg-teal-950/20">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="text-xs font-bold uppercase text-teal-700 dark:text-teal-300">
                Simulation Result
              </div>
              <h4 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
                {simResult.summary_of_changes}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => {
                onApplySimulatedItinerary(simResult.updated_itinerary);
                setSimResult(null);
              }}
              className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-teal-700"
            >
              <CheckCircle2 className="h-4 w-4" /> Apply This Plan
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-white p-3.5 dark:bg-slate-900">
              <div className="text-xs text-slate-500">New Total Cost</div>
              <div className="mt-1 font-display text-lg font-bold">
                {formatCurrency(
                  simResult.updated_itinerary.budget_breakdown.total_estimated,
                  simResult.updated_itinerary.currency
                )}
              </div>
            </div>
            <div className="rounded-2xl bg-white p-3.5 dark:bg-slate-900">
              <div className="text-xs text-slate-500">Cost Difference</div>
              <div
                className={`mt-1 font-display text-lg font-bold ${
                  simResult.cost_delta <= 0 ? 'text-emerald-600' : 'text-amber-600'
                }`}
              >
                {simResult.cost_delta > 0 ? '+' : ''}
                {formatCurrency(simResult.cost_delta, simResult.updated_itinerary.currency)}
              </div>
            </div>
            <div className="rounded-2xl bg-white p-3.5 dark:bg-slate-900">
              <div className="text-xs text-slate-500">New Duration</div>
              <div className="mt-1 font-display text-lg font-bold">
                {simResult.updated_itinerary.days.length} Days
              </div>
            </div>
          </div>

          <ul className="mt-4 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
            {simResult.key_impacts.map((imp, i) => (
              <li key={i} className="flex items-start gap-2">
                <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
                <span>{imp}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
