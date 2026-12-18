export type TransportMode = 'Flight' | 'Train' | 'Bus' | 'Car';
export type TripStatus = 'upcoming' | 'completed' | 'draft';
export type AIProviderChoice = 'auto' | 'gemini' | 'openai';
export type ActivityCategory =
  | 'attraction'
  | 'hidden_gem'
  | 'food'
  | 'transport'
  | 'shopping'
  | 'relaxation'
  | 'accommodation';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'cafe' | 'snack';

export type TravelPersonality =
  | 'Budget Explorer'
  | 'Luxury Traveller'
  | 'Adventure Seeker'
  | 'Nature Lover'
  | 'Food Explorer'
  | 'Solo Traveller'
  | 'Family Traveller'
  | 'Road Trip Enthusiast';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface ActivityItem {
  id: string;
  name: string;
  category: ActivityCategory;
  meal_type?: MealType | null;
  time_slot: string;
  duration_minutes: number;
  description: string;
  why_special: string;
  address: string;
  latitude: number;
  longitude: number;
  estimated_cost: number;
  cost_note: string;
  travel_time_from_prev: string;
  transport_mode_from_prev: string;
  booking_tip: string;
  is_hidden_gem: boolean;
  image_url?: string;
  crowd_level?: string;
  best_visiting_hours?: string;
  popular_times_note?: string;
  less_crowded_alternative?: string;
}

export interface DayPlan {
  day_number: number;
  date: string;
  theme: string;
  summary: string;
  daily_estimated_cost: number;
  activities: ActivityItem[];
}

export interface AffordableAlternative {
  category: string;
  original_plan: string;
  budget_friendly_swap: string;
  estimated_savings: number;
  impact_note: string;
}

export interface BudgetBreakdown {
  currency: string;
  user_budget: number;
  accommodation: number;
  food: number;
  transport: number;
  activities: number;
  shopping: number;
  miscellaneous: number;
  total_estimated: number;
  per_person_estimated: number;
  within_budget: boolean;
  budget_difference: number;
  budget_status_message: string;
  affordable_alternatives: AffordableAlternative[];
}

export interface TransportRecommendation {
  primary_mode: string;
  intercity_summary: string;
  estimated_intercity_cost: number;
  local_transit_tips: string;
  recommended_passes: string[];
}

export interface AccommodationSuggestion {
  stay_name?: string;
  stay_type?: string;
  tier: string;
  neighborhood: string;
  description?: string;
  amenities?: string[];
  example_stays: string[];
  estimated_nightly_rate: number;
  total_stay_cost?: number;
  rating?: number;
  latitude?: number;
  longitude?: number;
  image_url?: string;
  contact_phone?: string;
  contact_email?: string;
  website_url?: string;
  booking_note?: string;
}

export interface LocalDish {
  name: string;
  description: string;
  dietary_tag: string;
  where_to_try: string;
  approx_cost: number;
}

export interface PhraseItem {
  phrase: string;
  translation: string;
  pronunciation: string;
  context: string;
}

export interface PackingItem {
  item: string;
  category: string;
  reason: string;
}

export interface RiskAlertItem {
  category: string;
  severity: string;
  title: string;
  detail: string;
  alternative_suggestion: string;
}

export interface RiskAdvisory {
  overall_risk_level: string;
  safety_score: number;
  temperature_summary: string;
  rainfall_risk: string;
  road_and_travel_advisory: string;
  alerts: RiskAlertItem[];
  safer_alternatives: string[];
}

export interface RoadStopItem {
  name: string;
  stop_type: string;
  distance_from_start_km: number;
  eta_note: string;
  highlight: string;
  latitude: number;
  longitude: number;
}

export interface RoadTripPlan {
  route_summary: string;
  waypoints: string[];
  total_distance_km: number;
  estimated_drive_hours: number;
  vehicle_type: string;
  mileage_km_per_liter: number;
  fuel_price_per_unit: number;
  estimated_fuel_cost: number;
  estimated_toll_cost: number;
  scenic_route_recommendation: string;
  roadside_assistance_note: string;
  stops: RoadStopItem[];
}

export interface TripHealthWarning {
  day_number: number;
  severity: string;
  title: string;
  detail: string;
  suggested_fix: string;
}

export interface TripHealthReport {
  score: number;
  status: string;
  summary: string;
  warnings: TripHealthWarning[];
}

export interface CarbonModeComparison {
  mode: string;
  kg_co2: number;
}

export interface CarbonEstimate {
  total_kg_co2: number;
  per_person_kg_co2: number;
  rating: string;
  mode_comparison: CarbonModeComparison[];
  eco_tips: string[];
}

export interface NegotiationTip {
  target_item: string;
  category: string;
  estimated_savings: number;
  strategy: string;
  cheaper_alternative: string;
}

export interface GeneratedItinerary {
  trip_title: string;
  destination: string;
  destination_country: string;
  destination_overview: string;
  weather_summary: string;
  best_time_tip: string;
  destination_coordinates: Coordinates;
  currency: string;
  days: DayPlan[];
  budget_breakdown: BudgetBreakdown;
  transport_recommendations: TransportRecommendation;
  accommodation_suggestions: AccommodationSuggestion[];
  packing_tips: string[];
  local_etiquette_tips: string[];
  crowd_intelligence_summary?: string;
  local_dishes?: LocalDish[];
  destination_language?: string;
  essential_phrases?: PhraseItem[];
  smart_packing_list?: PackingItem[];
  risk_advisory?: RiskAdvisory | null;
  road_trip_plan?: RoadTripPlan | null;
  trip_health?: TripHealthReport | null;
  carbon_estimate?: CarbonEstimate | null;
  negotiation_tips?: NegotiationTip[];
  multi_city_stops?: string[];
}

export interface TripGenerateRequest {
  destination: string;
  starting_location: string;
  start_date: string;
  end_date: string;
  duration_days: number;
  budget: number;
  currency: string;
  travellers: number;
  preferences: string[];
  preferred_transport: TransportMode;
  notes: string;
  ai_provider: AIProviderChoice;
  multi_destinations?: string[];
  travel_personality?: string | null;
  road_trip_mode?: boolean;
  vehicle_type?: string | null;
  vehicle_mileage?: number | null;
  hidden_gems_focus?: boolean;
}

export interface TripGenerateResponse {
  itinerary: GeneratedItinerary;
  cover_image_url: string;
  ai_provider_used: string;
  ai_model_used: string;
}

export interface SurpriseMeRequest {
  starting_location: string;
  budget: number;
  currency: string;
  duration_days: number;
  travellers: number;
  preferred_transport: TransportMode;
  start_date?: string;
  preferences?: string[];
  travel_personality?: string | null;
  notes?: string;
  ai_provider?: AIProviderChoice;
}

export interface SurpriseMeResponse {
  chosen_destination: string;
  surprise_reason: string;
  distance_note: string;
  itinerary: GeneratedItinerary;
  cover_image_url: string;
  ai_provider_used: string;
  ai_model_used: string;
}

export interface ComparedDestinationItem {
  destination: string;
  country: string;
  distance_km: number;
  estimated_total_cost: number;
  within_budget: boolean;
  best_transport: string;
  travel_time_note: string;
  weather_outlook: string;
  crowd_level: string;
  experience_score: number;
  value_for_money_score: number;
  top_highlights: string[];
  hidden_gem: string;
  pros: string[];
  cons: string[];
  best_for: string;
  image_url: string;
}

export interface CompareDestinationsResponse {
  currency: string;
  winner_destination: string;
  verdict_summary: string;
  comparisons: ComparedDestinationItem[];
  ai_provider_used: string;
  ai_model_used: string;
}

export interface WhatIfResponse {
  summary_of_changes: string;
  key_impacts: string[];
  cost_delta: number;
  updated_itinerary: GeneratedItinerary;
  ai_provider_used: string;
  ai_model_used: string;
}

export interface AgentChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AgentChatResponse {
  reply: string;
  ready_to_generate: boolean;
  suggested_request?: TripGenerateRequest | null;
  updated_itinerary?: GeneratedItinerary | null;
  quick_followups: string[];
  ai_provider_used: string;
  ai_model_used: string;
}

export interface PredictedDestination {
  destination: string;
  country: string;
  match_score: number;
  weather_in_month: string;
  temperature_range: string;
  crowd_outlook: string;
  estimated_budget: number;
  why_now: string;
  top_experiences: string[];
  hidden_gem_spot: string;
  image_url: string;
}

export interface DestinationPredictResponse {
  season_summary: string;
  currency: string;
  predictions: PredictedDestination[];
  ai_provider_used: string;
  ai_model_used: string;
}

export interface PhotoMatchDestination {
  destination: string;
  country: string;
  similarity_reason: string;
  estimated_budget: number;
  best_season: string;
  image_url: string;
}

export interface PhotoToTripResponse {
  detected_place_or_vibe: string;
  architectural_and_scenery_cues: string[];
  recommended_transport: TransportMode;
  suggested_preferences: string[];
  matching_destinations: PhotoMatchDestination[];
  ai_provider_used: string;
  ai_model_used: string;
}

export interface TranslateResponse {
  original_text: string;
  target_language: string;
  translated_text: string;
  pronunciation: string;
  cultural_note: string;
  ai_provider_used: string;
  ai_model_used: string;
}

export interface TravelStoryResponse {
  story_title: string;
  subtitle: string;
  journal_markdown: string;
  social_caption: string;
  hashtags: string[];
  memory_highlights: string[];
  ai_provider_used: string;
  ai_model_used: string;
}

export interface RoadTripCalcRequest {
  waypoints: string[];
  vehicle_type: string;
  mileage_km_per_liter: number;
  fuel_price_per_unit: number;
  is_ev: boolean;
  currency: string;
  estimated_distance_km?: number;
  travellers: number;
}

export interface RoadTripCalcResponse {
  waypoints: string[];
  total_distance_km: number;
  estimated_drive_hours: number;
  estimated_fuel_cost: number;
  estimated_toll_cost: number;
  total_road_cost: number;
  per_person_road_cost: number;
  currency: string;
  vehicle_type: string;
  is_ev: boolean;
  recommended_rest_stops_count: number;
  ev_charging_stops_needed: number;
  co2_kg_estimate: number;
  roadside_assistance_numbers: string[];
  suggested_stops: RoadStopItem[];
}

export interface NearbyPlaceItem {
  name: string;
  category: string;
  latitude: number;
  longitude: number;
  distance_km: number;
  address: string;
  tag_note: string;
}

export interface NearbySearchResponse {
  center: Coordinates;
  category: string;
  source: string;
  places: NearbyPlaceItem[];
}

export interface WeatherRiskResponse {
  destination: string;
  coordinates: Coordinates;
  source: string;
  temperature_min_c: number;
  temperature_max_c: number;
  precipitation_probability: number;
  wind_speed_kmh: number;
  weather_summary: string;
  risk_advisory: RiskAdvisory;
}

export interface SavedTrip {
  id: string;
  user_id: string;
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
  status: TripStatus;
  is_favorite: boolean;
  cover_image_url: string;
  summary: string;
  ai_provider: string;
  ai_model: string;
  total_estimated_cost: number;
  budget_breakdown: BudgetBreakdown;
  itinerary_json: GeneratedItinerary;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string;
  home_city: string;
  default_currency: string;
  preferred_travel_styles: string[];
  preferred_transport: string;
  travel_personality?: string;
  theme_preference: string;
}

export interface BackendHealth {
  status: string;
  app_name: string;
  services: {
    supabase_configured: boolean;
    gemini_configured: boolean;
    openai_configured: boolean;
    ai_provider_default: string;
    gemini_model: string;
    openai_model: string;
  };
}
