import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Loader2,
  Plus,
  Share2,
  Sparkles,
  ThumbsUp,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/formatters';
import {
  computeExpenseSettlements,
  type GroupExpenseItem,
} from '../lib/travelStore';
import type { GeneratedItinerary, TravelStoryResponse } from '../types/trip';

interface SocialMemoriesPanelProps {
  itinerary: GeneratedItinerary;
  travellers: number;
  storageKey: string;
}

export function SocialMemoriesPanel({
  itinerary,
  travellers,
  storageKey,
}: SocialMemoriesPanelProps) {
  // 1. Public Trip Sharing
  const [copiedShare, setCopiedShare] = useState(false);

  const shareUrl = useMemo(() => {
    const compact = {
      title: itinerary.trip_title,
      destination: itinerary.destination,
      overview: itinerary.destination_overview,
      currency: itinerary.currency,
      total: itinerary.budget_breakdown.total_estimated,
      days: itinerary.days.map((d) => ({
        day: d.day_number,
        theme: d.theme,
        stops: d.activities.map((a) => `${a.time_slot}: ${a.name}`),
      })),
    };
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(compact))));
    return `${window.location.origin}/share?d=${encodeURIComponent(encoded)}`;
  }, [itinerary]);

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2500);
    } catch {
      // ignore
    }
  };

  // 2. Group Voting & Collaborative Planning
  const voteTargets = useMemo(() => {
    const stayNames = (itinerary.accommodation_suggestions || [])
      .slice(0, 3)
      .map((s) => `Stay: ${s.stay_name || s.neighborhood}`);
    const actNames = itinerary.days
      .flatMap((d) => d.activities.slice(0, 2))
      .slice(0, 4)
      .map((a) => `Stop: ${a.name}`);
    return [...stayNames, ...actNames];
  }, [itinerary]);

  const [votes, setVotes] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(`votes_${storageKey}`);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(`votes_${storageKey}`, JSON.stringify(votes));
    } catch {
      // ignore
    }
  }, [votes, storageKey]);

  const castVote = (item: string) => {
    setVotes((prev) => ({ ...prev, [item]: (prev[item] || 0) + 1 }));
  };

  // 3. Group Expense Settlement
  const [members, setMembers] = useState<string[]>(() => {
    const count = Math.max(2, Math.min(travellers, 6));
    return Array.from({ length: count }, (_, i) => (i === 0 ? 'You' : `Friend ${i}`));
  });
  const [newMember, setNewMember] = useState('');
  const [expenses, setExpenses] = useState<GroupExpenseItem[]>(() => {
    try {
      const raw = localStorage.getItem(`expenses_${storageKey}`);
      return raw ? (JSON.parse(raw) as GroupExpenseItem[]) : [];
    } catch {
      return [];
    }
  });
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expPayer, setExpPayer] = useState(members[0] || 'You');

  useEffect(() => {
    try {
      localStorage.setItem(`expenses_${storageKey}`, JSON.stringify(expenses));
    } catch {
      // ignore
    }
  }, [expenses, storageKey]);

  const settlement = useMemo(
    () => computeExpenseSettlements(members, expenses),
    [members, expenses]
  );

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expTitle.trim() || !amt || amt <= 0) return;
    setExpenses((prev) => [
      {
        id: `exp-${Date.now()}`,
        title: expTitle.trim(),
        paidBy: expPayer,
        amount: amt,
        splitAmong: members,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setExpTitle('');
    setExpAmount('');
  };

  // 4. AI Travel Memory & Story Generator
  const [photoCaptions, setPhotoCaptions] = useState<string[]>([
    `Golden hour arrival in ${itinerary.destination}`,
    `Trying authentic local flavors on Day 1`,
  ]);
  const [newCaption, setNewCaption] = useState('');
  const [storyTone, setStoryTone] = useState('Warm & Inspiring');
  const [storyLoading, setStoryLoading] = useState(false);
  const [story, setStory] = useState<TravelStoryResponse | null>(null);
  const [storyError, setStoryError] = useState<string | null>(null);

  const handleGenerateStory = async () => {
    setStoryLoading(true);
    setStoryError(null);
    try {
      const highlights = itinerary.days.map((d) => `Day ${d.day_number}: ${d.theme}`);
      const res = await api.generateStory({
        trip_title: itinerary.trip_title,
        destination: itinerary.destination,
        duration_days: itinerary.days.length,
        highlights,
        photo_captions: photoCaptions,
        tone: storyTone,
      });
      setStory(res);
    } catch (err) {
      setStoryError((err as Error).message);
    } finally {
      setStoryLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Public Trip Sharing & Group Voting */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Share2 className="h-5 w-5 text-teal-600" />
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Public Trip Sharing & Collaboration
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Share this itinerary link with friends so anyone can preview the route, stops, and cost split.
          </p>
          <div className="mt-4 flex gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            />
            <button
              type="button"
              onClick={handleCopyShare}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700"
            >
              {copiedShare ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedShare ? 'Copied!' : 'Copy Link'}
            </button>
          </div>
        </div>

        {/* Group Voting */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-600" />
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Group Voting on Stays & Stops
            </h3>
          </div>
          <div className="mt-3 space-y-2 max-h-48 overflow-y-auto pr-1">
            {voteTargets.map((item) => (
              <div
                key={item}
                className="flex items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-2 text-xs dark:bg-slate-800/60"
              >
                <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                  {item}
                </span>
                <button
                  type="button"
                  onClick={() => castVote(item)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 py-1 font-bold text-indigo-600 shadow-xs hover:bg-indigo-50 dark:bg-slate-900"
                >
                  <ThumbsUp className="h-3 w-3" /> {votes[item] || 0}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Group Expense Settlement */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-emerald-600" />
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Group Expense Settlement ("Who Owes Whom")
              </h3>
              <p className="text-xs text-slate-500">
                Log shared fuel, hotel, or dinner payments and calculate minimal transfers automatically.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newMember}
              onChange={(e) => setNewMember(e.target.value)}
              placeholder="Add member name"
              className="w-36 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="button"
              onClick={() => {
                if (!newMember.trim()) return;
                setMembers((m) => [...m, newMember.trim()]);
                setNewMember('');
              }}
              className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white dark:bg-teal-500 dark:text-slate-950"
            >
              + Member
            </button>
          </div>
        </div>

        <form onSubmit={handleAddExpense} className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-4">
          <input
            type="text"
            required
            placeholder="Expense (e.g., Fuel & Tolls)"
            value={expTitle}
            onChange={(e) => setExpTitle(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-800"
          />
          <div className="flex gap-2">
            <input
              type="number"
              required
              min={1}
              placeholder={`Amount (${itinerary.currency})`}
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <select
              value={expPayer}
              onChange={(e) => setExpPayer(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
            >
              {members.map((m) => (
                <option key={m} value={m}>
                  Paid: {m}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" /> Add Expense
          </button>
        </form>

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase text-slate-500">Logged Expenses</div>
            {expenses.length === 0 ? (
              <p className="text-xs text-slate-400">No shared expenses added yet.</p>
            ) : (
              expenses.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-2 text-xs dark:bg-slate-800/50"
                >
                  <span>
                    <strong>{ex.title}</strong> • Paid by {ex.paidBy}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formatCurrency(ex.amount, itinerary.currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpenses((p) => p.filter((x) => x.id !== ex.id))}
                      className="text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="rounded-2xl bg-emerald-50/70 p-4 dark:bg-emerald-950/20">
            <div className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-300">
              Minimum Settlement Transfers
            </div>
            {settlement.transfers.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">Everyone is settled up!</p>
            ) : (
              <div className="mt-2 space-y-1.5">
                {settlement.transfers.map((tr, i) => (
                  <div key={i} className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    <span className="text-rose-600">{tr.from}</span> owes{' '}
                    <span className="text-emerald-600">{tr.to}</span>{' '}
                    <strong>{formatCurrency(tr.amount, itinerary.currency)}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* AI Travel Memory & Story Generator */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-purple-600" />
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                AI Travel Memory & Story Generator
              </h3>
              <p className="text-xs text-slate-500">
                Add trip photo captions or moments and turn your itinerary into a shareable digital travel journal.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={storyTone}
              onChange={(e) => setStoryTone(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
            >
              <option>Warm & Inspiring</option>
              <option>Fun & Casual</option>
              <option>Poetic Journal</option>
            </select>
            <button
              type="button"
              disabled={storyLoading}
              onClick={handleGenerateStory}
              className="inline-flex items-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-700 disabled:opacity-50"
            >
              {storyLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Generate Travel Story
            </button>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <input
            type="text"
            value={newCaption}
            onChange={(e) => setNewCaption(e.target.value)}
            placeholder="Add a photo memory caption (e.g., 'Misty sunrise coffee at Abbey Falls')"
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="button"
            onClick={() => {
              if (!newCaption.trim()) return;
              setPhotoCaptions((p) => [...p, newCaption.trim()]);
              setNewCaption('');
            }}
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white dark:bg-teal-500 dark:text-slate-950"
          >
            + Add Memory
          </button>
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {photoCaptions.map((cap, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 rounded-full bg-purple-500/10 px-3 py-1 text-[11px] font-medium text-purple-700 dark:text-purple-300"
            >
              📸 {cap}
            </span>
          ))}
        </div>

        {storyError && <div className="mt-3 text-xs text-rose-600">{storyError}</div>}

        {story && (
          <div className="mt-5 rounded-2xl border border-purple-200 bg-purple-50/40 p-5 dark:border-purple-900 dark:bg-purple-950/20">
            <h4 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {story.story_title}
            </h4>
            <p className="text-xs font-medium text-purple-700 dark:text-purple-300">
              {story.subtitle}
            </p>
            <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {story.journal_markdown}
            </div>
            <div className="mt-4 rounded-xl bg-white p-3 text-xs dark:bg-slate-900">
              <strong>Social Caption:</strong> {story.social_caption}{' '}
              <span className="text-teal-600">{story.hashtags.join(' ')}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
