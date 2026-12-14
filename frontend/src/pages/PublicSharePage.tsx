import { Link, useSearchParams } from 'react-router-dom';
import { Calendar, Compass, Sparkles, Wallet } from 'lucide-react';
import { formatCurrency } from '../lib/formatters';

interface SharedCompactTrip {
  title: string;
  destination: string;
  overview: string;
  currency: string;
  total: number;
  days: Array<{ day: number; theme: string; stops: string[] }>;
}

export function PublicSharePage() {
  const [searchParams] = useSearchParams();
  const raw = searchParams.get('d');

  let shared: SharedCompactTrip | null = null;
  if (raw) {
    try {
      const json = decodeURIComponent(escape(atob(raw)));
      shared = JSON.parse(json) as SharedCompactTrip;
    } catch {
      shared = null;
    }
  }

  if (!shared) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <Compass className="mx-auto h-12 w-12 text-teal-600" />
        <h1 className="mt-4 font-display text-2xl font-bold">Shared trip link unavailable</h1>
        <Link
          to="/create"
          className="mt-6 inline-block rounded-2xl bg-teal-600 px-6 py-3 text-sm font-bold text-white"
        >
          Create Your Own Trip
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/10 px-3 py-1 text-xs font-bold text-teal-700 dark:text-teal-300">
          <Sparkles className="h-3.5 w-3.5" /> Shared Trip Genie Itinerary
        </div>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-slate-900 dark:text-white">
          {shared.title}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{shared.overview}</p>

        <div className="mt-5 flex flex-wrap gap-3 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 dark:bg-slate-800">
            <Calendar className="h-4 w-4 text-teal-600" /> {shared.days.length} Days in{' '}
            {shared.destination}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 dark:bg-slate-800">
            <Wallet className="h-4 w-4 text-teal-600" /> Est.{' '}
            {formatCurrency(shared.total, shared.currency)}
          </span>
        </div>

        <div className="mt-8 space-y-5">
          {shared.days.map((d) => (
            <div
              key={d.day}
              className="rounded-2xl border border-slate-100 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/40"
            >
              <div className="text-xs font-bold uppercase text-teal-600">Day {d.day}</div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {d.theme}
              </h3>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-600 dark:text-slate-300">
                {d.stops.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-8 flex justify-end">
          <Link
            to={`/create?destination=${encodeURIComponent(shared.destination)}`}
            className="rounded-2xl bg-teal-600 px-6 py-3 text-sm font-bold text-white hover:bg-teal-700"
          >
            Customize This Trip With AI →
          </Link>
        </div>
      </div>
    </div>
  );
}
