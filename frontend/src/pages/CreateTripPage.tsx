import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Bus,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  Compass,
  Gem,
  Gift,
  Globe2,
  Loader2,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Plane,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Train,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { CURRENCIES } from '../lib/formatters';
import {
  TRAVEL_PERSONALITIES,
  getStoredPersonality,
  setStoredPersonality,
  trackRecentlyViewed,
} from '../lib/travelStore';
import { useAuth } from '../context/AuthContext';
import type {
  AIProviderChoice,
  AgentChatMessage,
  TransportMode,
  TravelPersonality,
  TripGenerateRequest,
  WeatherRiskResponse,
} from '../types/trip';

const TRAVEL_PREFERENCES = [
  'Adventure',
  'Nature',
  'Beaches',
  'Historical Places',
  'Shopping',
  'Food',
  'Relaxation',
  'Art & Culture',
  'Nightlife',
  'Family-Friendly',
];

const TRANSPORT_OPTIONS: { mode: TransportMode; icon: typeof Plane; desc: string }[] = [
  { mode: 'Flight', icon: Plane, desc: 'Fastest long-haul' },
  { mode: 'Train', icon: Train, desc: 'Scenic & central' },
  { mode: 'Bus', icon: Bus, desc: 'Budget intercity' },
  { mode: 'Car', icon: Car, desc: 'Flexible road trip' },
];

const POPULAR_DESTINATIONS = [
  'Kyoto, Japan',
  'Coorg, Karnataka',
  'Paris, France',
  'Bali, Indonesia',
  'Goa, India',
  'Hampi, Karnataka',
];

const LOADING_STAGES = [
  'Checking live weather & travel risk advisories...',
  'Mapping neighborhoods, coordinates & crowd intelligence...',
  'Curating attractions, hidden gems & local dishes...',
  'Calculating transport, fuel, and realistic currency budget...',
  'Running Trip Health Check & finishing touches...',
];

function addDaysISO(dateStr: string, days: number): string {
  const dt = new Date(`${dateStr}T00:00:00`);
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().split('T')[0];
}

type StudioMode = 'perfect' | 'surprise' | 'agent';

export function CreateTripPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, setPendingDraft } = useAuth();

  const initialMode = (searchParams.get('mode') as StudioMode) || 'perfect';
  const [mode, setMode] = useState<StudioMode>(
    initialMode === 'surprise' || initialMode === 'agent' ? initialMode : 'perfect'
  );

  const today = new Date();
  const defaultStart = new Date(today.getTime() + 14 * 86400000).toISOString().split('T')[0];
  const defaultEnd = addDaysISO(defaultStart, 2);

  // Shared / Perfect Trip state
  const [destination, setDestination] = useState(searchParams.get('destination') || '');
  const [multiStops, setMultiStops] = useState<string[]>([]);
  const [newStopInput, setNewStopInput] = useState('');
  const [startingLocation, setStartingLocation] = useState('Bengaluru, India');
  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [budget, setBudget] = useState<number>(15000);
  const [currency, setCurrency] = useState('INR');
  const [travellers, setTravellers] = useState(2);
  const [preferences, setPreferences] = useState<string[]>(['Food', 'Historical Places', 'Nature']);
  const [preferredTransport, setPreferredTransport] = useState<TransportMode>('Car');
  const [personality, setPersonality] = useState<TravelPersonality>(
    (searchParams.get('personality') as TravelPersonality) || getStoredPersonality()
  );
  const [hiddenGemsFocus, setHiddenGemsFocus] = useState(true);
  const [aiProvider, setAiProvider] = useState<AIProviderChoice>('auto');
  const [notes, setNotes] = useState('');

  // Surprise Me state
  const [surpriseBudget, setSurpriseBudget] = useState(5000);
  const [surpriseDays, setSurpriseDays] = useState(2);
  const [surpriseStart, setSurpriseStart] = useState('Bengaluru, India');
  const [surprisePeople, setSurprisePeople] = useState(3);
  const [surpriseTransport, setSurpriseTransport] = useState<TransportMode>('Car');
  const [surpriseCurrency, setSurpriseCurrency] = useState('INR');
  const [surpriseNotes, setSurpriseNotes] = useState('');

  // Risk detector pre-check
  const [riskCheck, setRiskCheck] = useState<WeatherRiskResponse | null>(null);
  const [checkingRisk, setCheckingRisk] = useState(false);

  // Conversational Agent + Voice-to-Trip state
  const [chatMessages, setChatMessages] = useState<AgentChatMessage[]>([
    {
      role: 'assistant',
      content:
        'Hi! I am your AI Travel Agent. Tell me your dream vibe, budget, starting city, and days (or tap the mic to speak), and I will design the entire trip with you.',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [suggestedReq, setSuggestedReq] = useState<TripGenerateRequest | null>(null);
  const [quickFollowups, setQuickFollowups] = useState<string[]>([
    '2-day weekend road trip from Bengaluru under ₹5,000 for 3 friends',
    '4-day food & culture trip to Kyoto in USD',
    '3-day beach & hidden gems trip to Goa by train',
  ]);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const [generating, setGenerating] = useState(false);
  const [stageIdx, setStageIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Pre-fill defaults from user profile if logged in
  useEffect(() => {
    if (!user) return;
    api
      .getProfile()
      .then(({ profile }) => {
        if (profile.home_city) {
          setStartingLocation(profile.home_city);
          setSurpriseStart(profile.home_city);
        }
        if (profile.default_currency) {
          setCurrency(profile.default_currency);
          setSurpriseCurrency(profile.default_currency);
        }
        if (profile.preferred_travel_styles?.length) setPreferences(profile.preferred_travel_styles);
        if (profile.travel_personality) {
          setPersonality(profile.travel_personality as TravelPersonality);
        }
        if (
          profile.preferred_transport === 'Flight' ||
          profile.preferred_transport === 'Train' ||
          profile.preferred_transport === 'Bus' ||
          profile.preferred_transport === 'Car'
        ) {
          setPreferredTransport(profile.preferred_transport);
        }
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!generating) return;
    setStageIdx(0);
    const id = setInterval(() => {
      setStageIdx((prev) => (prev + 1) % LOADING_STAGES.length);
    }, 2600);
    return () => clearInterval(id);
  }, [generating]);

  // Auto-open voice if ?voice=1
  useEffect(() => {
    if (searchParams.get('voice') === '1' && mode === 'agent') {
      toggleVoiceInput();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const durationDays = useMemo(() => {
    const s = new Date(`${startDate}T00:00:00`);
    const e = new Date(`${endDate}T00:00:00`);
    const diff = Math.round((e.getTime() - s.getTime()) / 86400000) + 1;
    return Number.isFinite(diff) && diff > 0 ? Math.min(diff, 21) : 1;
  }, [startDate, endDate]);

  const togglePref = (pref: string) => {
    setPreferences((prev) =>
      prev.includes(pref) ? prev.filter((p) => p !== pref) : [...prev, pref]
    );
  };

  const handleRunRiskCheck = async () => {
    if (!destination.trim()) return;
    setCheckingRisk(true);
    setRiskCheck(null);
    try {
      const res = await api.checkWeatherRisk(destination.trim());
      setRiskCheck(res);
    } catch {
      setRiskCheck(null);
    } finally {
      setCheckingRisk(false);
    }
  };

  const handleAddMultiStop = () => {
    const val = newStopInput.trim();
    if (!val) return;
    if (!destination.trim()) {
      setDestination(val);
    } else {
      setMultiStops((prev) => [...prev, val]);
    }
    setNewStopInput('');
  };

  const handleGenerate = async (overrideReq?: TripGenerateRequest) => {
    setError(null);
    if (!overrideReq && new Date(endDate) < new Date(startDate)) {
      setError('End date must be on or after the start date.');
      return;
    }

    const allStops = [destination.trim(), ...multiStops].filter(Boolean);
    const reqPayload: TripGenerateRequest = overrideReq || {
      destination: allStops.join(' → '),
      starting_location: startingLocation.trim(),
      start_date: startDate,
      end_date: endDate,
      duration_days: durationDays,
      budget: Number(budget) || 500,
      currency,
      travellers,
      preferences,
      preferred_transport: preferredTransport,
      notes: notes.trim(),
      ai_provider: aiProvider,
      multi_destinations: allStops.length > 1 ? allStops : [],
      travel_personality: personality,
      road_trip_mode: preferredTransport === 'Car',
      hidden_gems_focus: hiddenGemsFocus,
    };

    trackRecentlyViewed({ name: reqPayload.destination, tag: personality });

    const controller = new AbortController();
    abortRef.current = controller;
    setGenerating(true);

    try {
      const response = await api.generateTrip(reqPayload, controller.signal);
      setPendingDraft({ request: reqPayload, response });
      navigate('/results');
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError((err as Error).message || 'Failed to generate itinerary. Please try again.');
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleSurpriseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    setGenerating(true);

    try {
      const res = await api.surpriseMe(
        {
          starting_location: surpriseStart.trim(),
          budget: Number(surpriseBudget) || 5000,
          currency: surpriseCurrency,
          duration_days: surpriseDays,
          travellers: surprisePeople,
          preferred_transport: surpriseTransport,
          start_date: startDate,
          preferences,
          travel_personality: personality,
          notes: surpriseNotes.trim(),
          ai_provider: aiProvider,
        },
        controller.signal
      );

      const syntheticReq: TripGenerateRequest = {
        destination: res.chosen_destination,
        starting_location: surpriseStart.trim(),
        start_date: res.itinerary.days[0]?.date || startDate,
        end_date: res.itinerary.days[res.itinerary.days.length - 1]?.date || endDate,
        duration_days: surpriseDays,
        budget: surpriseBudget,
        currency: surpriseCurrency,
        travellers: surprisePeople,
        preferences,
        preferred_transport: surpriseTransport,
        notes: surpriseNotes,
        ai_provider: aiProvider,
        travel_personality: personality,
        road_trip_mode: surpriseTransport === 'Car',
      };

      trackRecentlyViewed({ name: res.chosen_destination, tag: 'Surprise Me' });
      setPendingDraft({
        request: syntheticReq,
        response: {
          itinerary: res.itinerary,
          cover_image_url: res.cover_image_url,
          ai_provider_used: res.ai_provider_used,
          ai_model_used: res.ai_model_used,
        },
        surpriseNote: `${res.surprise_reason} ${res.distance_note}`.trim(),
      });
      navigate('/results');
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError((err as Error).message || 'Surprise Me failed. Please try again.');
      }
    } finally {
      setGenerating(false);
    }
  };

  const sendAgentMessage = async (textOverride?: string) => {
    const text = (textOverride ?? chatInput).trim();
    if (!text || chatLoading) return;
    setError(null);

    const nextHistory: AgentChatMessage[] = [...chatMessages, { role: 'user', content: text }];
    setChatMessages(nextHistory);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await api.agentChat({
        messages: nextHistory,
        starting_location: startingLocation,
        currency,
        travel_personality: personality,
        ai_provider: aiProvider,
      });
      setChatMessages((prev) => [...prev, { role: 'assistant', content: res.reply }]);
      if (res.quick_followups?.length) setQuickFollowups(res.quick_followups);
      if (res.ready_to_generate && res.suggested_request) {
        setSuggestedReq(res.suggested_request);
      }
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Error: ${(err as Error).message}` },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Voice-to-Trip requires a browser supporting Web Speech API (Chrome or Edge).');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setChatInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-700 dark:text-teal-300">
            <Sparkles className="h-3.5 w-3.5" /> AI Trip Studio
          </div>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-white sm:text-4xl">
            Create Your Perfect Trip
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Choose standard multi-city planning, Surprise Me!, Conversational AI Agent, or Road Trip Mode.
          </p>
        </div>

        <Link
          to="/road-trip"
          className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300"
        >
          <Car className="h-4 w-4" /> Open Road Trip Mode →
        </Link>
      </div>

      {/* Mode Switcher */}
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          {
            id: 'perfect' as StudioMode,
            label: 'Create My Perfect Trip',
            sub: 'Multi-city, personality & risk check',
            icon: Sparkles,
          },
          {
            id: 'surprise' as StudioMode,
            label: 'Surprise Me! 🎁',
            sub: 'AI picks destination for your budget',
            icon: Gift,
          },
          {
            id: 'agent' as StudioMode,
            label: 'AI Travel Agent + Voice',
            sub: 'Plan & speak requirements in chat',
            icon: MessageSquare,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${
                active
                  ? 'border-teal-500 bg-teal-50/70 ring-2 ring-teal-500/20 dark:border-teal-400 dark:bg-teal-950/40'
                  : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  active ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800'
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">{tab.label}</div>
                <div className="text-xs text-slate-500">{tab.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Loading Overlay */}
      {generating && (
        <div className="mt-6 rounded-3xl border border-teal-200 bg-gradient-to-br from-teal-50 via-white to-cyan-50 p-8 text-center shadow-lg dark:border-teal-900/60 dark:from-slate-900 dark:via-slate-900 dark:to-teal-950/40">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-lg shadow-teal-500/30 animate-float-slow">
            <Compass className="h-8 w-8 animate-spin" style={{ animationDuration: '4s' }} />
          </div>
          <h2 className="mt-5 font-display text-xl font-bold text-slate-900 dark:text-white">
            {mode === 'surprise'
              ? `Finding a surprise destination for ${surpriseBudget} ${surpriseCurrency}...`
              : `Crafting your ${durationDays}-day ${destination || 'dream'} itinerary...`}
          </h2>
          <p className="mt-2 text-sm font-medium text-teal-700 dark:text-teal-300">
            {LOADING_STAGES[stageIdx]}
          </p>
          <div className="mx-auto mt-5 h-2 max-w-md overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-500 via-emerald-400 to-cyan-500 animate-shimmer transition-all duration-700"
              style={{ width: `${Math.min(95, (stageIdx + 1) * 19)}%` }}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              abortRef.current?.abort();
              setGenerating(false);
            }}
            className="mt-5 rounded-xl border border-slate-300 px-4 py-1.5 text-xs font-semibold text-slate-600 hover:bg-white dark:border-slate-700 dark:text-slate-300"
          >
            Cancel Generation
          </button>
        </div>
      )}

      {error && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <div className="font-semibold">Action could not complete</div>
            <p className="mt-0.5 text-xs opacity-90">{error}</p>
          </div>
        </div>
      )}

      {/* MODE 1: PERFECT TRIP (MULTI-DESTINATION + PERSONALITY + RISK CHECK) */}
      {mode === 'perfect' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleGenerate();
          }}
          className="mt-6 space-y-6"
        >
          {/* Destination & Multi-City Route */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                1. Destination & Multi-City Route
              </h2>
              <button
                type="button"
                disabled={!destination.trim() || checkingRisk}
                onClick={handleRunRiskCheck}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
              >
                {checkingRisk ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                AI Risk Pre-Check
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Primary Destination (City / Country / Route) *
                </label>
                <div className="relative">
                  <MapPin className="absolute left-3.5 top-3 h-4 w-4 text-teal-600" />
                  <input
                    type="text"
                    required
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="e.g., Kyoto, Japan or Coorg, Karnataka"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-teal-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {POPULAR_DESTINATIONS.map((city) => (
                    <button
                      key={city}
                      type="button"
                      onClick={() => setDestination(city)}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 transition hover:border-teal-400 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      {city}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Starting Location *
                </label>
                <div className="relative">
                  <Compass className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={startingLocation}
                    onChange={(e) => setStartingLocation(e.target.value)}
                    placeholder="e.g., Bengaluru, India"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-teal-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                {/* Multi-Destination AI Stops */}
                <div className="mt-3">
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Multi-Destination AI Stops (Optional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newStopInput}
                      onChange={(e) => setNewStopInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddMultiStop();
                        }
                      }}
                      placeholder="Add another city (e.g., Mysuru, Ooty)"
                      className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none dark:border-slate-700 dark:bg-slate-800"
                    />
                    <button
                      type="button"
                      onClick={handleAddMultiStop}
                      className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-teal-500 dark:text-slate-950"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>
                  {multiStops.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-teal-500/15 px-2.5 py-0.5 text-xs font-semibold text-teal-700 dark:text-teal-300">
                        1. {destination}
                      </span>
                      {multiStops.map((stop, idx) => (
                        <span
                          key={`${stop}-${idx}`}
                          className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300"
                        >
                          {idx + 2}. {stop}
                          <button
                            type="button"
                            onClick={() => setMultiStops((p) => p.filter((_, i) => i !== idx))}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Live Weather Risk Detector Output */}
            {riskCheck && (
              <div
                className={`mt-4 rounded-2xl border p-4 text-xs ${
                  riskCheck.risk_advisory.overall_risk_level === 'high'
                    ? 'border-rose-200 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/30'
                    : riskCheck.risk_advisory.overall_risk_level === 'moderate'
                    ? 'border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/30'
                    : 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    {riskCheck.risk_advisory.overall_risk_level === 'low' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                    )}
                    Live Travel Risk Check ({riskCheck.destination}): {riskCheck.weather_summary}
                  </div>
                  <span className="rounded-full bg-white/80 px-2.5 py-0.5 font-bold text-slate-800 dark:bg-slate-800 dark:text-white">
                    Safety Score: {riskCheck.risk_advisory.safety_score}/100
                  </span>
                </div>
                {riskCheck.risk_advisory.alerts.map((al, i) => (
                  <p key={i} className="mt-1.5 text-slate-700 dark:text-slate-300">
                    <strong>{al.title}:</strong> {al.detail} <em>Tip: {al.alternative_suggestion}</em>
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* Dates, Travellers & Budget */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                2. Dates, Travellers & Budget
              </h2>
              <span className="rounded-full bg-teal-500/10 px-3 py-1 text-xs font-bold text-teal-700 dark:text-teal-300">
                {durationDays} {durationDays === 1 ? 'Day' : 'Days'} Trip
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Start Date *
                </label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setStartDate(nextStart);
                      if (new Date(endDate) < new Date(nextStart)) {
                        setEndDate(addDaysISO(nextStart, 2));
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  End Date *
                </label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="date"
                    required
                    min={startDate}
                    max={addDaysISO(startDate, 20)}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Travellers
                </label>
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold">
                    <Users className="h-4 w-4 text-slate-400" />
                    {travellers}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTravellers((v) => Math.max(1, v - 1))}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-sm font-bold shadow-xs dark:bg-slate-700"
                    >
                      -
                    </button>
                    <button
                      type="button"
                      onClick={() => setTravellers((v) => Math.min(20, v + 1))}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-sm font-bold shadow-xs dark:bg-slate-700"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Trip Budget ({currency}) *
              </label>
              <div className="relative max-w-sm">
                <Wallet className="absolute left-3.5 top-3 h-4 w-4 text-teal-600" />
                <input
                  type="number"
                  required
                  min={50}
                  step="50"
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-semibold outline-none focus:border-teal-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          </div>

          {/* Personality, Preferences & Transport */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              3. Travel Personality, Hidden Gems & Transport
            </h2>

            <div className="mt-4">
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                AI Travel Personality Profile
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {TRAVEL_PERSONALITIES.map((p) => {
                  const active = personality === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setPersonality(p.id);
                        setStoredPersonality(p.id);
                      }}
                      className={`rounded-2xl border px-3 py-2 text-left transition ${
                        active
                          ? 'border-teal-500 bg-teal-50 text-teal-900 dark:border-teal-400 dark:bg-teal-950/50 dark:text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold">{p.id}</div>
                      <div className="text-[10px] opacity-75">{p.badge}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5">
              <label className="mb-2.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Interests & Travel Preferences
              </label>
              <div className="flex flex-wrap gap-2">
                {TRAVEL_PREFERENCES.map((pref) => {
                  const active = preferences.includes(pref);
                  return (
                    <button
                      key={pref}
                      type="button"
                      onClick={() => togglePref(pref)}
                      className={`inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'bg-teal-600 text-white shadow-sm dark:bg-teal-500 dark:text-slate-950'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                      {pref}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between rounded-2xl border border-purple-200 bg-purple-50/60 p-3.5 dark:border-purple-900/50 dark:bg-purple-950/20">
              <div className="flex items-center gap-2.5">
                <Gem className="h-5 w-5 text-purple-600" />
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    Hidden Gems Finder Priority
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Prioritize less-crowded local experiences and offbeat viewpoints each day
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={hiddenGemsFocus}
                onChange={(e) => setHiddenGemsFocus(e.target.checked)}
                className="h-5 w-5 accent-purple-600"
              />
            </div>

            <div className="mt-6">
              <label className="mb-2.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Preferred Transportation
              </label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {TRANSPORT_OPTIONS.map(({ mode: m, icon: Icon, desc }) => {
                  const active = preferredTransport === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPreferredTransport(m)}
                      className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition ${
                        active
                          ? 'border-teal-500 bg-teal-50/70 ring-2 ring-teal-500/20 dark:border-teal-400 dark:bg-teal-950/40'
                          : 'border-slate-200 bg-slate-50/70 hover:bg-white dark:border-slate-800 dark:bg-slate-800/50'
                      }`}
                    >
                      <Icon
                        className={`h-5 w-5 ${
                          active ? 'text-teal-600 dark:text-teal-400' : 'text-slate-500'
                        }`}
                      />
                      <span className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                        {m}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">{desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Special Notes / Dietary / Pace
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Vegetarian dining, relaxed mornings, sunset viewpoints"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  AI Model Engine
                </label>
                <select
                  value={aiProvider}
                  onChange={(e) => setAiProvider(e.target.value as AIProviderChoice)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="auto">Auto (Best Available Configured Key)</option>
                  <option value="gemini">Google Gemini API</option>
                  <option value="openai">OpenAI API</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-teal-600 to-cyan-600 px-8 py-4 text-base font-bold text-white shadow-lg shadow-teal-500/25 transition hover:brightness-110 disabled:opacity-60"
            >
              {generating ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" /> Creating Perfect Trip...
                </>
              ) : (
                <>
                  <Sparkles className="h-5 w-5" /> Create My Perfect Trip
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* MODE 2: SURPRISE ME! */}
      {mode === 'surprise' && (
        <form
          onSubmit={handleSurpriseSubmit}
          className="mt-6 rounded-3xl border border-amber-200/80 bg-white p-6 shadow-sm dark:border-amber-900/40 dark:bg-slate-900 sm:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">
                <Gift className="h-3.5 w-3.5" /> Surprise Me! AI Destination Picker
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white">
                Don’t know where to go? Let AI surprise you.
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Enter your budget, duration, starting city, group size, and transport—AI picks the best destination automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSurpriseBudget(5000);
                setSurpriseCurrency('INR');
                setSurpriseDays(2);
                setSurpriseStart('Bengaluru, India');
                setSurprisePeople(3);
                setSurpriseTransport('Car');
              }}
              className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
            >
              Try ₹5,000 Bengaluru Preset
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-500">
                Starting Location *
              </label>
              <input
                type="text"
                required
                value={surpriseStart}
                onChange={(e) => setSurpriseStart(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-500">
                Budget *
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  required
                  min={100}
                  value={surpriseBudget}
                  onChange={(e) => setSurpriseBudget(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                />
                <select
                  value={surpriseCurrency}
                  onChange={(e) => setSurpriseCurrency(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-500">
                Duration (Days)
              </label>
              <input
                type="number"
                min={1}
                max={14}
                value={surpriseDays}
                onChange={(e) => setSurpriseDays(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-500">
                People
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={surprisePeople}
                onChange={(e) => setSurprisePeople(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-500">
                Transport
              </label>
              <select
                value={surpriseTransport}
                onChange={(e) => setSurpriseTransport(e.target.value as TransportMode)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="Car">Car (Road Trip)</option>
                <option value="Train">Train</option>
                <option value="Bus">Bus</option>
                <option value="Flight">Flight</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-500">
                Surprise Preferences
              </label>
              <input
                type="text"
                value={surpriseNotes}
                onChange={(e) => setSurpriseNotes(e.target.value)}
                placeholder="e.g., waterfalls, misty hills, great coffee"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 px-8 py-4 text-base font-bold text-white shadow-lg shadow-amber-500/25 transition hover:brightness-110 disabled:opacity-60"
            >
              {generating ? <Loader2 className="h-5 w-5 animate-spin" /> : <Gift className="h-5 w-5" />}
              Reveal My Surprise Trip!
            </button>
          </div>
        </form>
      )}

      {/* MODE 3: CONVERSATIONAL AI TRAVEL AGENT + VOICE-TO-TRIP */}
      {mode === 'agent' && (
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white">
                <Globe2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Conversational AI Travel Agent
                </h2>
                <p className="text-xs text-slate-500">
                  Type or speak your trip requirements—AI extracts parameters and builds your full plan.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                listening
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4 text-rose-500" />}
              {listening ? 'Stop Listening' : 'Voice-to-Trip Mic'}
            </button>
          </div>

          <div className="mt-4 max-h-[360px] space-y-3 overflow-y-auto pr-1">
            {chatMessages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-teal-600" /> AI Agent is thinking...
              </div>
            )}
          </div>

          {suggestedReq && (
            <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/40 sm:flex-row sm:items-center">
              <div>
                <div className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-300">
                  Trip Blueprint Ready
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  {suggestedReq.destination} • {suggestedReq.duration_days} Days •{' '}
                  {suggestedReq.budget} {suggestedReq.currency} ({suggestedReq.preferred_transport})
                </div>
              </div>
              <button
                type="button"
                disabled={generating}
                onClick={() => handleGenerate(suggestedReq)}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
              >
                <Sparkles className="h-4 w-4" /> Build Full Itinerary Now
              </button>
            </div>
          )}

          {quickFollowups.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {quickFollowups.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendAgentMessage(q)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendAgentMessage();
            }}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Describe your ideal trip (destination, days, budget, group, transport)..."
              className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim()}
              className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950"
            >
              <Send className="h-4 w-4" /> Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
