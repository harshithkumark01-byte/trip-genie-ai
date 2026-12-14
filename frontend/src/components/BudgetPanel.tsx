import {
  AlertTriangle,
  BedDouble,
  Bus,
  CheckCircle2,
  Lightbulb,
  ShoppingBag,
  Sparkles,
  Ticket,
  Utensils,
  Wallet,
} from 'lucide-react';
import type { BudgetBreakdown } from '../types/trip';
import { formatCurrency } from '../lib/formatters';

interface BudgetPanelProps {
  budget: BudgetBreakdown;
  travellers: number;
  onAskAIOptimize?: () => void;
  optimizing?: boolean;
}

export function BudgetPanel({
  budget,
  travellers,
  onAskAIOptimize,
  optimizing = false,
}: BudgetPanelProps) {
  const categories = [
    { key: 'accommodation', label: 'Accommodation', amount: budget.accommodation, icon: BedDouble, color: 'bg-indigo-500' },
    { key: 'food', label: 'Food & Dining', amount: budget.food, icon: Utensils, color: 'bg-amber-500' },
    { key: 'transport', label: 'Transport', amount: budget.transport, icon: Bus, color: 'bg-sky-500' },
    { key: 'activities', label: 'Activities & Entry', amount: budget.activities, icon: Ticket, color: 'bg-teal-500' },
    { key: 'shopping', label: 'Shopping', amount: budget.shopping, icon: ShoppingBag, color: 'bg-pink-500' },
    { key: 'miscellaneous', label: 'Misc & Buffer', amount: budget.miscellaneous, icon: Wallet, color: 'bg-slate-500' },
  ];

  const total = Math.max(budget.total_estimated, 1);
  const ratio = Math.min(100, Math.round((budget.total_estimated / Math.max(budget.user_budget, 1)) * 100));

  return (
    <div className="space-y-6">
      {/* Budget Comparison Banner */}
      <div
        className={`rounded-3xl border p-6 shadow-sm transition ${
          budget.within_budget
            ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30'
            : 'border-amber-200 bg-amber-50/80 dark:border-amber-900/60 dark:bg-amber-950/30'
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            {budget.within_budget ? (
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600 dark:text-amber-400" />
            )}
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {budget.within_budget ? 'On Track Within Budget' : 'Estimated Cost Exceeds Budget'}
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {budget.budget_status_message}
              </p>
            </div>
          </div>

          {!budget.within_budget && onAskAIOptimize && (
            <button
              type="button"
              onClick={onAskAIOptimize}
              disabled={optimizing}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {optimizing ? 'Optimizing...' : 'Optimize with AI'}
            </button>
          )}
        </div>

        {/* Summary KPIs + Progress Bar */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-white/90 p-4 dark:bg-slate-900/80">
            <div className="text-xs font-medium text-slate-500">Your Target Budget</div>
            <div className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
              {formatCurrency(budget.user_budget, budget.currency)}
            </div>
          </div>
          <div className="rounded-2xl bg-white/90 p-4 dark:bg-slate-900/80">
            <div className="text-xs font-medium text-slate-500">Estimated Trip Cost</div>
            <div className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
              {formatCurrency(budget.total_estimated, budget.currency)}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              ~{formatCurrency(budget.per_person_estimated, budget.currency)} / person ({travellers}{' '}
              {travellers === 1 ? 'traveller' : 'travellers'})
            </div>
          </div>
          <div className="rounded-2xl bg-white/90 p-4 dark:bg-slate-900/80">
            <div className="text-xs font-medium text-slate-500">
              {budget.within_budget ? 'Remaining Buffer' : 'Over Budget By'}
            </div>
            <div
              className={`mt-1 font-display text-2xl font-bold ${
                budget.within_budget
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatCurrency(Math.abs(budget.budget_difference), budget.currency)}
            </div>
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
            <span>Budget Utilization</span>
            <span>{Math.round((budget.total_estimated / Math.max(budget.user_budget, 1)) * 100)}%</span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-white/70 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                budget.within_budget ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
              style={{ width: `${ratio}%` }}
            />
          </div>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          Category Breakdown
        </h3>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const pct = Math.round((cat.amount / total) * 100);
            return (
              <div
                key={cat.key}
                className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className={`flex h-8 w-8 items-center justify-center rounded-xl text-white ${cat.color}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {cat.label}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-slate-500">{pct}%</span>
                </div>
                <div className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-white">
                  {formatCurrency(cat.amount, budget.currency)}
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div className={`h-full rounded-full ${cat.color}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Affordable Alternatives */}
      {budget.affordable_alternatives && budget.affordable_alternatives.length > 0 && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <Lightbulb className="h-5 w-5 text-amber-500" />
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Smart Savings & Affordable Alternatives
            </h3>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {budget.affordable_alternatives.map((alt, i) => (
              <div
                key={i}
                className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-teal-500/10 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-300">
                    {alt.category}
                  </span>
                  <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    Save ~{formatCurrency(alt.estimated_savings, budget.currency)}
                  </span>
                </div>
                <div className="mt-3 text-xs text-slate-500 line-through">{alt.original_plan}</div>
                <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  {alt.budget_friendly_swap}
                </div>
                {alt.impact_note && (
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                    {alt.impact_note}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
