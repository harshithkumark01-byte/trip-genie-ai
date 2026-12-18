import { supabase } from './supabase';
import type {
  AIProviderChoice,
  AgentChatMessage,
  AgentChatResponse,
  BackendHealth,
  CompareDestinationsResponse,
  DestinationPredictResponse,
  GeneratedItinerary,
  NearbySearchResponse,
  PhotoToTripResponse,
  RoadTripCalcRequest,
  RoadTripCalcResponse,
  SavedTrip,
  SurpriseMeRequest,
  SurpriseMeResponse,
  TranslateResponse,
  TravelStoryResponse,
  TripGenerateRequest,
  TripGenerateResponse,
  TripHealthReport,
  TripStatus,
  UserProfile,
  WeatherRiskResponse,
  WhatIfResponse,
} from '../types/trip';

export const API_BASE = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:8000'
).replace(/\/$/, '');

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const authHeaders = await getAuthHeaders();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        ...authHeaders,
        ...(init.headers || {}),
      },
    });
  } catch {
    throw new Error(
      `Unable to reach the Trip Genie AI backend at ${API_BASE}. Make sure FastAPI is running.`
    );
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get('content-type') || '';
  const body = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const detail =
      typeof body === 'object' && body !== null && 'detail' in body
        ? String((body as { detail: unknown }).detail)
        : typeof body === 'string' && body
        ? body
        : `Request failed (${res.status})`;
    throw new Error(detail);
  }

  return body as T;
}

export const api = {
  getHealth: () => request<BackendHealth>('/api/health'),

  generateTrip: (payload: TripGenerateRequest, signal?: AbortSignal) =>
    request<TripGenerateResponse>('/api/trips/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
      signal,
    }),

  surpriseMe: (payload: SurpriseMeRequest, signal?: AbortSignal) =>
    request<SurpriseMeResponse>('/api/trips/surprise', {
      method: 'POST',
      body: JSON.stringify(payload),
      signal,
    }),

  compareDestinations: (payload: {
    destinations: string[];
    starting_location: string;
    duration_days: number;
    budget: number;
    currency: string;
    travellers: number;
    preferences?: string[];
    travel_personality?: string | null;
    ai_provider?: AIProviderChoice;
  }) =>
    request<CompareDestinationsResponse>('/api/trips/compare', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  simulateWhatIf: (payload: {
    current_itinerary: GeneratedItinerary;
    budget_delta: number;
    days_delta: number;
    travellers_delta: number;
    new_transport?: string | null;
    custom_question?: string;
    current_travellers: number;
    ai_provider?: AIProviderChoice;
  }) =>
    request<WhatIfResponse>('/api/trips/what-if', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  agentChat: (payload: {
    messages: AgentChatMessage[];
    starting_location?: string;
    currency?: string;
    travel_personality?: string | null;
    current_itinerary?: GeneratedItinerary | null;
    ai_provider?: AIProviderChoice;
  }) =>
    request<AgentChatResponse>('/api/trips/agent-chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  predictDestinations: (payload: {
    starting_location: string;
    travel_month: string;
    preferred_weather: string;
    budget: number;
    currency: string;
    duration_days: number;
    travel_personality?: string | null;
    preferences?: string[];
    ai_provider?: AIProviderChoice;
  }) =>
    request<DestinationPredictResponse>('/api/trips/predict-destinations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  photoToTrip: (payload: {
    image_base64: string;
    mime_type: string;
    starting_location: string;
    budget: number;
    currency: string;
    duration_days: number;
    ai_provider?: AIProviderChoice;
  }) =>
    request<PhotoToTripResponse>('/api/trips/photo-to-trip', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  translatePhrase: (payload: {
    text: string;
    target_language: string;
    destination?: string;
    ai_provider?: AIProviderChoice;
  }) =>
    request<TranslateResponse>('/api/trips/translate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  generateStory: (payload: {
    trip_title: string;
    destination: string;
    duration_days: number;
    highlights: string[];
    photo_captions: string[];
    tone: string;
    notes?: string;
    ai_provider?: AIProviderChoice;
  }) =>
    request<TravelStoryResponse>('/api/trips/story', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  searchNearby: (lat: number, lng: number, category: string, radiusM = 3500) =>
    request<NearbySearchResponse>(
      `/api/intelligence/nearby?lat=${lat}&lng=${lng}&category=${encodeURIComponent(
        category
      )}&radius_m=${radiusM}`
    ),

  checkWeatherRisk: (destination: string, lat?: number, lng?: number) => {
    const coordsQs =
      lat !== undefined && lng !== undefined ? `&lat=${lat}&lng=${lng}` : '';
    return request<WeatherRiskResponse>(
      `/api/intelligence/weather-risk?destination=${encodeURIComponent(destination)}${coordsQs}`
    );
  },

  calculateRoadTrip: (payload: RoadTripCalcRequest) =>
    request<RoadTripCalcResponse>('/api/intelligence/road-trip-calc', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  runHealthCheck: (itinerary: GeneratedItinerary) =>
    request<TripHealthReport>('/api/intelligence/health-check', {
      method: 'POST',
      body: JSON.stringify(itinerary),
    }),

  getDiscoverFeeds: (homeCity = '', personality = '') =>
    request<{
      current_month: string;
      home_city: string;
      personality: string;
      popular: Array<{ name: string; tag: string; avg_budget: string; weather: string; image: string }>;
      trending: Array<{ name: string; tag: string; avg_budget: string; trend: string; image: string }>;
      weekend_getaways: Array<{ name: string; drive: string; budget: string; highlight: string }>;
      weather_picks: Array<{ name: string; season_note: string; badge: string }>;
      budget_friendly: Array<{ name: string; cost: string; style: string }>;
      inspiration: Array<{ title: string; route: string; duration: string; tag: string }>;
    }>(
      `/api/intelligence/discover?home_city=${encodeURIComponent(
        homeCity
      )}&personality=${encodeURIComponent(personality)}`
    ),

  listTrips: (status?: TripStatus) => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return request<{ trips: SavedTrip[] }>(`/api/trips${qs}`);
  },

  getTrip: (tripId: string) => request<{ trip: SavedTrip }>(`/api/trips/${tripId}`),

  saveTrip: (payload: {
    title: string;
    destination: string;
    destination_country: string;
    starting_location: string;
    start_date: string;
    end_date: string;
    duration_days: number;
    travellers: number;
    budget_total: number;
    currency: string;
    preferences: string[];
    preferred_transport: string;
    status?: TripStatus;
    is_favorite?: boolean;
    cover_image_url: string;
    summary: string;
    ai_provider: string;
    ai_model: string;
    total_estimated_cost: number;
    budget_breakdown: unknown;
    itinerary_json: unknown;
    notes?: string;
  }) =>
    request<{ trip: SavedTrip }>('/api/trips', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTrip: (tripId: string, updates: Partial<SavedTrip>) =>
    request<{ trip: SavedTrip }>(`/api/trips/${tripId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),

  duplicateTrip: (tripId: string) =>
    request<{ trip: SavedTrip }>(`/api/trips/${tripId}/duplicate`, {
      method: 'POST',
    }),

  refineTrip: (
    tripId: string,
    payload: { instruction: string; day_number?: number; ai_provider?: AIProviderChoice }
  ) =>
    request<{ trip: SavedTrip }>(`/api/trips/${tripId}/refine`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteTrip: (tripId: string) =>
    request<void>(`/api/trips/${tripId}`, {
      method: 'DELETE',
    }),

  getProfile: () => request<{ profile: UserProfile }>('/api/profile'),

  updateProfile: (updates: Partial<UserProfile>) =>
    request<{ profile: UserProfile }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),
};
