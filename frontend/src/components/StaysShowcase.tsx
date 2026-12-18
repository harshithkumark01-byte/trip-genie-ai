import { useState } from 'react';
import {
  BedDouble,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  Home,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Star,
} from 'lucide-react';
import type { AccommodationSuggestion } from '../types/trip';
import { formatCurrency } from '../lib/formatters';
import { getSafeStayPhoto, getStayFallbackPhoto, isHomeStayType } from '../lib/mediaFallback';

interface StaysShowcaseProps {
  stays: AccommodationSuggestion[];
  destination: string;
  currency: string;
  nights: number;
  selectedStayName?: string | null;
  onSelectStay?: (stay: AccommodationSuggestion) => void;
  onPinStayOnMap?: (stayName: string) => void;
}

export function StaysShowcase({
  stays,
  destination,
  currency,
  nights,
  selectedStayName,
  onSelectStay,
  onPinStayOnMap,
}: StaysShowcaseProps) {
  const [filter, setFilter] = useState<'all' | 'homes' | 'rooms'>('all');
  const [tierFilter, setTierFilter] = useState<'all' | 'Budget' | 'Mid-Range' | 'Luxury'>('all');

  const filtered = stays.filter((s) => {
    const home = isHomeStayType(s.stay_type);
    if (filter === 'homes' && !home) return false;
    if (filter === 'rooms' && home) return false;
    if (tierFilter !== 'all') {
      const t = (s.tier || '').toLowerCase();
      if (tierFilter === 'Budget' && !t.includes('budget')) return false;
      if (tierFilter === 'Mid-Range' && !t.includes('mid')) return false;
      if (tierFilter === 'Luxury' && !t.includes('lux')) return false;
    }
    return true;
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
            Homes, Apartments, Hotels & Rooms in {destination}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Estimated nightly & {Math.max(1, nights)}-night total prices in {currency}. Select any stay to update your trip budget.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: `All Stays (${stays.length})` },
            {
              id: 'homes',
              label: `Homes & Villas (${stays.filter((s) => isHomeStayType(s.stay_type)).length})`,
            },
            {
              id: 'rooms',
              label: `Hotels & Rooms (${stays.filter((s) => !isHomeStayType(s.stay_type)).length})`,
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

      {/* Tier Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-500">Tier:</span>
        {(['all', 'Budget', 'Mid-Range', 'Luxury'] as const).map((tier) => (
          <button
            key={tier}
            type="button"
            onClick={() => setTierFilter(tier)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              tierFilter === tier
                ? 'bg-teal-600 text-white'
                : 'border border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {tier === 'all' ? 'All Tiers' : tier}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((stay, idx) => {
          const home = isHomeStayType(stay.stay_type);
          const name = stay.stay_name || stay.example_stays?.[0] || `${stay.tier} Stay`;
          const isChosen = selectedStayName === name;
          const totalStay =
            stay.total_stay_cost && stay.total_stay_cost > 0
              ? stay.total_stay_cost
              : stay.estimated_nightly_rate * Math.max(1, nights);
          const imgSrc = getSafeStayPhoto(stay, idx);
          const mapsUrl =
            stay.latitude && stay.longitude
              ? `https://www.google.com/maps/search/?api=1&query=${stay.latitude},${stay.longitude}`
              : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${name} ${stay.neighborhood} ${destination}`
                )}`;

          return (
            <div
              key={`${name}-${idx}`}
              className={`group flex flex-col overflow-hidden rounded-3xl border bg-white shadow-xs transition hover:-translate-y-1 hover:shadow-lg dark:bg-slate-900 ${
                isChosen
                  ? 'border-teal-500 ring-2 ring-teal-500/25'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="relative h-48 overflow-hidden bg-slate-200 dark:bg-slate-800">
                <img
                  src={imgSrc}
                  alt={name}
                  loading="lazy"
                  onError={(e) => {
                    const img = e.currentTarget as HTMLImageElement;
                    if (img.dataset.fallbackApplied) return;
                    img.dataset.fallbackApplied = '1';
                    img.src = getStayFallbackPhoto(stay, idx);
                  }}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />

                <div className="absolute left-3.5 top-3.5 flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-slate-900 backdrop-blur-md">
                    {home ? (
                      <Home className="h-3 w-3 text-teal-600" />
                    ) : (
                      <Building2 className="h-3 w-3 text-indigo-600" />
                    )}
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
                  <p className="line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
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

                {/* Contact & Booking Details */}
                <div className="mt-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    Contact & Booking Details
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {stay.contact_phone && (
                      <a
                        href={`tel:${stay.contact_phone.replace(/[^+\d]/g, '')}`}
                        className="flex items-center gap-1.5 font-semibold text-teal-700 hover:underline dark:text-teal-300"
                      >
                        <Phone className="h-3.5 w-3.5 shrink-0" />
                        <span>{stay.contact_phone}</span>
                      </a>
                    )}
                    {stay.contact_email && (
                      <a
                        href={`mailto:${stay.contact_email}`}
                        className="flex items-center gap-1.5 truncate font-medium text-slate-700 hover:underline dark:text-slate-300"
                      >
                        <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{stay.contact_email}</span>
                      </a>
                    )}
                    {stay.website_url && (
                      <a
                        href={
                          stay.website_url.startsWith('http')
                            ? stay.website_url
                            : `https://${stay.website_url}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 truncate font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        <Globe className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">Official Website ↗</span>
                      </a>
                    )}
                    {!stay.contact_phone && !stay.contact_email && !stay.website_url && (
                      <a
                        href={`https://www.google.com/search?q=${encodeURIComponent(
                          `${name} ${stay.neighborhood} ${destination} contact phone booking`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-teal-700 hover:underline dark:text-teal-300"
                      >
                        <Phone className="h-3.5 w-3.5 shrink-0" />
                        Find Live Phone & Direct Booking ↗
                      </a>
                    )}
                  </div>
                  {stay.booking_note && (
                    <p className="mt-1.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {stay.booking_note}
                    </p>
                  )}
                </div>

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

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {onSelectStay && (
                      <button
                        type="button"
                        onClick={() => onSelectStay(stay)}
                        className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                          isChosen
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {isChosen ? 'Selected Stay' : 'Select Stay'}
                      </button>
                    )}
                    {onPinStayOnMap && stay.latitude && stay.longitude ? (
                      <button
                        type="button"
                        onClick={() => onPinStayOnMap(name)}
                        className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Map
                      </button>
                    ) : null}
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-700"
                    >
                      Directions <ExternalLink className="h-3 w-3" />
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
