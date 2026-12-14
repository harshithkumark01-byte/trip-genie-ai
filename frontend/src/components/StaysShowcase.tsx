import { useState } from 'react';
import {
  BedDouble,
  Building2,
  ExternalLink,
  Home,
  MapPin,
  Sparkles,
  Star,
} from 'lucide-react';
import type { AccommodationSuggestion } from '../types/trip';
import { formatCurrency } from '../lib/formatters';

interface StaysShowcaseProps {
  stays: AccommodationSuggestion[];
  destination: string;
  currency: string;
  nights: number;
  onPinStayOnMap?: (stayName: string) => void;
}

const FALLBACK_HOME_IMG =
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1000&q=80';
const FALLBACK_HOTEL_IMG =
  'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=80';

function isHomeStay(stayType = ''): boolean {
  const lower = stayType.toLowerCase();
  return (
    lower.includes('home') ||
    lower.includes('villa') ||
    lower.includes('apartment') ||
    lower.includes('loft') ||
    lower.includes('guesthouse')
  );
}

export function StaysShowcase({
  stays,
  destination,
  currency,
  nights,
  onPinStayOnMap,
}: StaysShowcaseProps) {
  const [filter, setFilter] = useState<'all' | 'homes' | 'rooms'>('all');

  const filtered = stays.filter((s) => {
    if (filter === 'all') return true;
    const home = isHomeStay(s.stay_type);
    return filter === 'homes' ? home : !home;
  });

  if (!stays || stays.length === 0) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <BedDouble className="mx-auto h-10 w-10 text-slate-400" />
        <p className="mt-2 text-sm text-slate-500">
          No stay recommendations available for this trip yet.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Homes, Apartments & Room Stays in {destination}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Estimated nightly & {Math.max(1, nights)}-night total prices in {currency}.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: `All Stays (${stays.length})` },
            {
              id: 'homes',
              label: `Homes & Apartments (${stays.filter((s) => isHomeStay(s.stay_type)).length})`,
            },
            {
              id: 'rooms',
              label: `Hotel Rooms (${stays.filter((s) => !isHomeStay(s.stay_type)).length})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as typeof filter)}
              className={`rounded-2xl px-4 py-2 text-xs font-semibold transition ${
                filter === tab.id
                  ? 'bg-slate-900 text-white dark:bg-teal-500 dark:text-slate-950'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((stay, idx) => {
          const home = isHomeStay(stay.stay_type);
          const name = stay.stay_name || stay.example_stays?.[0] || `${stay.tier} Stay`;
          const totalStay =
            stay.total_stay_cost && stay.total_stay_cost > 0
              ? stay.total_stay_cost
              : stay.estimated_nightly_rate * Math.max(1, nights);
          const fallbackImg = home ? FALLBACK_HOME_IMG : FALLBACK_HOTEL_IMG;
          const mapsUrl =
            stay.latitude && stay.longitude
              ? `https://www.google.com/maps/search/?api=1&query=${stay.latitude},${stay.longitude}`
              : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${name} ${stay.neighborhood} ${destination}`
                )}`;

          return (
            <div
              key={`${name}-${idx}`}
              className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs transition hover:-translate-y-1 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="relative h-48 overflow-hidden bg-slate-200 dark:bg-slate-800">
                <img
                  src={stay.image_url || fallbackImg}
                  alt={name}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = fallbackImg;
                  }}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />

                <div className="absolute left-3.5 top-3.5 flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-slate-900 backdrop-blur-md">
                    {home ? <Home className="h-3 w-3 text-teal-600" /> : <Building2 className="h-3 w-3 text-indigo-600" />}
                    {stay.stay_type || (home ? 'Home Stay' : 'Hotel Room')}
                  </span>
                  <span className="rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                    {stay.tier}
                  </span>
                </div>

                {stay.rating && (
                  <span className="absolute right-3.5 top-3.5 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold text-slate-900 backdrop-blur-md">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {stay.rating.toFixed(1)}
                  </span>
                )}

                <div className="absolute bottom-3 left-4 right-4 text-white">
                  <div className="flex items-center gap-1 text-xs text-teal-200">
                    <MapPin className="h-3.5 w-3.5" /> {stay.neighborhood}
                  </div>
                  <h3 className="truncate font-display text-lg font-bold">{name}</h3>
                </div>
              </div>

              <div className="flex flex-1 flex-col p-5">
                {stay.description && (
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {stay.description}
                  </p>
                )}

                {stay.amenities && stay.amenities.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {stay.amenities.slice(0, 4).map((am) => (
                      <span
                        key={am}
                        className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        <Sparkles className="h-2.5 w-2.5 text-teal-500" />
                        {am}
                      </span>
                    ))}
                  </div>
                )}

                {stay.example_stays && stay.example_stays.length > 1 && (
                  <div className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Also consider: {stay.example_stays.slice(1).join(', ')}
                  </div>
                )}

                <div className="mt-auto pt-4">
                  <div className="flex items-baseline justify-between rounded-2xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-800/60">
                    <div>
                      <span className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                        {formatCurrency(stay.estimated_nightly_rate, currency)}
                      </span>
                      <span className="text-xs text-slate-500"> / night</span>
                    </div>
                    <div className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                      {formatCurrency(totalStay, currency)} total ({Math.max(1, nights)}n)
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    {onPinStayOnMap && stay.latitude && stay.longitude ? (
                      <button
                        type="button"
                        onClick={() => onPinStayOnMap(name)}
                        className="flex-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Show on Map
                      </button>
                    ) : null}
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-600 py-2 text-xs font-semibold text-white transition hover:bg-teal-700"
                    >
                      Open in Maps <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
