import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookmarkCheck,
  BookmarkPlus,
  Calendar,
  CloudSun,
  Compass,
  Download,
  Gift,
  Loader2,
  Printer,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import {
  exportItineraryMarkdown,
  formatCurrency,
  formatDateRange,
  recalculateItineraryCosts,
} from '../lib/formatters';
import { getHeroCoverFallback, getSafeHeroCover } from '../lib/mediaFallback';
import { TripCommandCenter } from '../components/TripCommandCenter';
import type { DayPlan, GeneratedItinerary } from '../types/trip';

interface TripResultsPageProps {
  onOpenAuth: (reason?: string) => void;
}

export function TripResultsPage({ onOpenAuth }: TripResultsPageProps) {
  const { user, pendingDraft, setPendingDraft } = useAuth();
  const navigate = useNavigate();

  const [itinerary, setItinerary] = useState<GeneratedItinerary | null>(
    pendingDraft?.response.itinerary ?? null
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!pendingDraft || !itinerary) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <Compass className="mx-auto h-12 w-12 text-teal-600" />
        <h1 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-white">
          No generated itinerary in preview
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Create a new trip plan or open one of your saved trips from the dashboard.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/create"
            className="rounded-2xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Plan a Trip
          </Link>
          <Link
            to="/trips"
            className="rounded-2xl border border-slate-200 px-5 py-2.5 text-sm font-semibold dark:border-slate-700"
          >
            My Trips
          </Link>
        </div>
      </div>
    );
  }

  const { request, response, surpriseNote } = pendingDraft;

  const handleUpdateDays = (updatedDays: DayPlan[]) => {
    const recalculated = recalculateItineraryCosts(
      { ...itinerary, days: updatedDays },
      request.travellers,
      request.budget
    );
    setItinerary(recalculated);
    setPendingDraft({
      ...pendingDraft,
      response: { ...response, itinerary: recalculated },
    });
  };

  const handleReplaceItinerary = (updated: GeneratedItinerary) => {
    setItinerary(updated);
    setPendingDraft({
      ...pendingDraft,
      response: { ...response, itinerary: updated },
    });
  };

  const handleSaveTrip = async () => {
    setSaveError(null);
    if (!user) {
      onOpenAuth('Sign in or create a free account to save this itinerary permanently.');
      return;
    }

    setSaving(true);
    try {
      const { trip } = await api.saveTrip({
        title: itinerary.trip_title,
        destination: itinerary.destination,
        destination_country: itinerary.destination_country,
        starting_location: request.starting_location,
        start_date: request.start_date,
        end_date: request.end_date,
        duration_days: itinerary.days.length || request.duration_days,
        travellers: request.travellers,
        budget_total: itinerary.budget_breakdown.user_budget || request.budget,
        currency: itinerary.currency,
        preferences: request.preferences,
        preferred_transport:
          itinerary.transport_recommendations.primary_mode || request.preferred_transport,
        status: 'upcoming',
        cover_image_url: response.cover_image_url,
        summary: itinerary.destination_overview,
        ai_provider: response.ai_provider_used,
        ai_model: response.ai_model_used,
        total_estimated_cost: itinerary.budget_breakdown.total_estimated,
        budget_breakdown: itinerary.budget_breakdown,
        itinerary_json: itinerary,
        notes: request.notes,
      });
      setPendingDraft(null);
      navigate(`/trips/${trip.id}`);
    } catch (err) {
      setSaveError((err as Error).message || 'Failed to save trip.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadMarkdown = () => {
    const md = exportItineraryMarkdown(itinerary);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${itinerary.destination.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-itinerary.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {surpriseNote && (
        <div className="mb-5 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <Gift className="h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <strong>Surprise Destination Selected: {itinerary.destination}!</strong> {surpriseNote}
          </div>
        </div>
      )}

      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl shadow-lg">
        <img
          src={getSafeHeroCover(response.cover_image_url, itinerary.destination)}
          alt={itinerary.destination}
          onError={(e) => {
            const img = e.currentTarget as HTMLImageElement;
            if (img.dataset.fallbackApplied) return;
            img.dataset.fallbackApplied = '1';
            img.src = getHeroCoverFallback(itinerary.destination);
          }}
          className="h-64 w-full object-cover sm:h-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-200 backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5" /> Generated by {response.ai_provider_used} (
                {response.ai_model_used})
              </div>
              <h1 className="mt-2 font-display text-2xl font-extrabold text-white sm:text-4xl">
                {itinerary.trip_title}
              </h1>
              <p className="mt-2 max-w-3xl text-sm text-slate-200">
                {itinerary.destination_overview}
              </p>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
              >
                <Printer className="h-4 w-4" /> Download PDF
              </button>
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
              >
                <Download className="h-4 w-4" /> Export MD
              </button>
              <button
                type="button"
                onClick={handleSaveTrip}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-2xl bg-teal-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-teal-400 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : user ? (
                  <BookmarkCheck className="h-4 w-4" />
                ) : (
                  <BookmarkPlus className="h-4 w-4" />
                )}
                {saving ? 'Saving...' : user ? 'Save to My Trips' : 'Sign In & Save Trip'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {saveError && (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {saveError}
        </div>
      )}

      {/* Quick KPI Strip */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Calendar className="h-4 w-4 text-teal-500" /> Dates & Duration
          </div>
          <div className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
            {itinerary.days.length} Days
          </div>
          <div className="text-xs text-slate-500">
            {formatDateRange(request.start_date, request.end_date)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Wallet className="h-4 w-4 text-teal-500" /> Est. Total vs Budget
          </div>
          <div className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
            {formatCurrency(itinerary.budget_breakdown.total_estimated, itinerary.currency)}
          </div>
          <div
            className={`text-xs font-semibold ${
              itinerary.budget_breakdown.within_budget ? 'text-emerald-600' : 'text-amber-600'
            }`}
          >
            Budget: {formatCurrency(itinerary.budget_breakdown.user_budget, itinerary.currency)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Users className="h-4 w-4 text-teal-500" /> Travellers & Transit
          </div>
          <div className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
            {request.travellers} {request.travellers === 1 ? 'Traveller' : 'Travellers'}
          </div>
          <div className="text-xs text-slate-500">
            From {request.starting_location} (
            {itinerary.transport_recommendations.primary_mode || request.preferred_transport})
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <CloudSun className="h-4 w-4 text-teal-500" /> Weather & Health
          </div>
          <div className="mt-1 line-clamp-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            {itinerary.weather_summary || itinerary.best_time_tip || 'Ready for travel'}
          </div>
          {itinerary.trip_health && (
            <div className="mt-1 text-[11px] font-bold text-emerald-600">
              Health Score: {itinerary.trip_health.score}/100
            </div>
          )}
        </div>
      </div>

      <TripCommandCenter
        itinerary={itinerary}
        travellers={request.travellers}
        durationDays={itinerary.days.length || request.duration_days}
        storageKey={`draft-${itinerary.destination}`}
        onUpdateDays={handleUpdateDays}
        onReplaceItinerary={handleReplaceItinerary}
      />
    </div>
  );
}
