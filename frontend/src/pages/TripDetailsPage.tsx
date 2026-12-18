import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Loader2,
  Printer,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  exportItineraryMarkdown,
  formatDateRange,
  recalculateItineraryCosts,
} from '../lib/formatters';
import { getHeroCoverFallback, getSafeHeroCover } from '../lib/mediaFallback';
import { TripCommandCenter } from '../components/TripCommandCenter';
import type { DayPlan, GeneratedItinerary, SavedTrip, TripStatus } from '../types/trip';

export function TripDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [trip, setTrip] = useState<SavedTrip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [editingTitle, setEditingTitle] = useState(false);
  const [refinePrompt, setRefinePrompt] = useState('');
  const [refining, setRefining] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    api
      .getTrip(id)
      .then(({ trip: loaded }) => {
        setTrip(loaded);
        setHasUnsavedChanges(false);
      })
      .catch((err) => setError((err as Error).message || 'Could not load trip details.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleUpdateDays = (updatedDays: DayPlan[]) => {
    if (!trip) return;
    const recalculated = recalculateItineraryCosts(
      { ...trip.itinerary_json, days: updatedDays },
      trip.travellers,
      trip.budget_total
    );
    setTrip({
      ...trip,
      itinerary_json: recalculated,
      budget_breakdown: recalculated.budget_breakdown,
      total_estimated_cost: recalculated.budget_breakdown.total_estimated,
    });
    setHasUnsavedChanges(true);
  };

  const handleReplaceItinerary = (updated: GeneratedItinerary) => {
    if (!trip) return;
    setTrip({
      ...trip,
      itinerary_json: updated,
      budget_breakdown: updated.budget_breakdown,
      total_estimated_cost: updated.budget_breakdown.total_estimated,
      duration_days: updated.days.length || trip.duration_days,
    });
    setHasUnsavedChanges(true);
  };

  const handleSaveAllChanges = async () => {
    if (!trip) return;
    setSaving(true);
    setError(null);
    setSaveNotice(null);
    try {
      const { trip: updated } = await api.updateTrip(trip.id, {
        title: trip.title,
        status: trip.status,
        notes: trip.notes,
        total_estimated_cost: trip.total_estimated_cost,
        budget_breakdown: trip.budget_breakdown,
        itinerary_json: trip.itinerary_json,
      });
      setTrip(updated);
      setHasUnsavedChanges(false);
      setSaveNotice('All changes saved to database.');
      setTimeout(() => setSaveNotice(null), 3500);
    } catch (err) {
      setError((err as Error).message || 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleRefine = async (customInstruction?: string) => {
    if (!trip) return;
    const instruction = (customInstruction || refinePrompt).trim();
    if (!instruction) return;

    setRefining(true);
    setError(null);
    try {
      const { trip: updated } = await api.refineTrip(trip.id, {
        instruction,
      });
      setTrip(updated);
      setRefinePrompt('');
      setHasUnsavedChanges(false);
      setSaveNotice('Itinerary refined by AI and saved.');
      setTimeout(() => setSaveNotice(null), 4000);
    } catch (err) {
      setError((err as Error).message || 'AI refinement failed.');
    } finally {
      setRefining(false);
    }
  };

  const handleDuplicate = async () => {
    if (!trip) return;
    try {
      const { trip: copy } = await api.duplicateTrip(trip.id);
      navigate(`/trips/${copy.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDelete = async () => {
    if (!trip) return;
    if (!window.confirm(`Delete "${trip.title}" permanently?`)) return;
    try {
      await api.deleteTrip(trip.id);
      navigate('/trips');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleExportMarkdown = () => {
    if (!trip) return;
    const md = exportItineraryMarkdown(trip.itinerary_json);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${trip.destination.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-itinerary.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-28">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  if (error && !trip) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
        <h2 className="mt-3 font-display text-xl font-bold">{error}</h2>
        <Link
          to="/trips"
          className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to My Trips
        </Link>
      </div>
    );
  }

  if (!trip) return null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Breadcrumb & Actions */}
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/trips"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-teal-600 dark:text-slate-300"
        >
          <ArrowLeft className="h-4 w-4" /> Back to My Trips
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={trip.status}
            onChange={(e) => {
              setTrip({ ...trip, status: e.target.value as TripStatus });
              setHasUnsavedChanges(true);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-800 dark:bg-slate-900"
          >
            <option value="upcoming">Upcoming</option>
            <option value="completed">Completed</option>
            <option value="draft">Draft</option>
          </select>

          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" /> Export MD
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <Printer className="h-3.5 w-3.5" /> Download PDF
          </button>
          <button
            type="button"
            onClick={handleDuplicate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <Copy className="h-3.5 w-3.5" /> Duplicate
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
          {hasUnsavedChanges && (
            <button
              type="button"
              onClick={handleSaveAllChanges}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-teal-700 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Changes
            </button>
          )}
        </div>
      </div>

      {saveNotice && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          <span>{saveNotice}</span>
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-3xl shadow-md">
        <img
          src={getSafeHeroCover(trip.cover_image_url, trip.destination)}
          alt={trip.destination}
          onError={(e) => {
            const img = e.currentTarget as HTMLImageElement;
            if (img.dataset.fallbackApplied) return;
            img.dataset.fallbackApplied = '1';
            img.src = getHeroCoverFallback(trip.destination);
          }}
          className="h-56 w-full object-cover sm:h-72"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
          <div className="text-xs font-semibold uppercase tracking-wider text-teal-300">
            {trip.destination} • {formatDateRange(trip.start_date, trip.end_date)} • {trip.travellers}{' '}
            {trip.travellers === 1 ? 'Traveller' : 'Travellers'}
          </div>
          {editingTitle ? (
            <div className="mt-2 flex max-w-xl items-center gap-2">
              <input
                type="text"
                value={trip.title}
                onChange={(e) => {
                  setTrip({ ...trip, title: e.target.value });
                  setHasUnsavedChanges(true);
                }}
                className="w-full rounded-xl bg-white/95 px-3 py-1.5 font-display text-xl font-bold text-slate-900"
              />
              <button
                type="button"
                onClick={() => setEditingTitle(false)}
                className="rounded-xl bg-teal-500 px-3 py-2 text-xs font-bold text-slate-950"
              >
                Done
              </button>
            </div>
          ) : (
            <div className="mt-1 flex items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold text-white sm:text-4xl">
                {trip.title}
              </h1>
              <button
                type="button"
                onClick={() => setEditingTitle(true)}
                className="no-print rounded-lg p-1.5 text-white/75 hover:bg-white/15 hover:text-white"
              >
                <Edit3 className="h-4 w-4" />
              </button>
            </div>
          )}
          <p className="mt-2 max-w-3xl text-sm text-slate-200">{trip.summary}</p>
        </div>
      </div>

      {/* Quick AI Refine Bar */}
      <div className="no-print mt-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleRefine();
          }}
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <div className="flex flex-1 items-center gap-2.5 px-2">
            <Sparkles className="h-5 w-5 shrink-0 text-teal-600" />
            <input
              type="text"
              value={refinePrompt}
              onChange={(e) => setRefinePrompt(e.target.value)}
              placeholder='Quick Smart Modification (e.g., "Add more vegetarian dining" or "Reduce total cost by 20%")'
              className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
          </div>
          <button
            type="submit"
            disabled={refining || !refinePrompt.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950"
          >
            {refining ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {refining ? 'Refining...' : 'Refine & Save'}
          </button>
        </form>
      </div>

      <TripCommandCenter
        itinerary={trip.itinerary_json}
        travellers={trip.travellers}
        durationDays={trip.duration_days}
        storageKey={trip.id}
        notes={trip.notes}
        onChangeNotes={(nextNotes) => {
          setTrip({ ...trip, notes: nextNotes });
          setHasUnsavedChanges(true);
        }}
        onUpdateDays={handleUpdateDays}
        onReplaceItinerary={handleReplaceItinerary}
        optimizingBudget={refining}
        onAskAIOptimizeBudget={() =>
          handleRefine(
            `Adjust accommodation, dining, and paid activities so total estimated cost fits strictly within ${trip.budget_total} ${trip.currency} while keeping the trip memorable.`
          )
        }
      />
    </div>
  );
}
