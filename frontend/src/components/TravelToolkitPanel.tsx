import { useEffect, useState } from 'react';
import {
  Briefcase,
  CheckSquare,
  FolderLock,
  Languages,
  Loader2,
  Plus,
  Square,
  Trash2,
  Utensils,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/formatters';
import type { WalletDocItem } from '../lib/travelStore';
import type { GeneratedItinerary, TranslateResponse } from '../types/trip';

interface TravelToolkitPanelProps {
  itinerary: GeneratedItinerary;
  storageKey: string;
}

export function TravelToolkitPanel({ itinerary, storageKey }: TravelToolkitPanelProps) {
  // 1. Packing Checklist state
  const packingItems =
    itinerary.smart_packing_list && itinerary.smart_packing_list.length > 0
      ? itinerary.smart_packing_list
      : (itinerary.packing_tips || []).map((t) => ({
          item: t,
          category: 'Essentials',
          reason: 'Weather & itinerary match',
        }));

  const [checkedItems, setCheckedItems] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(`pack_${storageKey}`);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(`pack_${storageKey}`, JSON.stringify(checkedItems));
    } catch {
      // ignore
    }
  }, [checkedItems, storageKey]);

  const togglePacked = (name: string) => {
    setCheckedItems((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    );
  };

  // 2. Travel Translator state
  const [targetLang, setTargetLang] = useState(itinerary.destination_language || 'Local Language');
  const [phraseInput, setPhraseInput] = useState('');
  const [translating, setTranslating] = useState(false);
  const [translation, setTranslation] = useState<TranslateResponse | null>(null);
  const [transError, setTransError] = useState<string | null>(null);

  const handleTranslate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phraseInput.trim()) return;
    setTranslating(true);
    setTransError(null);
    try {
      const res = await api.translatePhrase({
        text: phraseInput.trim(),
        target_language: targetLang,
        destination: itinerary.destination,
      });
      setTranslation(res);
    } catch (err) {
      setTransError((err as Error).message);
    } finally {
      setTranslating(false);
    }
  };

  // 3. Digital Travel Wallet state
  const [walletDocs, setWalletDocs] = useState<WalletDocItem[]>(() => {
    try {
      const raw = localStorage.getItem(`wallet_${storageKey}`);
      return raw ? (JSON.parse(raw) as WalletDocItem[]) : [];
    } catch {
      return [];
    }
  });
  const [docType, setDocType] = useState<WalletDocItem['type']>('Hotel');
  const [docTitle, setDocTitle] = useState('');
  const [docRef, setDocRef] = useState('');
  const [docDate, setDocDate] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(`wallet_${storageKey}`, JSON.stringify(walletDocs));
    } catch {
      // ignore
    }
  }, [walletDocs, storageKey]);

  const handleAddDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim()) return;
    setWalletDocs((prev) => [
      {
        id: `doc-${Date.now()}`,
        type: docType,
        title: docTitle.trim(),
        referenceCode: docRef.trim() || 'N/A',
        datetime: docDate.trim() || 'Trip Window',
        notes: '',
      },
      ...prev,
    ]);
    setDocTitle('');
    setDocRef('');
    setDocDate('');
  };

  return (
    <div className="space-y-6">
      {/* Food Discovery AI */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5">
          <Utensils className="h-5 w-5 text-amber-500" />
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Food Discovery AI — Must-Try Local Dishes
            </h3>
            <p className="text-xs text-slate-500">
              Iconic regional flavors in {itinerary.destination} with estimated prices
            </p>
          </div>
        </div>

        {itinerary.local_dishes && itinerary.local_dishes.length > 0 ? (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {itinerary.local_dishes.map((dish, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                    {dish.dietary_tag}
                  </span>
                  {dish.approx_cost > 0 && (
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      ~{formatCurrency(dish.approx_cost, itinerary.currency)}
                    </span>
                  )}
                </div>
                <div className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
                  {dish.name}
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{dish.description}</p>
                {dish.where_to_try && (
                  <p className="mt-2 text-[11px] font-semibold text-teal-600">
                    Try at: {dish.where_to_try}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xs text-slate-500">
            Check the Daily Itinerary tab for curated breakfast, lunch, dinner, and cafe stops.
          </p>
        )}
      </div>

      {/* AI Packing Assistant & Travel Translator */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* AI Packing Assistant */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-teal-600" />
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                AI Packing Assistant
              </h3>
            </div>
            <span className="text-xs font-bold text-teal-600">
              {checkedItems.length}/{packingItems.length} Packed
            </span>
          </div>

          <div className="mt-4 space-y-2 max-h-80 overflow-y-auto pr-1">
            {packingItems.map((pk, idx) => {
              const checked = checkedItems.includes(pk.item);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => togglePacked(pk.item)}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition ${
                    checked
                      ? 'border-emerald-200 bg-emerald-50/50 opacity-75 dark:border-emerald-900 dark:bg-emerald-950/20'
                      : 'border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <div>
                    <div
                      className={`text-xs font-bold ${
                        checked ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {pk.item}{' '}
                      <span className="ml-1 rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-900">
                        {pk.category}
                      </span>
                    </div>
                    {pk.reason && <div className="text-[11px] text-slate-500">{pk.reason}</div>}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Travel Translator */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Languages className="h-5 w-5 text-indigo-600" />
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Travel Translator ({itinerary.destination_language || 'Local Phrases'})
            </h3>
          </div>

          {itinerary.essential_phrases && itinerary.essential_phrases.length > 0 && (
            <div className="mt-3 space-y-2 max-h-44 overflow-y-auto pr-1">
              {itinerary.essential_phrases.map((ph, i) => (
                <div
                  key={i}
                  className="rounded-2xl bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-slate-800/60"
                >
                  <div className="flex justify-between font-bold text-slate-900 dark:text-white">
                    <span>{ph.phrase}</span>
                    <span className="text-indigo-600 dark:text-indigo-400">{ph.translation}</span>
                  </div>
                  {ph.pronunciation && (
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Say: <em>{ph.pronunciation}</em> ({ph.context})
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleTranslate} className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex gap-2">
              <input
                type="text"
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
                placeholder="Target language (e.g., Kannada, Japanese)"
                className="w-40 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                value={phraseInput}
                onChange={(e) => setPhraseInput(e.target.value)}
                placeholder="Type phrase to translate..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="submit"
                disabled={translating || !phraseInput.trim()}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {translating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Translate'}
              </button>
            </div>
            {transError && <div className="text-xs text-rose-600">{transError}</div>}
            {translation && (
              <div className="rounded-2xl bg-indigo-50 p-3 text-xs dark:bg-indigo-950/30">
                <div className="font-bold text-indigo-900 dark:text-indigo-200">
                  {translation.translated_text}
                </div>
                {translation.pronunciation && (
                  <div className="text-indigo-700 dark:text-indigo-300">
                    Pronunciation: {translation.pronunciation}
                  </div>
                )}
                {translation.cultural_note && (
                  <div className="mt-1 text-slate-600 dark:text-slate-400">
                    {translation.cultural_note}
                  </div>
                )}
              </div>
            )}
          </form>
        </div>
      </div>

      {/* Digital Travel Wallet */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5">
          <FolderLock className="h-5 w-5 text-emerald-600" />
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Digital Travel Wallet
            </h3>
            <p className="text-xs text-slate-500">
              Keep your flight PNRs, hotel confirmations, entry tickets, and ID notes organized offline on this device.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddDoc} className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-5">
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value as WalletDocItem['type'])}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="Flight">Flight Ticket</option>
            <option value="Hotel">Hotel Booking</option>
            <option value="Train/Bus">Train / Bus PNR</option>
            <option value="Ticket">Attraction Pass</option>
            <option value="ID/Visa">ID / Visa Note</option>
          </select>
          <input
            type="text"
            required
            placeholder="Title (e.g., IndiGo 6E-412)"
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            type="text"
            placeholder="PNR / Confirmation #"
            value={docRef}
            onChange={(e) => setDocRef(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" /> Add to Wallet
          </button>
        </form>

        {walletDocs.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {walletDocs.map((doc) => (
              <div
                key={doc.id}
                className="flex items-start justify-between rounded-2xl border border-slate-100 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div>
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    {doc.type}
                  </span>
                  <div className="mt-1 font-bold text-slate-900 dark:text-white">{doc.title}</div>
                  <div className="text-slate-500">Ref: {doc.referenceCode}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setWalletDocs((p) => p.filter((x) => x.id !== doc.id))}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
