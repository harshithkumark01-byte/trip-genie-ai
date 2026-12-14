import type { TravelPersonality } from '../types/trip';

export interface TravelPersonalityMeta {
  id: TravelPersonality;
  tagline: string;
  badge: string;
  defaultPrefs: string[];
  defaultTransport: 'Flight' | 'Train' | 'Bus' | 'Car';
}

export const TRAVEL_PERSONALITIES: TravelPersonalityMeta[] = [
  {
    id: 'Budget Explorer',
    tagline: 'Max experiences per rupee/dollar, street food & smart hostels',
    badge: '💸 Smart Value',
    defaultPrefs: ['Food', 'Historical Places', 'Nature'],
    defaultTransport: 'Train',
  },
  {
    id: 'Luxury Traveller',
    tagline: 'Boutique villas, fine dining, private transfers & serene spas',
    badge: '✨ Curated Luxury',
    defaultPrefs: ['Relaxation', 'Food', 'Art & Culture'],
    defaultTransport: 'Flight',
  },
  {
    id: 'Adventure Seeker',
    tagline: 'Treks, water sports, sunrise viewpoints & offbeat trails',
    badge: '🧗 Thrill & Trails',
    defaultPrefs: ['Adventure', 'Nature'],
    defaultTransport: 'Car',
  },
  {
    id: 'Nature Lover',
    tagline: 'Misty hills, waterfalls, national parks & quiet eco-stays',
    badge: '🌿 Eco & Scenic',
    defaultPrefs: ['Nature', 'Relaxation', 'Beaches'],
    defaultTransport: 'Car',
  },
  {
    id: 'Food Explorer',
    tagline: 'Iconic markets, regional kitchens, cafes & culinary walks',
    badge: '🍜 Culinary Trail',
    defaultPrefs: ['Food', 'Art & Culture', 'Shopping'],
    defaultTransport: 'Train',
  },
  {
    id: 'Solo Traveller',
    tagline: 'Safe walkable hubs, social cafes, hidden gems & flexible pace',
    badge: '🎒 Solo Freedom',
    defaultPrefs: ['Art & Culture', 'Food', 'Nature'],
    defaultTransport: 'Train',
  },
  {
    id: 'Family Traveller',
    tagline: 'Comfortable pacing, kid-friendly stops & spacious home stays',
    badge: '👨‍👩‍👧‍👦 Family Comfort',
    defaultPrefs: ['Family-Friendly', 'Nature', 'Historical Places'],
    defaultTransport: 'Car',
  },
  {
    id: 'Road Trip Enthusiast',
    tagline: 'Scenic highways, pit stops, fuel & EV planning, multi-stop loops',
    badge: '🚗 Open Road',
    defaultPrefs: ['Nature', 'Adventure', 'Food'],
    defaultTransport: 'Car',
  },
];

const RECENT_KEY = 'tripgenie_recently_viewed';
const PERSONALITY_KEY = 'tripgenie_personality';

export interface RecentlyViewedDest {
  name: string;
  tag: string;
  viewedAt: string;
  image?: string;
}

export function getRecentlyViewed(): RecentlyViewedDest[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? (JSON.parse(raw) as RecentlyViewedDest[]) : [];
  } catch {
    return [];
  }
}

export function trackRecentlyViewed(item: Omit<RecentlyViewedDest, 'viewedAt'>) {
  if (!item.name.trim()) return;
  const list = getRecentlyViewed().filter(
    (x) => x.name.toLowerCase() !== item.name.toLowerCase()
  );
  const next = [{ ...item, viewedAt: new Date().toISOString() }, ...list].slice(0, 8);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function getStoredPersonality(): TravelPersonality {
  try {
    const val = localStorage.getItem(PERSONALITY_KEY) as TravelPersonality | null;
    if (val && TRAVEL_PERSONALITIES.some((p) => p.id === val)) {
      return val;
    }
  } catch {
    // ignore
  }
  return 'Budget Explorer';
}

export function setStoredPersonality(p: TravelPersonality) {
  try {
    localStorage.setItem(PERSONALITY_KEY, p);
  } catch {
    // ignore
  }
}

export interface GroupExpenseItem {
  id: string;
  title: string;
  paidBy: string;
  amount: number;
  splitAmong: string[];
  createdAt: string;
}

export interface SettlementTransfer {
  from: string;
  to: string;
  amount: number;
}

/** Compute minimum-cash-flow settlement transfers ("who owes whom"). */
export function computeExpenseSettlements(
  members: string[],
  expenses: GroupExpenseItem[]
): { balances: Record<string, number>; transfers: SettlementTransfer[] } {
  const balances: Record<string, number> = {};
  members.forEach((m) => {
    balances[m] = 0;
  });

  for (const exp of expenses) {
    const participants = exp.splitAmong.length > 0 ? exp.splitAmong : members;
    if (participants.length === 0 || exp.amount <= 0) continue;
    const share = exp.amount / participants.length;
    balances[exp.paidBy] = (balances[exp.paidBy] || 0) + exp.amount;
    for (const p of participants) {
      balances[p] = (balances[p] || 0) - share;
    }
  }

  const debtors: Array<{ name: string; amt: number }> = [];
  const creditors: Array<{ name: string; amt: number }> = [];

  for (const [name, bal] of Object.entries(balances)) {
    const rounded = Math.round(bal * 100) / 100;
    balances[name] = rounded;
    if (rounded < -0.5) debtors.push({ name, amt: -rounded });
    else if (rounded > 0.5) creditors.push({ name, amt: rounded });
  }

  debtors.sort((a, b) => b.amt - a.amt);
  creditors.sort((a, b) => b.amt - a.amt);

  const transfers: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amt, creditors[j].amt);
    if (pay > 0.5) {
      transfers.push({
        from: debtors[i].name,
        to: creditors[j].name,
        amount: Math.round(pay * 100) / 100,
      });
    }
    debtors[i].amt -= pay;
    creditors[j].amt -= pay;
    if (debtors[i].amt <= 0.5) i++;
    if (creditors[j].amt <= 0.5) j++;
  }

  return { balances, transfers };
}

export interface WalletDocItem {
  id: string;
  type: 'Flight' | 'Hotel' | 'Train/Bus' | 'ID/Visa' | 'Ticket';
  title: string;
  referenceCode: string;
  datetime: string;
  notes: string;
}

export interface CommunityPost {
  id: string;
  author: string;
  personality: TravelPersonality;
  destination: string;
  title: string;
  summary: string;
  rating: number;
  budgetTag: string;
  likes: number;
  isUserCreated?: boolean;
}

export interface TravelBuddy {
  id: string;
  name: string;
  homeCity: string;
  destination: string;
  dates: string;
  personality: TravelPersonality;
  interests: string[];
  bio: string;
}

export const INITIAL_COMMUNITY_POSTS: CommunityPost[] = [
  {
    id: 'cp-1',
    author: 'Aarav M.',
    personality: 'Road Trip Enthusiast',
    destination: 'Coorg & Chikmagalur, India',
    title: '3-Day Coffee Estate Loop Under ₹5,200/person',
    summary: 'Left Bengaluru at 5:30 AM, hit Bidadi thatte idli, drove misty estate roads in Coorg, and saved 30% by booking a planter homestay.',
    rating: 4.9,
    budgetTag: '₹5,200 • Car',
    likes: 48,
  },
  {
    id: 'cp-2',
    author: 'Maya K.',
    personality: 'Food Explorer',
    destination: 'Kyoto, Japan',
    title: 'Nishiki Dawn Market + Uji Matcha Trail',
    summary: 'Visiting Fushimi Inari at 6:30 AM avoided 90% of crowds. Spent afternoons in Uji tea houses and local izakayas.',
    rating: 5.0,
    budgetTag: '$1,250 • Train',
    likes: 73,
  },
  {
    id: 'cp-3',
    author: 'Rohan S.',
    personality: 'Budget Explorer',
    destination: 'Hampi, Karnataka',
    title: 'Sunset Boulders & Coracle Crossing Weekend',
    summary: 'Took the overnight train from Bengaluru, rented a scooter for ₹400/day, and explored Sanapur hidden waterfalls.',
    rating: 4.8,
    budgetTag: '₹4,100 • Train',
    likes: 39,
  },
];

export const TRAVEL_BUDDIES: TravelBuddy[] = [
  {
    id: 'tb-1',
    name: 'Ananya R.',
    homeCity: 'Bengaluru, India',
    destination: 'Coorg → Wayanad Road Loop',
    dates: 'Next Weekend • 3 Days',
    personality: 'Nature Lover',
    interests: ['Waterfalls', 'Filter Coffee', 'Sunrise Treks'],
    bio: 'Looking for 2 co-travellers to split SUV fuel & villa stay for a relaxed misty hill trip.',
  },
  {
    id: 'tb-2',
    name: 'Devansh P.',
    homeCity: 'Mumbai, India',
    destination: 'Da Nang & Hoi An, Vietnam',
    dates: 'Next Month • 5 Days',
    personality: 'Food Explorer',
    interests: ['Street Food', 'Hidden Cafes', 'Photography'],
    bio: 'Slow-travel foodie planning a budget-friendly lantern town + coastal scooter itinerary.',
  },
  {
    id: 'tb-3',
    name: 'Elena V.',
    homeCity: 'London, UK',
    destination: 'Kyoto & Nara, Japan',
    dates: 'Spring • 6 Days',
    personality: 'Solo Traveller',
    interests: ['Temples', 'Art & Culture', 'Rail Passes'],
    bio: 'Early riser who loves quiet morning shrines and sharing dinner at small ramen bars.',
  },
];
