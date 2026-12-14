import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Heart,
  MapPin,
  MessageCircle,
  Plus,
  Sparkles,
  Star,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  INITIAL_COMMUNITY_POSTS,
  TRAVEL_BUDDIES,
  TRAVEL_PERSONALITIES,
  getStoredPersonality,
  type CommunityPost,
} from '../lib/travelStore';
import type { TravelPersonality } from '../types/trip';

export function CommunityPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'community' | 'buddies'>('community');
  const [posts, setPosts] = useState<CommunityPost[]>(INITIAL_COMMUNITY_POSTS);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [connectedBuddies, setConnectedBuddies] = useState<string[]>([]);
  const [personalityFilter, setPersonalityFilter] = useState<string>('All');

  // New Review / Story form
  const [showPostForm, setShowPostForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDest, setNewDest] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newRating, setNewRating] = useState(5);
  const [newBudget, setNewBudget] = useState('');

  const handleToggleLike = (id: string) => {
    setLikedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDest.trim()) return;
    const post: CommunityPost = {
      id: `user-${Date.now()}`,
      author: 'You',
      personality: getStoredPersonality(),
      destination: newDest.trim(),
      title: newTitle.trim(),
      summary: newSummary.trim(),
      rating: newRating,
      budgetTag: newBudget.trim() || 'Custom Budget',
      likes: 1,
      isUserCreated: true,
    };
    setPosts((prev) => [post, ...prev]);
    setNewTitle('');
    setNewDest('');
    setNewSummary('');
    setNewBudget('');
    setShowPostForm(false);
  };

  const filteredBuddies = TRAVEL_BUDDIES.filter(
    (b) => personalityFilter === 'All' || b.personality === personalityFilter
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-700 dark:text-teal-300">
            <Users className="h-3.5 w-3.5" /> Social Travel Hub
          </div>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-white sm:text-4xl">
            Travel Community, Reviews & Buddies
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Share real trip reviews, discover tested routes, and connect with travellers matching your style.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPostForm((v) => !v)}
          className="inline-flex items-center gap-2 rounded-2xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" /> Share Trip Review
        </button>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setTab('community')}
          className={`rounded-2xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'community'
              ? 'bg-slate-900 text-white dark:bg-teal-500 dark:text-slate-950'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300'
          }`}
        >
          Community Stories & Reviews ({posts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('buddies')}
          className={`rounded-2xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'buddies'
              ? 'bg-slate-900 text-white dark:bg-teal-500 dark:text-slate-950'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300'
          }`}
        >
          Travel Buddies ({TRAVEL_BUDDIES.length})
        </button>
      </div>

      {showPostForm && (
        <form
          onSubmit={handleCreatePost}
          className="mt-6 rounded-3xl border border-teal-200 bg-white p-6 shadow-sm dark:border-teal-900 dark:bg-slate-900"
        >
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Post a Trip Review & Experience
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <input
              type="text"
              required
              placeholder="Destination (e.g., Coorg, India)"
              value={newDest}
              onChange={(e) => setNewDest(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              type="text"
              required
              placeholder="Review Headline"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Budget tag (e.g., ₹6,000)"
                value={newBudget}
                onChange={(e) => setNewBudget(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              <select
                value={newRating}
                onChange={(e) => setNewRating(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>
                    {r} ★
                  </option>
                ))}
              </select>
            </div>
          </div>
          <textarea
            rows={3}
            required
            placeholder="Share your favorite hidden gems, stay tips, or food spots..."
            value={newSummary}
            onChange={(e) => setNewSummary(e.target.value)}
            className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPostForm(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-5 py-2 text-xs font-bold text-white"
            >
              Publish Review
            </button>
          </div>
        </form>
      )}

      {tab === 'community' && (
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          {posts.map((post) => {
            const liked = likedIds.includes(post.id);
            return (
              <div
                key={post.id}
                className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="rounded-full bg-teal-500/10 px-2.5 py-0.5 font-bold text-teal-700 dark:text-teal-300">
                    {post.personality}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-amber-500">
                    <Star className="h-3.5 w-3.5 fill-amber-400" /> {post.rating.toFixed(1)}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-teal-600" /> {post.destination}
                </div>
                <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
                  {post.title}
                </h3>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {post.summary}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                  <span className="text-slate-500">
                    by <strong>{post.author}</strong> • {post.budgetTag}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleLike(post.id)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold ${
                        liked ? 'bg-rose-50 text-rose-600' : 'text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-rose-500' : ''}`} />
                      {post.likes + (liked ? 1 : 0)}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/create?destination=${encodeURIComponent(post.destination)}`)
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1 font-bold text-teal-700"
                    >
                      <Sparkles className="h-3 w-3" /> Clone
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'buddies' && (
        <div className="mt-6 space-y-5">
          <div className="flex flex-wrap gap-2">
            {['All', ...TRAVEL_PERSONALITIES.map((p) => p.id)].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPersonalityFilter(p)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  personalityFilter === p
                    ? 'bg-teal-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {filteredBuddies.map((b) => {
              const connected = connectedBuddies.includes(b.id);
              return (
                <div
                  key={b.id}
                  className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-cyan-600 font-bold text-white">
                        {b.name[0]}
                      </div>
                      <div>
                        <div className="font-display font-bold text-slate-900 dark:text-white">
                          {b.name}
                        </div>
                        <div className="text-xs text-slate-500">{b.homeCity}</div>
                      </div>
                    </div>
                    <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                      {b.personality as TravelPersonality}
                    </span>
                  </div>

                  <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
                    <div className="font-bold text-slate-900 dark:text-white">{b.destination}</div>
                    <div className="text-slate-500">{b.dates}</div>
                  </div>

                  <p className="mt-3 flex-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {b.bio}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {b.interests.map((int) => (
                      <span
                        key={int}
                        className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      >
                        {int}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setConnectedBuddies((prev) =>
                        prev.includes(b.id) ? prev.filter((x) => x !== b.id) : [...prev, b.id]
                      )
                    }
                    className={`mt-4 inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
                      connected
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950'
                    }`}
                  >
                    {connected ? (
                      <>
                        <MessageCircle className="h-3.5 w-3.5" /> Buddy Request Sent ✓
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-3.5 w-3.5" /> Connect as Travel Buddy
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
