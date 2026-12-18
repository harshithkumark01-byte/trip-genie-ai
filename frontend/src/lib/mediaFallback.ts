import type { AccommodationSuggestion, ActivityItem } from '../types/trip';
import { API_BASE } from './api';

export const VERIFIED_HERO_FALLBACKS = [
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1600&q=80',
  'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1600&q=80',
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1600&q=80',
  'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1600&q=80',
];

const HOME_FALLBACKS = [
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1000&q=80',
];

const HOTEL_FALLBACKS = [
  'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1000&q=80',
];

const FOOD_FALLBACKS = [
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=900&q=80',
];

const SCENIC_FALLBACKS = [
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=900&q=80',
];

const ATTRACTION_FALLBACKS = [
  'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=900&q=80',
];

export function resolveMediaUrl(url?: string): string | null {
  if (!url || !url.trim()) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('/api/')) {
    return `${API_BASE}${trimmed}`;
  }
  const lower = trimmed.toLowerCase();
  if (lower.includes('upload.wikimedia.org') || lower.includes('thumb.wikimedia.org')) {
    return `${API_BASE}/api/media/proxy?url=${encodeURIComponent(trimmed)}`;
  }
  return trimmed;
}

export function getHeroCoverFallback(seed = ''): string {
  const idx =
    seed.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) %
    VERIFIED_HERO_FALLBACKS.length;
  return VERIFIED_HERO_FALLBACKS[idx];
}

export function getSafeHeroCover(url?: string, destination = ''): string {
  return resolveMediaUrl(url) || getHeroCoverFallback(destination);
}

export function getActivityFallbackPhoto(activity: ActivityItem, idx = 0): string {
  const lower = `${activity.name} ${activity.description} ${activity.why_special}`.toLowerCase();
  if (activity.category === 'food') {
    return FOOD_FALLBACKS[idx % FOOD_FALLBACKS.length];
  }
  if (activity.category === 'accommodation') {
    return HOTEL_FALLBACKS[idx % HOTEL_FALLBACKS.length];
  }
  if (
    activity.category === 'hidden_gem' ||
    activity.category === 'relaxation' ||
    /view|peak|hill|falls|waterfall|lake|valley|sunrise|sunset|beach|park|garden|coffee|tea/.test(
      lower
    )
  ) {
    return SCENIC_FALLBACKS[idx % SCENIC_FALLBACKS.length];
  }
  return ATTRACTION_FALLBACKS[idx % ATTRACTION_FALLBACKS.length];
}

export function getSafeActivityPhoto(activity: ActivityItem, idx = 0): string {
  return resolveMediaUrl(activity.image_url) || getActivityFallbackPhoto(activity, idx);
}

export function isHomeStayType(stayType = ''): boolean {
  const lower = stayType.toLowerCase();
  return (
    lower.includes('home') ||
    lower.includes('villa') ||
    lower.includes('apartment') ||
    lower.includes('loft') ||
    lower.includes('cottage') ||
    lower.includes('guesthouse')
  );
}

export function getStayFallbackPhoto(stay: AccommodationSuggestion, idx = 0): string {
  const home = isHomeStayType(stay.stay_type);
  const pool = home ? HOME_FALLBACKS : HOTEL_FALLBACKS;
  return pool[idx % pool.length];
}

export function getSafeStayPhoto(stay: AccommodationSuggestion, idx = 0): string {
  return resolveMediaUrl(stay.image_url) || getStayFallbackPhoto(stay, idx);
}
