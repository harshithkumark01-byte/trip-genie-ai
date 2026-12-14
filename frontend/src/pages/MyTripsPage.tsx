import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Copy,
  ExternalLink,
  Heart,
  Loader2,
  MapPin,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatCurrency, formatDateRange } from '../lib/formatters';
import type { SavedTrip, TripStatus } from '../types/trip';

interface MyTripsPageProps {
  onOpenAuth: (reason?: string) => void;
}

export function MyTripsPage({ onOpenAuth }: MyTripsPageProps) {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<'all' | 'upcoming' | 'completed' | 'favorites'>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadTrips = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const { trips: data } = await api.listTrips();
      setTrips(data);
    } catch (err) {
      setError((err as Error).message || 'Failed to load your trips.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadTrips();
    } else {
      setTrips([]);
    }
  }, [user]);

  const filteredTrips = useMemo(() => {
    return trips.filter((t) => {
      if (filterTab === 'upcoming' && t.status !== 'upcoming') return false;
      if (filterTab === 'completed' && t.status !== 'completed') return false;
      if (filterTab === 'favorites' && !t.is_favorite) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          t.title.toLowerCase().includes(q) ||
          t.destination.toLowerCase().includes(q) ||
          t.starting_location.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [trips, filterTab, search]);

  const handleDuplicate = async (tripId: string) => {
    setBusyId(tripId);
    try {
      const { trip } = await api.duplicateTrip(tripId);
      setTrips((prev) => [trip, ...prev]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (trip: SavedTrip) => {
    if (!window.confirm(`Delete "${trip.title}"? This cannot be undone.`)) return;
    setBusyId(trip.id);
    try {
      await api.deleteTrip(trip.id);
      setTrips((prev) => prev.filter((t) => t.id !== trip.id));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleFavorite = async (trip: SavedTrip) => {
    setBusyId(trip.id);
    try {
      const { trip: updated } = await api.updateTrip(trip.id, {
        is_favorite: !trip.is_favorite,
      });
      setTrips((prev) => prev.map((t) => (t.id === trip.id ? updated : t)));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleStatus = async (trip: SavedTrip) => {
    const nextStatus: TripStatus = trip.status === 'completed' ? 'upcoming' : 'completed';
    setBusyId(trip.id);
    try {
      const { trip: updated } = await api.updateTrip(trip.id, { status: nextStatus });
      setTrips((prev) => prev.map((t) => (t.id === trip.id ? updated : t)));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <MapPin className="mx-auto h-12 w-12 text-teal-600" />
          <h1 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-white">
            Sign in to view your saved trips
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Access upcoming and completed itineraries, duplicate past plans, and manage your travel budget across devices.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth('Sign in to access your Trip Dashboard.')}
              className="rounded-2xl bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700"
            >
              Sign In / Sign Up
            </button>
            <Link
              to="/create"
              className="rounded-2xl border border-slate-200 px-5 py-2.5 text-sm font-semibold dark:border-slate-700"
            >
              Plan a Trip First
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
            My Trips Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage your upcoming adventures, completed memories, and duplicated templates.
          </p>
        </div>
        <Link
          to="/create"
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-teal-600 to-cyan-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-teal-500/20 transition hover:brightness-110"
        >
          <Plus className="h-4 w-4" /> Plan New Trip
        </Link>
      </div>

      {/* Filters & Search */}
      <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: `All (${trips.length})` },
            { id: 'upcoming', label: `Upcoming (${trips.filter((t) => t.status === 'upcoming').length})` },
            { id: 'completed', label: `Completed (${trips.filter((t) => t.status === 'completed').length})` },
            { id: 'favorites', label: `Favorites (${trips.filter((t) => t.is_favorite).length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id as typeof filterTab)}
              className={`rounded-2xl px-4 py-2 text-sm font-semibold transition ${
                filterTab === tab.id
                  ? 'bg-slate-900 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search destination or title..."
            className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-teal-500 dark:border-slate-800 dark:bg-slate-900"
          />
        </div>
      </div>

      {error && (
        <div className="mt-6 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
        </div>
      ) : filteredTrips.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-slate-300 bg-white/60 p-12 text-center dark:border-slate-700 dark:bg-slate-900/40">
          <MapPin className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-white">
            No trips found
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {trips.length === 0
              ? 'Generate your first AI-powered travel plan to see it here.'
              : 'Try adjusting your search or status filter.'}
          </p>
          <Link
            to="/create"
            className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" /> Create Your First Trip
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredTrips.map((trip) => {
            const withinBudget = trip.total_estimated_cost <= trip.budget_total;
            const isBusy = busyId === trip.id;
            return (
              <div
                key={trip.id}
                className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs transition hover:-translate-y-1 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="relative h-48 overflow-hidden bg-slate-200 dark:bg-slate-800">
                  <img
                    src={
                      trip.cover_image_url ||
                      'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1000&q=80'
                    }
                    alt={trip.destination}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                  <div className="absolute left-3.5 top-3.5 flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide backdrop-blur-md ${
                        trip.status === 'completed'
                          ? 'bg-emerald-500/85 text-white'
                          : 'bg-white/85 text-slate-900'
                      }`}
                    >
                      {trip.status}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleFavorite(trip)}
                    aria-label="Toggle favorite"
                    className="absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-full bg-white/85 text-slate-700 backdrop-blur-md transition hover:scale-105"
                  >
                    <Heart
                      className={`h-4 w-4 ${
                        trip.is_favorite ? 'fill-rose-500 text-rose-500' : 'text-slate-600'
                      }`}
                    />
                  </button>
                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <div className="text-xs font-medium text-teal-200">{trip.destination}</div>
                    <h3 className="truncate font-display text-lg font-bold">{trip.title}</h3>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDateRange(trip.start_date, trip.end_date)} ({trip.duration_days}d)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {trip.travellers}
                    </span>
                  </div>

                  <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {trip.summary}
                  </p>

                  {/* Budget line */}
                  <div className="mt-4 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Est. Cost / Budget</span>
                      <span
                        className={`font-bold ${
                          withinBudget ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'
                        }`}
                      >
                        {formatCurrency(trip.total_estimated_cost, trip.currency)} /{' '}
                        {formatCurrency(trip.budget_total, trip.currency)}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => navigate(`/trips/${trip.id}`)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-700"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Open Trip
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleStatus(trip)}
                        title={
                          trip.status === 'completed' ? 'Mark as Upcoming' : 'Mark as Completed'
                        }
                        className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-emerald-600 dark:hover:bg-slate-800"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDuplicate(trip.id)}
                        title="Duplicate trip"
                        className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-teal-600 dark:hover:bg-slate-800"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(trip)}
                        title="Delete trip"
                        className="rounded-xl p-2 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
