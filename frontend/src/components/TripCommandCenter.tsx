import { useState } from 'react';
import {
  Activity,
  Bell,
  BellRing,
  Briefcase,
  Car,
  Home,
  Loader2,
  Map as MapIcon,
  MessageSquare,
  Plane,
  Send,
  Share2,
  Sliders,
  Sparkles,
  Tag,
  Wallet,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { applySelectedStayToItinerary, formatCurrency } from '../lib/formatters';
import { ItineraryTimeline } from './ItineraryTimeline';
import { TripMap } from './TripMap';
import { StaysShowcase } from './StaysShowcase';
import { BudgetPanel } from './BudgetPanel';
import { WhatIfPanel } from './WhatIfPanel';
import { NearbyRoadPanel } from './NearbyRoadPanel';
import { IntelligencePanel } from './IntelligencePanel';
import { TravelToolkitPanel } from './TravelToolkitPanel';
import { SocialMemoriesPanel } from './SocialMemoriesPanel';
import type {
  AccommodationSuggestion,
  AgentChatMessage,
  DayPlan,
  GeneratedItinerary,
} from '../types/trip';

interface TripCommandCenterProps {
  itinerary: GeneratedItinerary;
  travellers: number;
  durationDays: number;
  storageKey: string;
  notes?: string;
  onChangeNotes?: (notes: string) => void;
  onUpdateDays: (days: DayPlan[]) => void;
  onReplaceItinerary: (updated: GeneratedItinerary) => void;
  onAskAIOptimizeBudget?: () => void;
  optimizingBudget?: boolean;
}

type CenterTab =
  | 'itinerary'
  | 'whatif'
  | 'nearby'
  | 'intelligence'
  | 'stays'
  | 'budget'
  | 'toolkit'
  | 'social'
  | 'logistics';

export function TripCommandCenter({
  itinerary,
  travellers,
  durationDays,
  storageKey,
  notes,
  onChangeNotes,
  onUpdateDays,
  onReplaceItinerary,
  onAskAIOptimizeBudget,
  optimizingBudget = false,
}: TripCommandCenterProps) {
  const [activeTab, setActiveTab] = useState<CenterTab>('itinerary');
  const [selectedDay, setSelectedDay] = useState<number | 'all'>('all');
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [selectedStayName, setSelectedStayName] = useState<string | null>(null);
  const [hiddenGemsOnly, setHiddenGemsOnly] = useState(false);
  const [chosenStayName, setChosenStayName] = useState<string | null>(null);

  const handleSelectStay = (stay: AccommodationSuggestion) => {
    const stayLabel = stay.stay_name || stay.example_stays?.[0] || `${stay.tier} Stay`;
    setChosenStayName(stayLabel);
    setSelectedStayName(stayLabel);
    setSelectedActivityId(null);
    const updated = applySelectedStayToItinerary(
      itinerary,
      stay,
      Math.max(1, durationDays - 1),
      travellers
    );
    onReplaceItinerary(updated);
  };

  // Smart Departure Alert
  const [alertEnabled, setAlertEnabled] = useState(false);
  const nextStop = itinerary.days?.[0]?.activities?.[0];

  const handleToggleDepartureAlert = () => {
    const nextVal = !alertEnabled;
    setAlertEnabled(nextVal);
    if (nextVal && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  };

  // Persistent AI Copilot Chat Drawer
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<AgentChatMessage[]>([
    {
      role: 'assistant',
      content: `Ask me to edit anything in your ${itinerary.destination} trip — e.g. "Make Day 2 cheaper", "Add a sunset cafe on Day 1", or "Swap hotel to a quiet villa".`,
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const handleSendChat = async (textOverride?: string) => {
    const text = (textOverride ?? chatInput).trim();
    if (!text || chatLoading) return;
    const nextHistory: AgentChatMessage[] = [...chatMessages, { role: 'user', content: text }];
    setChatMessages(nextHistory);
    setChatInput('');
    setChatLoading(true);
    try {
      const res = await api.agentChat({
        messages: nextHistory,
        currency: itinerary.currency,
        current_itinerary: itinerary,
      });
      setChatMessages((prev) => [...prev, { role: 'assistant', content: res.reply }]);
      if (res.updated_itinerary) {
        onReplaceItinerary(res.updated_itinerary);
      }
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Could not update: ${(err as Error).message}` },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const tabs: { id: CenterTab; label: string; icon: typeof MapIcon }[] = [
    { id: 'itinerary', label: 'Itinerary & Map', icon: MapIcon },
    { id: 'whatif', label: 'What If? Simulator', icon: Sliders },
    { id: 'nearby', label: 'Nearby & Road Mode', icon: Car },
    { id: 'intelligence', label: 'Health, Risk & CO₂', icon: Activity },
    { id: 'stays', label: 'Homes & Stays', icon: Home },
    { id: 'budget', label: 'Budget & Negotiator', icon: Wallet },
    { id: 'toolkit', label: 'Packing, Food & Translator', icon: Briefcase },
    { id: 'social', label: 'Share, Split & Stories', icon: Share2 },
    { id: 'logistics', label: 'Transport & Notes', icon: Plane },
  ];

  return (
    <div className="mt-6">
      {/* Smart Departure Alert Strip + AI Copilot Trigger */}
      <div className="no-print mb-5 flex flex-col justify-between gap-3 rounded-2xl border border-teal-200/80 bg-teal-50/50 px-4 py-3 dark:border-teal-900/50 dark:bg-teal-950/20 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5 text-xs">
          {alertEnabled ? (
            <BellRing className="h-4 w-4 text-teal-600 animate-bounce" />
          ) : (
            <Bell className="h-4 w-4 text-teal-600" />
          )}
          <span className="text-slate-700 dark:text-slate-200">
            <strong>Smart Departure Alert:</strong>{' '}
            {nextStop
              ? `Next up "${nextStop.name}" (${nextStop.time_slot}) — depart 25 mins early (${nextStop.transport_mode_from_prev || 'Transit'}).`
              : 'Ready to track departure reminders.'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleDepartureAlert}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              alertEnabled
                ? 'bg-emerald-600 text-white'
                : 'border border-teal-300 bg-white text-teal-700 dark:border-teal-800 dark:bg-slate-900 dark:text-teal-300'
            }`}
          >
            {alertEnabled ? 'Alert Active ✓' : 'Enable Alert'}
          </button>

          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950"
          >
            <MessageSquare className="h-3.5 w-3.5" /> AI Chat Copilot
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="no-print flex flex-wrap gap-1.5 border-b border-slate-200 pb-3 dark:border-slate-800">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                active
                  ? 'bg-slate-900 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'itinerary' && itinerary?.days && (
          <div className="space-y-10">
            {itinerary.crowd_intelligence_summary && (
              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 px-4 py-3 text-xs text-indigo-900 dark:border-indigo-900/40 dark:bg-indigo-950/20 dark:text-indigo-200">
                <strong>Crowd Intelligence:</strong> {itinerary.crowd_intelligence_summary}
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <ItineraryTimeline
                  days={itinerary.days}
                  currency={itinerary.currency}
                  selectedDay={selectedDay}
                  onSelectDay={(d) => {
                    setSelectedDay(d);
                    setSelectedActivityId(null);
                  }}
                  selectedActivityId={selectedActivityId}
                  onSelectActivity={(id, dayNum) => {
                    setSelectedActivityId(id);
                    setSelectedStayName(null);
                    if (selectedDay !== 'all' && selectedDay !== dayNum) {
                      setSelectedDay(dayNum);
                    }
                  }}
                  editable
                  onUpdateDays={onUpdateDays}
                  hiddenGemsOnly={hiddenGemsOnly}
                  onToggleHiddenGems={() => setHiddenGemsOnly((v) => !v)}
                />
              </div>
              <div id="trip-map-panel" className="lg:col-span-5">
                <div className="lg:sticky lg:top-24">
                  <TripMap
                    center={itinerary.destination_coordinates}
                    destinationName={itinerary.destination}
                    currency={itinerary.currency}
                    days={itinerary.days}
                    stays={itinerary.accommodation_suggestions}
                    selectedDay={selectedDay}
                    selectedActivityId={selectedActivityId}
                    selectedStayName={selectedStayName}
                    onSelectActivity={(id, dayNum) => {
                      setSelectedActivityId(id);
                      setSelectedStayName(null);
                      setSelectedDay(dayNum);
                    }}
                  />
                </div>
              </div>
            </div>

            {itinerary.accommodation_suggestions?.length > 0 && (
              <StaysShowcase
                stays={itinerary.accommodation_suggestions}
                destination={itinerary.destination}
                currency={itinerary.currency}
                nights={Math.max(1, durationDays - 1)}
                selectedStayName={chosenStayName}
                onSelectStay={handleSelectStay}
                onPinStayOnMap={(name) => {
                  setSelectedActivityId(null);
                  setSelectedStayName(name);
                  document.getElementById('trip-map-panel')?.scrollIntoView({ behavior: 'smooth' });
                }}
              />
            )}
          </div>
        )}

        {activeTab === 'whatif' && (
          <WhatIfPanel
            itinerary={itinerary}
            travellers={travellers}
            onApplySimulatedItinerary={(updated) => {
              onReplaceItinerary(updated);
              setActiveTab('itinerary');
            }}
          />
        )}

        {activeTab === 'nearby' && (
          <NearbyRoadPanel
            center={itinerary.destination_coordinates}
            destination={itinerary.destination}
            currency={itinerary.currency}
            roadTripPlan={itinerary.road_trip_plan}
          />
        )}

        {activeTab === 'intelligence' && (
          <IntelligencePanel
            itinerary={itinerary}
            fixing={chatLoading}
            onFixWithAI={(instruction) => {
              setChatOpen(true);
              handleSendChat(instruction);
            }}
          />
        )}

        {activeTab === 'stays' && (
          <StaysShowcase
            stays={itinerary.accommodation_suggestions || []}
            destination={itinerary.destination}
            currency={itinerary.currency}
            nights={Math.max(1, durationDays - 1)}
            selectedStayName={chosenStayName}
            onSelectStay={handleSelectStay}
            onPinStayOnMap={(name) => {
              setSelectedActivityId(null);
              setSelectedStayName(name);
              setActiveTab('itinerary');
              setTimeout(() => {
                document.getElementById('trip-map-panel')?.scrollIntoView({ behavior: 'smooth' });
              }, 80);
            }}
          />
        )}

        {activeTab === 'budget' && (
          <div className="space-y-6">
            <BudgetPanel
              budget={itinerary.budget_breakdown}
              travellers={travellers}
              onAskAIOptimize={onAskAIOptimizeBudget}
              optimizing={optimizingBudget}
            />

            {/* AI Travel Negotiator */}
            {itinerary.negotiation_tips && itinerary.negotiation_tips.length > 0 && (
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2">
                  <Tag className="h-5 w-5 text-teal-600" />
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    AI Travel Negotiator — Cheaper Booking Strategies
                  </h3>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {itinerary.negotiation_tips.map((tip, i) => (
                    <div
                      key={i}
                      className="rounded-2xl border border-slate-100 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {tip.target_item}
                        </span>
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
                          Save ~{formatCurrency(tip.estimated_savings, itinerary.currency)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-slate-600 dark:text-slate-300">{tip.strategy}</p>
                      {tip.cheaper_alternative && (
                        <p className="mt-1 font-semibold text-teal-700 dark:text-teal-300">
                          Swap: {tip.cheaper_alternative}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'toolkit' && (
          <TravelToolkitPanel itinerary={itinerary} storageKey={storageKey} />
        )}

        {activeTab === 'social' && (
          <SocialMemoriesPanel
            itinerary={itinerary}
            travellers={travellers}
            storageKey={storageKey}
          />
        )}

        {activeTab === 'logistics' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {itinerary.transport_recommendations && (
              <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2.5">
                  <Plane className="h-5 w-5 text-teal-600" />
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Transportation Recommendations
                  </h3>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {itinerary.transport_recommendations.intercity_summary}
                </p>
                <div className="mt-3 rounded-2xl bg-slate-50 p-3.5 text-sm dark:bg-slate-800/60">
                  <span className="font-semibold">Estimated Intercity Cost: </span>
                  {formatCurrency(
                    itinerary.transport_recommendations.estimated_intercity_cost,
                    itinerary.currency
                  )}
                </div>
                <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
                  <strong>Local Transit:</strong>{' '}
                  {itinerary.transport_recommendations.local_transit_tips}
                </p>
                {itinerary.transport_recommendations.recommended_passes?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {itinerary.transport_recommendations.recommended_passes.map((pass) => (
                      <span
                        key={pass}
                        className="rounded-full bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-700 dark:text-teal-300"
                      >
                        {pass}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Local Etiquette & Packing Tips
              </h3>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-600 dark:text-slate-300">
                {(itinerary.local_etiquette_tips || []).map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>

            {onChangeNotes && (
              <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
                <h3 className="font-display text-lg font-bold">Personal Trip Notes</h3>
                <textarea
                  rows={4}
                  value={notes || ''}
                  onChange={(e) => onChangeNotes(e.target.value)}
                  placeholder="Add confirmation codes, check-in times, or personal reminders..."
                  className="mt-3 w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Persistent AI Copilot Slide-Over Drawer */}
      {chatOpen && (
        <div className="no-print fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-teal-600" />
                <div>
                  <div className="font-display text-base font-bold text-slate-900 dark:text-white">
                    AI Trip Editor Chat
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Edit stops, budget, stays, or pace conversationally
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {chatMessages.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-teal-600" /> Updating itinerary...
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 p-3 dark:border-slate-800">
              <div className="mb-2 flex flex-wrap gap-1.5">
                {[
                  'Reduce total cost by 15%',
                  'Add a hidden gem cafe on Day 1',
                  'Make morning pace more relaxed',
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSendChat(q)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {q}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendChat();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Tell AI what to change..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
