import type {
  AccommodationSuggestion,
  BudgetBreakdown,
  DayPlan,
  GeneratedItinerary,
} from '../types/trip';

export const CURRENCIES = [
  { code: 'USD', symbol: '$', label: 'USD — US Dollar' },
  { code: 'EUR', symbol: '€', label: 'EUR — Euro' },
  { code: 'GBP', symbol: '£', label: 'GBP — British Pound' },
  { code: 'INR', symbol: '₹', label: 'INR — Indian Rupee' },
  { code: 'JPY', symbol: '¥', label: 'JPY — Japanese Yen' },
  { code: 'AUD', symbol: 'A$', label: 'AUD — Australian Dollar' },
  { code: 'CAD', symbol: 'C$', label: 'CAD — Canadian Dollar' },
  { code: 'SGD', symbol: 'S$', label: 'SGD — Singapore Dollar' },
  { code: 'AED', symbol: 'AED', label: 'AED — UAE Dirham' },
  { code: 'THB', symbol: '฿', label: 'THB — Thai Baht' },
];

export function formatCurrency(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currency.toUpperCase(),
      maximumFractionDigits: currency.toUpperCase() === 'JPY' ? 0 : 0,
    }).format(amount || 0);
  } catch {
    return `${currency} ${Math.round(amount || 0).toLocaleString()}`;
  }
}

export function formatDateRange(start: string, end: string): string {
  if (!start || !end) return '';
  try {
    const s = new Date(`${start}T00:00:00`);
    const e = new Date(`${end}T00:00:00`);
    const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
    const yearOpts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
    return `${s.toLocaleDateString(undefined, opts)} – ${e.toLocaleDateString(undefined, yearOpts)}`;
  } catch {
    return `${start} – ${end}`;
  }
}

export function recalculateItineraryCosts(
  itinerary: GeneratedItinerary,
  travellers: number,
  userBudget: number
): GeneratedItinerary {
  const days: DayPlan[] = itinerary.days.map((day) => {
    const daySum = Number(
      day.activities.reduce((acc, item) => acc + (Number(item.estimated_cost) || 0), 0).toFixed(2)
    );
    return { ...day, daily_estimated_cost: daySum };
  });

  // Recompute food, activities, shopping from activities while keeping accommodation/intercity transport baseline
  let foodSum = 0;
  let activitiesSum = 0;
  let shoppingSum = 0;
  let localTransportSum = 0;

  for (const day of days) {
    for (const item of day.activities) {
      const cost = Number(item.estimated_cost) || 0;
      if (item.category === 'food') foodSum += cost;
      else if (item.category === 'shopping') shoppingSum += cost;
      else if (item.category === 'transport') localTransportSum += cost;
      else if (item.category !== 'accommodation') activitiesSum += cost;
    }
  }

  const prev = itinerary.budget_breakdown;
  const accommodation = Number(prev.accommodation) || 0;
  const transport = Math.max(Number(prev.transport) || 0, localTransportSum);
  const miscellaneous = Number(prev.miscellaneous) || 0;
  const total_estimated = Number(
    (accommodation + foodSum + transport + activitiesSum + shoppingSum + miscellaneous).toFixed(2)
  );
  const budget_difference = Number((userBudget - total_estimated).toFixed(2));
  const within_budget = total_estimated <= userBudget;

  const budget_breakdown: BudgetBreakdown = {
    ...prev,
    user_budget: userBudget,
    accommodation,
    food: Number(foodSum.toFixed(2)),
    transport: Number(transport.toFixed(2)),
    activities: Number(activitiesSum.toFixed(2)),
    shopping: Number(shoppingSum.toFixed(2)),
    miscellaneous,
    total_estimated,
    per_person_estimated: Number((total_estimated / Math.max(1, travellers)).toFixed(2)),
    within_budget,
    budget_difference,
    budget_status_message: within_budget
      ? `Estimated cost is ${formatCurrency(total_estimated, prev.currency)}, leaving ${formatCurrency(budget_difference, prev.currency)} under your budget.`
      : `Over budget by ${formatCurrency(Math.abs(budget_difference), prev.currency)}. Check the affordable alternatives to adjust.`,
  };

  return {
    ...itinerary,
    days,
    budget_breakdown,
  };
}

export function applySelectedStayToItinerary(
  itinerary: GeneratedItinerary,
  stay: AccommodationSuggestion,
  nights: number,
  travellers: number
): GeneratedItinerary {
  const stayCost =
    stay.total_stay_cost && stay.total_stay_cost > 0
      ? Number(stay.total_stay_cost)
      : Number((stay.estimated_nightly_rate * Math.max(1, nights)).toFixed(2));

  const prev = itinerary.budget_breakdown;
  const total_estimated = Number(
    (
      stayCost +
      (Number(prev.food) || 0) +
      (Number(prev.transport) || 0) +
      (Number(prev.activities) || 0) +
      (Number(prev.shopping) || 0) +
      (Number(prev.miscellaneous) || 0)
    ).toFixed(2)
  );
  const budget_difference = Number(((Number(prev.user_budget) || 0) - total_estimated).toFixed(2));
  const within_budget = total_estimated <= (Number(prev.user_budget) || 0);

  return {
    ...itinerary,
    budget_breakdown: {
      ...prev,
      accommodation: Number(stayCost.toFixed(2)),
      total_estimated,
      per_person_estimated: Number((total_estimated / Math.max(1, travellers)).toFixed(2)),
      within_budget,
      budget_difference,
      budget_status_message: within_budget
        ? `With ${stay.stay_name || stay.neighborhood}, estimated total is ${formatCurrency(
            total_estimated,
            prev.currency
          )} (${formatCurrency(budget_difference, prev.currency)} under budget).`
        : `With ${stay.stay_name || stay.neighborhood}, estimated total is over budget by ${formatCurrency(
            Math.abs(budget_difference),
            prev.currency
          )}.`,
    },
  };
}

export function exportItineraryMarkdown(itinerary: GeneratedItinerary): string {
  const lines: string[] = [
    `# ${itinerary.trip_title}`,
    `**Destination:** ${itinerary.destination}`,
    `**Overview:** ${itinerary.destination_overview}`,
    `**Estimated Total:** ${formatCurrency(itinerary.budget_breakdown.total_estimated, itinerary.currency)} (Budget: ${formatCurrency(itinerary.budget_breakdown.user_budget, itinerary.currency)})`,
    '',
  ];

  for (const day of itinerary.days) {
    lines.push(`## Day ${day.day_number}: ${day.theme} (${day.date})`);
    lines.push(`${day.summary}`);
    lines.push(`*Daily Estimated Cost: ${formatCurrency(day.daily_estimated_cost, itinerary.currency)}*`);
    lines.push('');
    for (const act of day.activities) {
      lines.push(
        `- **${act.time_slot}** — **${act.name}** (${act.category}${act.meal_type ? ` / ${act.meal_type}` : ''}) — ${formatCurrency(act.estimated_cost, itinerary.currency)}`
      );
      lines.push(`  - ${act.description}`);
      if (act.address) lines.push(`  - Location: ${act.address}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
