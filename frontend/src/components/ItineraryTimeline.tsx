import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Coffee,
  Edit3,
  ExternalLink,
  Gem,
  Landmark,
  MapPin,
  Navigation,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  Utensils,
  Waves,
  X,
} from 'lucide-react';
import type { ActivityCategory, ActivityItem, DayPlan, MealType } from '../types/trip';
import { formatCurrency } from '../lib/formatters';
import { getActivityFallbackPhoto, getSafeActivityPhoto } from '../lib/mediaFallback';

interface ItineraryTimelineProps {
  days: DayPlan[];
  currency: string;
  selectedDay: number | 'all';
  onSelectDay: (day: number | 'all') => void;
  selectedActivityId: string | null;
  onSelectActivity: (activityId: string, dayNumber: number) => void;
  editable?: boolean;
  onUpdateDays?: (updatedDays: DayPlan[]) => void;
  hiddenGemsOnly?: boolean;
  onToggleHiddenGems?: () => void;
}

const CATEGORY_META: Record<
  ActivityCategory,
  { label: string; badgeClass: string; icon: typeof Landmark }
> = {
  attraction: {
    label: 'Attraction',
    badgeClass: 'bg-sky-500/10 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300',
    icon: Landmark,
  },
  hidden_gem: {
    label: 'Hidden Gem',
    badgeClass: 'bg-purple-500/10 text-purple-700 dark:bg-purple-400/15 dark:text-purple-300',
    icon: Gem,
  },
  food: {
    label: 'Dining',
    badgeClass: 'bg-amber-500/10 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
    icon: Utensils,
  },
  transport: {
    label: 'Transit',
    badgeClass: 'bg-slate-500/10 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300',
    icon: Navigation,
  },
  shopping: {
    label: 'Shopping',
    badgeClass: 'bg-pink-500/10 text-pink-700 dark:bg-pink-400/15 dark:text-pink-300',
    icon: ShoppingBag,
  },
  relaxation: {
    label: 'Relaxation',
    badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
    icon: Waves,
  },
  accommodation: {
    label: 'Stay',
    badgeClass: 'bg-indigo-500/10 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300',
    icon: Landmark,
  },
};

export function ItineraryTimeline({
  days,
  currency,
  selectedDay,
  onSelectDay,
  selectedActivityId,
  onSelectActivity,
  editable = false,
  onUpdateDays,
  hiddenGemsOnly = false,
  onToggleHiddenGems,
}: ItineraryTimelineProps) {
  const [editingActivity, setEditingActivity] = useState<{
    dayNumber: number;
    activity: ActivityItem;
    isNew: boolean;
  } | null>(null);

  const visibleDays = selectedDay === 'all' ? days : days.filter((d) => d.day_number === selectedDay);

  const handleMove = (dayNumber: number, index: number, direction: -1 | 1) => {
    if (!onUpdateDays) return;
    const nextDays = days.map((d) => {
      if (d.day_number !== dayNumber) return d;
      const target = index + direction;
      if (target < 0 || target >= d.activities.length) return d;
      const copy = [...d.activities];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return { ...d, activities: copy };
    });
    onUpdateDays(nextDays);
  };

  const handleDelete = (dayNumber: number, activityId: string) => {
    if (!onUpdateDays) return;
    const nextDays = days.map((d) =>
      d.day_number === dayNumber
        ? { ...d, activities: d.activities.filter((a) => a.id !== activityId) }
        : d
    );
    onUpdateDays(nextDays);
  };

  const handleOpenAdd = (day: DayPlan) => {
    const fallbackLat = day.activities[0]?.latitude ?? 0;
    const fallbackLng = day.activities[0]?.longitude ?? 0;
    setEditingActivity({
      dayNumber: day.day_number,
      isNew: true,
      activity: {
        id: `d${day.day_number}-custom-${Date.now()}`,
        name: '',
        category: 'attraction',
        meal_type: null,
        time_slot: '04:00 PM - 05:30 PM',
        duration_minutes: 90,
        description: '',
        why_special: 'Added manually',
        address: '',
        latitude: fallbackLat,
        longitude: fallbackLng,
        estimated_cost: 0,
        cost_note: '',
        travel_time_from_prev: '15 mins',
        transport_mode_from_prev: 'Walk',
        booking_tip: '',
        is_hidden_gem: false,
      },
    });
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingActivity || !onUpdateDays) return;

    const { dayNumber, activity, isNew } = editingActivity;
    const nextDays = days.map((d) => {
      if (d.day_number !== dayNumber) return d;
      const activities = isNew
        ? [...d.activities, activity]
        : d.activities.map((a) => (a.id === activity.id ? activity : a));
      return { ...d, activities };
    });
    onUpdateDays(nextDays);
    setEditingActivity(null);
  };

  return (
    <div className="space-y-6">
      {/* Day Selector Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onSelectDay('all')}
          className={`rounded-2xl px-4 py-2 text-sm font-semibold transition ${
            selectedDay === 'all'
              ? 'bg-slate-900 text-white shadow-sm dark:bg-teal-500 dark:text-slate-950'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          All Days ({days.length})
        </button>
        {days.map((day) => (
          <button
            key={day.day_number}
            type="button"
            onClick={() => onSelectDay(day.day_number)}
            className={`rounded-2xl px-4 py-2 text-sm font-semibold transition ${
              selectedDay === day.day_number
                ? 'bg-teal-600 text-white shadow-sm dark:bg-teal-500 dark:text-slate-950'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            Day {day.day_number}
          </button>
        ))}
        {onToggleHiddenGems && (
          <button
            type="button"
            onClick={onToggleHiddenGems}
            className={`ml-auto inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold transition ${
              hiddenGemsOnly
                ? 'bg-purple-600 text-white shadow-sm'
                : 'border border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100 dark:border-purple-900 dark:bg-purple-950/40 dark:text-purple-300'
            }`}
          >
            <Gem className="h-3.5 w-3.5" />
            {hiddenGemsOnly ? 'Showing Hidden Gems Only' : 'Hidden Gems Filter'}
          </button>
        )}
      </div>

      {/* Day Sections */}
      <div className="space-y-8">
        {visibleDays.map((day) => (
          <div
            key={day.day_number}
            className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6"
          >
            <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  <span>Day {day.day_number}</span>
                  <span>•</span>
                  <span>{day.date}</span>
                </div>
                <h3 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                  {day.theme}
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{day.summary}</p>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-center">
                <span className="rounded-2xl bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  Day Cost: {formatCurrency(day.daily_estimated_cost, currency)}
                </span>
                {editable && (
                  <button
                    type="button"
                    onClick={() => handleOpenAdd(day)}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-700 transition hover:bg-teal-100 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/60"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Stop
                  </button>
                )}
              </div>
            </div>

            {/* Activities Timeline */}
            <div className="relative mt-6 space-y-5 pl-6 before:absolute before:bottom-3 before:left-2.5 before:top-3 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
              {day.activities
                .filter((act) => !hiddenGemsOnly || act.is_hidden_gem || act.category === 'hidden_gem')
                .map((activity, idx) => {
                const meta = CATEGORY_META[activity.category] || CATEGORY_META.attraction;
                const Icon = activity.meal_type === 'cafe' ? Coffee : meta.icon;
                const isSelected = selectedActivityId === activity.id;

                return (
                  <div key={activity.id} className="relative">
                    {/* Timeline dot */}
                    <span
                      className={`absolute -left-6 top-5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white text-[10px] font-bold text-white shadow dark:border-slate-900 ${
                        activity.is_hidden_gem ? 'bg-purple-600' : 'bg-teal-600'
                      }`}
                    >
                      {idx + 1}
                    </span>

                    {/* Travel time connector */}
                    {idx > 0 && activity.travel_time_from_prev && (
                      <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        <Navigation className="h-3 w-3 text-teal-500" />
                        <span>
                          {activity.travel_time_from_prev} via {activity.transport_mode_from_prev}
                        </span>
                      </div>
                    )}

                    {/* Activity Card */}
                    <div
                      onClick={() => onSelectActivity(activity.id, day.day_number)}
                      className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                        isSelected
                          ? 'border-teal-500 bg-teal-50/40 shadow-md ring-2 ring-teal-500/20 dark:border-teal-400 dark:bg-teal-950/20'
                          : 'border-slate-200/90 bg-slate-50/60 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-800/30 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex flex-col gap-3.5 sm:flex-row">
                        <div className="h-32 w-full shrink-0 overflow-hidden rounded-xl bg-slate-200 dark:bg-slate-800 sm:h-28 sm:w-32">
                          <img
                            src={getSafeActivityPhoto(activity, idx + day.day_number)}
                            alt={activity.name}
                            loading="lazy"
                            onError={(e) => {
                              const img = e.currentTarget as HTMLImageElement;
                              if (img.dataset.fallbackApplied) return;
                              img.dataset.fallbackApplied = '1';
                              img.src = getActivityFallbackPhoto(activity, idx + day.day_number);
                            }}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                                  <Clock className="h-3.5 w-3.5" />
                                  {activity.time_slot}
                                </span>
                                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}>
                                  <Icon className="h-3 w-3" />
                                  {activity.meal_type
                                    ? activity.meal_type.charAt(0).toUpperCase() + activity.meal_type.slice(1)
                                    : meta.label}
                                </span>
                                {activity.is_hidden_gem && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-purple-700 dark:text-purple-300">
                                    <Sparkles className="h-3 w-3" /> Local Hidden Gem
                                  </span>
                                )}
                                {activity.crowd_level && (
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                      activity.crowd_level.toLowerCase().includes('low')
                                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                        : activity.crowd_level.toLowerCase().includes('high')
                                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                    }`}
                                  >
                                    Crowd: {activity.crowd_level}
                                  </span>
                                )}
                              </div>
                              <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">
                                {activity.name}
                              </h4>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="rounded-xl bg-white px-2.5 py-1 text-xs font-bold text-slate-800 shadow-xs dark:bg-slate-900 dark:text-slate-200">
                                {activity.estimated_cost > 0
                                  ? formatCurrency(activity.estimated_cost, currency)
                                  : 'Free'}
                              </span>
                              {editable && (
                                <div
                                  className="flex items-center gap-1"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleMove(day.day_number, idx, -1)}
                                    disabled={idx === 0}
                                    title="Move up"
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 disabled:opacity-30 dark:hover:bg-slate-700"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleMove(day.day_number, idx, 1)}
                                    disabled={idx === day.activities.length - 1}
                                    title="Move down"
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 disabled:opacity-30 dark:hover:bg-slate-700"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingActivity({
                                        dayNumber: day.day_number,
                                        activity: { ...activity },
                                        isNew: false,
                                      })
                                    }
                                    title="Edit stop"
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-teal-100 hover:text-teal-700 dark:hover:bg-teal-900/50"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(day.day_number, activity.id)}
                                    title="Delete stop"
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-900/50"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                            {activity.description}
                          </p>

                          {activity.why_special && (
                            <p className="mt-1.5 text-xs font-medium text-teal-700 dark:text-teal-300">
                              ✨ View & Highlight: {activity.why_special}
                            </p>
                          )}

                          {(activity.best_visiting_hours || activity.less_crowded_alternative) && (
                            <div className="mt-2 rounded-xl bg-slate-100/80 px-3 py-2 text-[11px] text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                              {activity.best_visiting_hours && (
                                <span>
                                  <strong>Best hours:</strong> {activity.best_visiting_hours}
                                </span>
                              )}
                              {activity.best_visiting_hours && activity.less_crowded_alternative && ' • '}
                              {activity.less_crowded_alternative && (
                                <span>
                                  <strong>Calmer swap:</strong> {activity.less_crowded_alternative}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                            {activity.address && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                                {activity.address}
                              </span>
                            )}
                            {activity.cost_note && <span>• {activity.cost_note}</span>}
                            {activity.booking_tip && (
                              <span className="text-teal-700 dark:text-teal-400">
                                Tip: {activity.booking_tip}
                              </span>
                            )}
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                `${activity.name} ${activity.address || ''}`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 font-semibold text-teal-600 hover:underline dark:text-teal-400"
                            >
                              Maps <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Activity Modal */}
      {editingActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveModal}
            className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {editingActivity.isNew
                  ? `Add Stop to Day ${editingActivity.dayNumber}`
                  : `Edit "${editingActivity.activity.name}"`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingActivity(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">Place / Activity Name</label>
                <input
                  type="text"
                  required
                  value={editingActivity.activity.name}
                  onChange={(e) =>
                    setEditingActivity({
                      ...editingActivity,
                      activity: { ...editingActivity.activity, name: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">Category</label>
                  <select
                    value={editingActivity.activity.category}
                    onChange={(e) =>
                      setEditingActivity({
                        ...editingActivity,
                        activity: {
                          ...editingActivity.activity,
                          category: e.target.value as ActivityCategory,
                          is_hidden_gem: e.target.value === 'hidden_gem',
                        },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="attraction">Attraction</option>
                    <option value="hidden_gem">Hidden Gem</option>
                    <option value="food">Food / Restaurant</option>
                    <option value="shopping">Shopping</option>
                    <option value="relaxation">Relaxation</option>
                    <option value="transport">Transport</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">
                    Meal Type (if food)
                  </label>
                  <select
                    value={editingActivity.activity.meal_type || ''}
                    onChange={(e) =>
                      setEditingActivity({
                        ...editingActivity,
                        activity: {
                          ...editingActivity.activity,
                          meal_type: (e.target.value || null) as MealType | null,
                        },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="">None</option>
                    <option value="breakfast">Breakfast</option>
                    <option value="lunch">Lunch</option>
                    <option value="dinner">Dinner</option>
                    <option value="cafe">Cafe</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">Time Slot</label>
                  <input
                    type="text"
                    required
                    value={editingActivity.activity.time_slot}
                    onChange={(e) =>
                      setEditingActivity({
                        ...editingActivity,
                        activity: { ...editingActivity.activity, time_slot: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">
                    Estimated Cost ({currency})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={editingActivity.activity.estimated_cost}
                    onChange={(e) =>
                      setEditingActivity({
                        ...editingActivity,
                        activity: {
                          ...editingActivity.activity,
                          estimated_cost: Number(e.target.value) || 0,
                        },
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">Address / Neighborhood</label>
                <input
                  type="text"
                  value={editingActivity.activity.address}
                  onChange={(e) =>
                    setEditingActivity({
                      ...editingActivity,
                      activity: { ...editingActivity.activity, address: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">Description</label>
                <textarea
                  rows={3}
                  required
                  value={editingActivity.activity.description}
                  onChange={(e) =>
                    setEditingActivity({
                      ...editingActivity,
                      activity: { ...editingActivity.activity, description: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingActivity(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-teal-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-700"
              >
                Save Stop
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
