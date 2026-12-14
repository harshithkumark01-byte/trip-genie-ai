import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  Calendar,
  Camera,
  Car,
  CloudSun,
  Compass,
  Flame,
  Gift,
  History,
  Map,
  MessageSquare,
  Mic,
  Scale,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import {
  TRAVEL_PERSONALITIES,
  getRecentlyViewed,
  getStoredPersonality,
  setStoredPersonality,
  trackRecentlyViewed,
} from '../lib/travelStore';
import { formatCurrency } from '../lib/formatters';
import type { SavedTrip, TravelPersonality } from '../types/trip';

export function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [quickDest, setQuickDest] = useState('');
  const [personality, setPersonality] = useState<TravelPersonality>(getStoredPersonality());
  const [homeCity, setHomeCity] = useState('Bengaluru, India');
  const [recentDestinations, setRecentDestinations] = useState(() => getRecentlyViewed());
  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>([]);
  const [feeds, setFeeds] = useState<Awaited<ReturnType<typeof api.getDiscoverFeeds>> | null>(null);

  useEffect(() => {
    api
      .getDiscoverFeeds(homeCity, personality)
      .then(setFeeds)
      .catch(() => setFeeds(null));
  }, [homeCity, personality]);

  useEffect(() => {
    if (!user) {
      setSavedTrips([]);
      return;
    }
    api
      .getProfile()
      .then(({ profile }) => {
        if (profile.home_city) setHomeCity(profile.home_city);
        if (profile.travel_personality) {
          const p = profile.travel_personality as TravelPersonality;
          setPersonality(p);
          setStoredPersonality(p);
        }
      })
      .catch(() => {});

    api
      .listTrips()
      .then(({ trips }) => setSavedTrips(trips.slice(0, 3)))
      .catch(() => {});
  }, [user]);

  const handleSelectPersonality = (p: TravelPersonality) => {
    setPersonality(p);
    setStoredPersonality(p);
  };

  const openDestination = (name: string, tag = 'Explore', image?: string) => {
    trackRecentlyViewed({ name, tag, image });
    setRecentDestinations(getRecentlyViewed());
    navigate(`/create?destination=${encodeURIComponent(name)}&personality=${encodeURIComponent(personality)}`);
  };

  const handleQuickStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickDest.trim()) {
      openDestination(quickDest.trim(), 'Quick Plan');
    } else {
      navigate(`/create?personality=${encodeURIComponent(personality)}`);
    }
  };

  const activePersonaMeta =
    TRAVEL_PERSONALITIES.find((p) => p.id === personality) || TRAVEL_PERSONALITIES[0];

  const userName = user?.email ? user.email.split('@')[0] : 'Traveller';

  return (
    <div className="overflow-x-hidden pb-20">
      {/* 1. Welcome Back + One-Click Create My Perfect Trip Hero */}
      <section className="relative mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 lg:px-8 lg:pt-12">
        <div className="rounded-[2rem] border border-slate-200/80 bg-gradient-to-br from-white via-teal-50/35 to-cyan-50/50 p-6 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-teal-950/30 sm:p-10">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/12 px-3.5 py-1 text-xs font-bold text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                  <Sparkles className="h-3.5 w-3.5" /> Welcome back, {userName}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-3 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <UserCheck className="h-3.5 w-3.5 text-teal-600" /> {activePersonaMeta.badge} • {personality}
                </span>
              </div>

              <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
                Create your{' '}
                <span className="bg-gradient-to-r from-teal-600 via-emerald-500 to-cyan-600 bg-clip-text text-transparent">
                  perfect AI trip
                </span>{' '}
                in one click.
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
                Destination selection, road trip fuel & toll routing, live weather risk checks, crowd
                intelligence, hidden gems, and an editable AI chat—built around your{' '}
                <strong className="text-slate-900 dark:text-white">{personality}</strong> profile.
              </p>

              {/* Quick Start Bar + One-Click Actions */}
              <form
                onSubmit={handleQuickStart}
                className="mt-6 flex flex-col gap-2.5 rounded-3xl border border-slate-200 bg-white p-2 shadow-lg shadow-slate-200/40 dark:border-slate-700 dark:bg-slate-950 dark:shadow-none sm:flex-row sm:items-center"
              >
                <div className="flex flex-1 items-center gap-3 px-3">
                  <Compass className="h-5 w-5 shrink-0 text-teal-600 dark:text-teal-400" />
                  <input
                    type="text"
                    value={quickDest}
                    onChange={(e) => setQuickDest(e.target.value)}
                    placeholder="Where to? (e.g., Coorg, Kyoto, Bengaluru → Mysuru → Coorg)"
                    className="w-full bg-transparent py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-teal-600 to-cyan-600 px-6 py-3 text-sm font-bold text-white shadow-md shadow-teal-500/25 transition hover:brightness-110"
                >
                  <Sparkles className="h-4 w-4" />
                  Create My Perfect Trip
                </button>
              </form>

              {/* Next-Level Quick Launchers */}
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/create?mode=surprise')}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 transition hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300"
                >
                  <Gift className="h-3.5 w-3.5" /> Surprise Me!
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/road-trip')}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-800 transition hover:bg-indigo-100 dark:border-indigo-800/60 dark:bg-indigo-950/40 dark:text-indigo-300"
                >
                  <Car className="h-3.5 w-3.5" /> Road Trip Mode
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/create?mode=agent')}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-bold text-teal-800 transition hover:bg-teal-100 dark:border-teal-800/60 dark:bg-teal-950/40 dark:text-teal-300"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> AI Travel Agent
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/create?mode=agent&voice=1')}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Mic className="h-3.5 w-3.5 text-rose-500" /> Voice-to-Trip
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/explore-ai?tab=photo')}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Camera className="h-3.5 w-3.5 text-purple-500" /> Photo-to-Trip
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/explore-ai?tab=compare')}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Scale className="h-3.5 w-3.5 text-sky-500" /> Compare 3 Trips
                </button>
              </div>
            </div>

            {/* Right: Travel Personality Switcher */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-slate-200 bg-white/90 p-5 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-500">
                    Your Travel Personality
                  </h2>
                  <span className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                    Personalizes AI
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {TRAVEL_PERSONALITIES.map((p) => {
                    const active = personality === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPersonality(p.id)}
                        className={`rounded-2xl border px-3 py-2 text-left transition ${
                          active
                            ? 'border-teal-500 bg-teal-500/10 ring-1 ring-teal-500/30 dark:border-teal-400'
                            : 'border-slate-200/80 bg-slate-50/70 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/40'
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {p.id}
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-500 truncate">{p.badge}</div>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-3 rounded-2xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                  <strong>{activePersonaMeta.id}:</strong> {activePersonaMeta.tagline}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dashboard Sections Grid */}
      <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
        {/* 2. Popular Destinations */}
        {feeds?.popular && (
          <section>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Popular Destinations
                </h2>
                <p className="text-sm text-slate-500">
                  Traveller favorites ready for one-click itinerary creation
                </p>
              </div>
              <Link
                to="/explore-ai"
                className="inline-flex items-center gap-1 text-sm font-semibold text-teal-600 hover:underline"
              >
                Predict & Compare <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {feeds.popular.map((dest) => (
                <button
                  key={dest.name}
                  type="button"
                  onClick={() => openDestination(dest.name, dest.tag, dest.image)}
                  className="group relative overflow-hidden rounded-3xl text-left shadow-md transition hover:-translate-y-1"
                >
                  <img
                    src={dest.image}
                    alt={dest.name}
                    className="h-56 w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent" />
                  <div className="absolute left-3.5 top-3.5 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-bold text-slate-900">
                    {dest.weather}
                  </div>
                  <div className="absolute bottom-4 left-4 right-4 text-white">
                    <span className="inline-block rounded-full bg-teal-500/80 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                      {dest.tag}
                    </span>
                    <div className="mt-1 font-display text-lg font-bold">{dest.name}</div>
                    <div className="text-xs text-slate-200">{dest.avg_budget}</div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 3. Trending & 4. Weekend Getaways */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {feeds?.trending && (
            <section className="lg:col-span-6">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-rose-500" />
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Trending Destinations
                </h2>
              </div>
              <div className="mt-4 space-y-3">
                {feeds.trending.map((t) => (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => openDestination(t.name, t.tag, t.image)}
                    className="flex w-full items-center gap-4 rounded-2xl border border-slate-200 bg-white p-3 text-left transition hover:border-teal-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                  >
                    <img
                      src={t.image}
                      alt={t.name}
                      className="h-16 w-20 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-display font-bold text-slate-900 dark:text-white truncate">
                          {t.name}
                        </span>
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-600">
                          <Flame className="h-3 w-3" /> {t.trend}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {t.tag} • {t.avg_budget}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {feeds?.weekend_getaways && (
            <section className="lg:col-span-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Car className="h-5 w-5 text-indigo-500" />
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    Weekend Getaways near {feeds.home_city.split(',')[0]}
                  </h2>
                </div>
                <Link to="/road-trip" className="text-xs font-semibold text-indigo-600 hover:underline">
                  Road Trip Calc
                </Link>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {feeds.weekend_getaways.map((w) => (
                  <button
                    key={w.name}
                    type="button"
                    onClick={() => openDestination(w.name, 'Weekend Getaway')}
                    className="rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-indigo-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400">
                      <span>{w.drive}</span>
                      <span>~{w.budget}</span>
                    </div>
                    <div className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
                      {w.name}
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{w.highlight}</p>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* 5. Recommended for Personality + 6. Weather-Based + 7. Budget-Friendly */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Recommended for Travel Personality */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-600">
              <Sparkles className="h-4 w-4" /> Recommended For {personality}
            </div>
            <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
              Tailored Picks
            </h3>
            <p className="mt-1 text-xs text-slate-500">{activePersonaMeta.tagline}</p>
            <div className="mt-4 space-y-2.5">
              {[
                {
                  name:
                    personality === 'Road Trip Enthusiast'
                      ? 'Bengaluru → Mysuru → Coorg'
                      : personality === 'Luxury Traveller'
                      ? 'Udaipur, Rajasthan'
                      : 'Chikmagalur, Karnataka',
                  note: `${activePersonaMeta.defaultTransport} • ${activePersonaMeta.defaultPrefs.slice(0, 2).join(' & ')}`,
                },
                {
                  name:
                    personality === 'Food Explorer'
                      ? 'Penang, Malaysia'
                      : personality === 'Adventure Seeker'
                      ? 'Rishikesh & Auli, India'
                      : 'Pondicherry, India',
                  note: 'Curated hidden gems & dining',
                },
              ].map((rec) => (
                <button
                  key={rec.name}
                  type="button"
                  onClick={() => openDestination(rec.name, personality)}
                  className="flex w-full items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-left transition hover:bg-teal-50 dark:bg-slate-800/60 dark:hover:bg-teal-950/30"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">{rec.name}</div>
                    <div className="text-xs text-slate-500">{rec.note}</div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-teal-600" />
                </button>
              ))}
            </div>
          </div>

          {/* Weather-Based Destinations */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-600">
                <CloudSun className="h-4 w-4" /> Weather-Based ({feeds?.current_month || 'This Month'})
              </div>
              <Link to="/explore-ai?tab=predict" className="text-xs font-semibold text-sky-600 hover:underline">
                AI Predictor
              </Link>
            </div>
            <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
              Best Weather Right Now
            </h3>
            <div className="mt-4 space-y-2.5">
              {(feeds?.weather_picks || []).map((wp) => (
                <button
                  key={wp.name}
                  type="button"
                  onClick={() => openDestination(wp.name, wp.badge)}
                  className="w-full rounded-2xl bg-slate-50 px-4 py-3 text-left transition hover:bg-sky-50 dark:bg-slate-800/60 dark:hover:bg-sky-950/30"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">{wp.name}</span>
                    <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                      {wp.badge}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">{wp.season_note}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Budget-Friendly Trips */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-600">
              <Wallet className="h-4 w-4" /> Budget-Friendly Trips
            </div>
            <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
              High Value, Low Spend
            </h3>
            <div className="mt-4 space-y-2.5">
              {(feeds?.budget_friendly || []).map((bf) => (
                <button
                  key={bf.name}
                  type="button"
                  onClick={() => openDestination(bf.name, 'Budget Friendly')}
                  className="flex w-full items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-left transition hover:bg-emerald-50 dark:bg-slate-800/60 dark:hover:bg-emerald-950/30"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">{bf.name}</div>
                    <div className="text-xs text-slate-500">{bf.style}</div>
                  </div>
                  <span className="rounded-xl bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    {bf.cost}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 8. Recently Viewed & 9. Saved Trips Preview */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            <div className="flex items-center gap-2">
              <History className="h-5 w-5 text-slate-500" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Recently Viewed Destinations
              </h2>
            </div>
            {recentDestinations.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">
                Click any destination above to start exploring—your recent picks appear here.
              </p>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                {recentDestinations.map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => openDestination(item.name, item.tag, item.image)}
                    className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <span>{item.name}</span>
                    <span className="text-[10px] text-slate-400">• {item.tag}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bookmark className="h-5 w-5 text-teal-600" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Your Saved Trips
                </h2>
              </div>
              <Link to="/trips" className="text-xs font-semibold text-teal-600 hover:underline">
                View All Trips →
              </Link>
            </div>
            {savedTrips.length === 0 ? (
              <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/50 sm:flex-row sm:items-center">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {user
                    ? 'No saved trips yet. Generate your first itinerary and save it here!'
                    : 'Sign in to sync saved itineraries, collaborative votes, and expense splits.'}
                </p>
                <Link
                  to="/create"
                  className="shrink-0 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white"
                >
                  Plan a Trip
                </Link>
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {savedTrips.map((trip) => (
                  <button
                    key={trip.id}
                    type="button"
                    onClick={() => navigate(`/trips/${trip.id}`)}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-left transition hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800/50"
                  >
                    <div className="truncate font-display text-sm font-bold text-slate-900 dark:text-white">
                      {trip.title}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-slate-500">{trip.destination}</div>
                    <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-teal-600">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" /> {trip.duration_days}d
                      </span>
                      <span>{formatCurrency(trip.total_estimated_cost, trip.currency)}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 10. Travel Inspiration + Core Intelligence Highlights */}
        <section className="rounded-3xl bg-gradient-to-r from-slate-900 via-slate-800 to-teal-950 p-6 text-white shadow-xl sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-300">
                <Map className="h-4 w-4" /> Travel Inspiration & AI Templates
              </span>
              <h2 className="mt-1 font-display text-2xl font-bold">
                One-Click Curated Trails
              </h2>
            </div>
            <Link
              to="/community"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2 text-xs font-bold text-white backdrop-blur-md hover:bg-white/25"
            >
              Explore Community & Travel Buddies <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {(feeds?.inspiration || []).map((insp) => (
              <button
                key={insp.title}
                type="button"
                onClick={() => openDestination(insp.route, insp.tag)}
                className="rounded-2xl border border-white/15 bg-white/10 p-4 text-left backdrop-blur-md transition hover:bg-white/20"
              >
                <span className="rounded-full bg-teal-400/20 px-2.5 py-0.5 text-[10px] font-bold text-teal-200">
                  {insp.tag}
                </span>
                <div className="mt-2 font-display text-base font-bold">{insp.title}</div>
                <div className="mt-1 text-xs text-teal-100">{insp.route}</div>
                <div className="mt-2 text-[11px] text-slate-300">{insp.duration}</div>
              </button>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/10 pt-5 text-xs text-slate-300 sm:grid-cols-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-300" /> AI Weather Risk Detector
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-teal-300" /> What If? Trip Simulator
            </div>
            <div className="flex items-center gap-2">
              <Car className="h-4 w-4 text-indigo-300" /> Fuel, Toll & EV Road Mode
            </div>
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-emerald-300" /> Group Expense Settlement
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
