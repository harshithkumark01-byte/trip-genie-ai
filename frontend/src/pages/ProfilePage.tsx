import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  LogOut,
  Monitor,
  Moon,
  Save,
  Server,
  Sun,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme, type ThemeMode } from '../context/ThemeContext';
import { api } from '../lib/api';
import { CURRENCIES } from '../lib/formatters';
import {
  TRAVEL_PERSONALITIES,
  getStoredPersonality,
  setStoredPersonality,
} from '../lib/travelStore';
import type { BackendHealth, TravelPersonality, UserProfile } from '../types/trip';

interface ProfilePageProps {
  onOpenAuth: (reason?: string) => void;
}

const STYLES = [
  'Adventure',
  'Nature',
  'Beaches',
  'Historical Places',
  'Shopping',
  'Food',
  'Relaxation',
  'Art & Culture',
];

export function ProfilePage({ onOpenAuth }: ProfilePageProps) {
  const { user, signOut, isConfigured: supabaseFrontendConfigured } = useAuth();
  const { theme, setTheme } = useTheme();

  const [profile, setProfile] = useState<Partial<UserProfile>>({
    full_name: '',
    home_city: '',
    default_currency: 'USD',
    preferred_travel_styles: [],
    preferred_transport: 'Flight',
    travel_personality: getStoredPersonality(),
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<BackendHealth | null>(null);

  const googleMapsConfigured = Boolean(
    (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim()
  );

  useEffect(() => {
    api
      .getHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    api
      .getProfile()
      .then(({ profile: p }) => setProfile(p))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [user]);

  const toggleStyle = (style: string) => {
    const current = profile.preferred_travel_styles || [];
    const next = current.includes(style) ? current.filter((s) => s !== style) : [...current, style];
    setProfile({ ...profile, preferred_travel_styles: next });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const { profile: updated } = await api.updateProfile({
        full_name: profile.full_name,
        home_city: profile.home_city,
        default_currency: profile.default_currency,
        preferred_travel_styles: profile.preferred_travel_styles,
        preferred_transport: profile.preferred_transport,
        travel_personality: profile.travel_personality,
        theme_preference: theme,
      });
      if (profile.travel_personality) {
        setStoredPersonality(profile.travel_personality as TravelPersonality);
      }
      setProfile(updated);
      setSavedMsg('Profile & default preferences updated.');
      setTimeout(() => setSavedMsg(null), 3500);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
        Profile & Settings
      </h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Customize your default travel preferences, appearance, and connected services.
      </p>

      <div className="mt-8 space-y-6">
        {/* Theme Selector */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Appearance
          </h2>
          <div className="mt-4 grid grid-cols-3 gap-3 max-w-md">
            {(
              [
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'system', label: 'System', icon: Monitor },
              ] as { id: ThemeMode; label: string; icon: typeof Sun }[]
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTheme(id)}
                className={`flex items-center justify-center gap-2 rounded-2xl border py-3 text-sm font-semibold transition ${
                  theme === id
                    ? 'border-teal-500 bg-teal-50 text-teal-700 dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Account & Travel Preferences */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <User className="h-5 w-5 text-teal-600" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Account & Travel Defaults
              </h2>
            </div>
            {user && (
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-950/40"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            )}
          </div>

          {!user ? (
            <div className="mt-4 rounded-2xl bg-slate-50 p-5 dark:bg-slate-800/60">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Sign in to save your home city, preferred currency, and default travel styles so new trips pre-fill automatically.
              </p>
              <button
                type="button"
                onClick={() => onOpenAuth('Sign in to manage your profile settings.')}
                className="mt-3 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Sign In / Create Account
              </button>
            </div>
          ) : loading ? (
            <div className="py-10 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-teal-600" />
            </div>
          ) : (
            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                    Email
                  </label>
                  <input
                    type="text"
                    disabled
                    value={user.email || ''}
                    className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800/50"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={profile.full_name || ''}
                    onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                    Home / Starting City
                  </label>
                  <input
                    type="text"
                    value={profile.home_city || ''}
                    onChange={(e) => setProfile({ ...profile, home_city: e.target.value })}
                    placeholder="e.g., San Francisco, USA"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">
                    Default Currency
                  </label>
                  <select
                    value={profile.default_currency || 'USD'}
                    onChange={(e) => setProfile({ ...profile, default_currency: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold uppercase text-slate-500">
                  AI Travel Personality Profile
                </label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {TRAVEL_PERSONALITIES.map((p) => {
                    const active = profile.travel_personality === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setStoredPersonality(p.id);
                          setProfile({
                            ...profile,
                            travel_personality: p.id,
                            preferred_travel_styles: p.defaultPrefs,
                            preferred_transport: p.defaultTransport,
                          });
                        }}
                        className={`rounded-2xl border p-3 text-left transition ${
                          active
                            ? 'border-teal-500 bg-teal-50/70 ring-2 ring-teal-500/20 dark:border-teal-400 dark:bg-teal-950/40'
                            : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-900 dark:text-white">
                            {p.id}
                          </span>
                          <span className="text-xs">{p.badge}</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {p.tagline}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold uppercase text-slate-500">
                  Preferred Travel Styles
                </label>
                <div className="flex flex-wrap gap-2">
                  {STYLES.map((style) => {
                    const active = profile.preferred_travel_styles?.includes(style);
                    return (
                      <button
                        key={style}
                        type="button"
                        onClick={() => toggleStyle(style)}
                        className={`rounded-2xl px-3.5 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-teal-600 text-white'
                            : 'border border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {style}
                      </button>
                    );
                  })}
                </div>
              </div>

              {savedMsg && (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{savedMsg}</span>
                </div>
              )}

              {error && (
                <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-2xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Preferences
              </button>
            </form>
          )}
        </div>

        {/* Service Health Diagnostics */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Server className="h-5 w-5 text-teal-600" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Connected Services Status
            </h2>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              {
                label: 'FastAPI Backend',
                ok: Boolean(health),
                detail: health ? 'Connected' : 'Start backend on port 8000',
              },
              {
                label: 'Google Gemini API',
                ok: Boolean(health?.services.gemini_configured),
                detail: health?.services.gemini_configured
                  ? `Model: ${health.services.gemini_model}`
                  : 'Set GEMINI_API_KEY in backend/.env',
              },
              {
                label: 'OpenAI API',
                ok: Boolean(health?.services.openai_configured),
                detail: health?.services.openai_configured
                  ? `Model: ${health.services.openai_model}`
                  : 'Set OPENAI_API_KEY in backend/.env',
              },
              {
                label: 'Supabase Auth & DB',
                ok: Boolean(health?.services.supabase_configured && supabaseFrontendConfigured),
                detail:
                  health?.services.supabase_configured && supabaseFrontendConfigured
                    ? 'Connected'
                    : 'Configure SUPABASE URL & ANON KEY in .env',
              },
              {
                label: 'Maps Engine',
                ok: true,
                detail: googleMapsConfigured
                  ? 'Google Maps JS API Active'
                  : 'Interactive OpenStreetMap (Leaflet) Active',
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {item.label}
                  </div>
                  <div className="text-xs text-slate-500">{item.detail}</div>
                </div>
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    item.ok ? 'bg-emerald-500' : 'bg-amber-400'
                  }`}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
