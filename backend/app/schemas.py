from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


CurrencyCode = Literal[
    "USD", "EUR", "GBP", "INR", "JPY", "AUD", "CAD", "SGD", "AED", "THB", "CHF", "NZD"
]
TransportMode = Literal["Flight", "Train", "Bus", "Car"]
TripStatus = Literal["upcoming", "completed", "draft"]
ActivityCategory = Literal[
    "attraction", "hidden_gem", "food", "transport", "shopping", "relaxation", "accommodation"
]
MealType = Literal["breakfast", "lunch", "dinner", "cafe", "snack"]
AIProviderChoice = Literal["auto", "gemini", "openai"]
TravelPersonality = Literal[
    "Budget Explorer",
    "Luxury Traveller",
    "Adventure Seeker",
    "Nature Lover",
    "Food Explorer",
    "Solo Traveller",
    "Family Traveller",
    "Road Trip Enthusiast",
]


class Coordinates(BaseModel):
    latitude: float = Field(..., description="WGS84 latitude")
    longitude: float = Field(..., description="WGS84 longitude")


class ActivityItem(BaseModel):
    id: str = Field(..., description="Unique short id such as d1-a1")
    name: str = Field(..., description="Name of attraction, restaurant, cafe, or experience")
    category: ActivityCategory
    meal_type: Optional[MealType] = Field(
        default=None, description="Set for food/cafe items: breakfast, lunch, dinner, or cafe"
    )
    time_slot: str = Field(..., description="e.g., 09:00 AM - 11:00 AM")
    duration_minutes: int = Field(default=90, ge=10)
    description: str = Field(..., description="Concise engaging description of what to do/order")
    why_special: str = Field(
        default="", description="Why this spot fits the traveller's preferences or is a hidden gem"
    )
    address: str = Field(default="", description="Street or neighborhood address")
    latitude: float = Field(..., description="Accurate latitude for map marker")
    longitude: float = Field(..., description="Accurate longitude for map marker")
    estimated_cost: float = Field(
        default=0.0, ge=0.0, description="Total cost for all travellers in selected currency"
    )
    cost_note: str = Field(default="", description="Entry fee or per-person price note")
    travel_time_from_prev: str = Field(
        default="Start of day", description="e.g., 15 mins or Start of day"
    )
    transport_mode_from_prev: str = Field(
        default="Walk", description="e.g., Walk, Metro, Taxi, Train, Bus, Rental Car"
    )
    booking_tip: str = Field(default="", description="Practical tip, reservations, or best hour")
    is_hidden_gem: bool = Field(default=False)
    image_url: str = Field(default="", description="Photo URL for this attraction or restaurant")
    crowd_level: str = Field(default="Moderate", description="Low, Moderate, or High")
    best_visiting_hours: str = Field(default="", description="Best hours to avoid crowds")
    popular_times_note: str = Field(default="", description="When this place gets busiest")
    less_crowded_alternative: str = Field(default="", description="Quieter nearby alternative")


class DayPlan(BaseModel):
    day_number: int = Field(..., ge=1)
    date: str = Field(..., description="ISO date YYYY-MM-DD")
    theme: str = Field(..., description="Short evocative title for the day")
    summary: str = Field(..., description="2-sentence overview of the day's flow")
    daily_estimated_cost: float = Field(default=0.0, ge=0.0)
    activities: list[ActivityItem] = Field(default_factory=list)


class AffordableAlternative(BaseModel):
    category: str = Field(..., description="accommodation, food, transport, activities, or shopping")
    original_plan: str
    budget_friendly_swap: str
    estimated_savings: float = Field(..., ge=0.0)
    impact_note: str = Field(default="")


class BudgetBreakdown(BaseModel):
    currency: str = "USD"
    user_budget: float = Field(..., ge=0.0)
    accommodation: float = Field(default=0.0, ge=0.0)
    food: float = Field(default=0.0, ge=0.0)
    transport: float = Field(default=0.0, ge=0.0)
    activities: float = Field(default=0.0, ge=0.0)
    shopping: float = Field(default=0.0, ge=0.0)
    miscellaneous: float = Field(default=0.0, ge=0.0)
    total_estimated: float = Field(default=0.0, ge=0.0)
    per_person_estimated: float = Field(default=0.0, ge=0.0)
    within_budget: bool = True
    budget_difference: float = Field(
        default=0.0, description="Positive means under budget by X; negative means over budget by |X|"
    )
    budget_status_message: str = ""
    affordable_alternatives: list[AffordableAlternative] = Field(default_factory=list)


class TransportRecommendation(BaseModel):
    primary_mode: str
    intercity_summary: str
    estimated_intercity_cost: float = Field(default=0.0, ge=0.0)
    local_transit_tips: str
    recommended_passes: list[str] = Field(default_factory=list)


class AccommodationSuggestion(BaseModel):
    stay_name: str = Field(default="", description="Specific realistic property, home, apartment, or hotel name")
    stay_type: str = Field(
        default="Hotel Room",
        description="One of: Home / Villa, Apartment, Hotel Room, Boutique Stay, Hostel / Guesthouse",
    )
    tier: str = Field(..., description="e.g., Budget, Mid-Range, Luxury")
    neighborhood: str
    description: str = Field(default="", description="Short highlight of rooms, space, and vibe")
    amenities: list[str] = Field(default_factory=list)
    example_stays: list[str] = Field(default_factory=list)
    estimated_nightly_rate: float = Field(default=0.0, ge=0.0)
    total_stay_cost: float = Field(default=0.0, ge=0.0)
    rating: float = Field(default=4.6, ge=1.0, le=5.0)
    latitude: float = Field(default=0.0)
    longitude: float = Field(default=0.0)
    image_url: str = Field(default="")
    contact_phone: str = Field(default="", description="Official reception or host phone number if known, else empty string")
    contact_email: str = Field(default="", description="Official booking email if known, else empty string")
    website_url: str = Field(default="", description="Official property website if known, else empty string")
    booking_note: str = Field(default="", description="Check-in hours, direct booking tip, or front-desk contact guidance")


class LocalDish(BaseModel):
    name: str
    description: str = ""
    dietary_tag: str = "Local Specialty"
    where_to_try: str = ""
    approx_cost: float = Field(default=0.0, ge=0.0)


class PhraseItem(BaseModel):
    phrase: str
    translation: str
    pronunciation: str = ""
    context: str = "General"


class PackingItem(BaseModel):
    item: str
    category: str = "Essentials"
    reason: str = ""


class RiskAlertItem(BaseModel):
    category: str = "Weather"
    severity: str = "low"
    title: str
    detail: str
    alternative_suggestion: str = ""


class RiskAdvisory(BaseModel):
    overall_risk_level: str = "low"
    safety_score: int = Field(default=92, ge=0, le=100)
    temperature_summary: str = ""
    rainfall_risk: str = ""
    road_and_travel_advisory: str = ""
    alerts: list[RiskAlertItem] = Field(default_factory=list)
    safer_alternatives: list[str] = Field(default_factory=list)


class RoadStopItem(BaseModel):
    name: str
    stop_type: str = "Rest Stop"
    distance_from_start_km: float = Field(default=0.0, ge=0.0)
    eta_note: str = ""
    highlight: str = ""
    latitude: float = 0.0
    longitude: float = 0.0


class RoadTripPlan(BaseModel):
    route_summary: str = ""
    waypoints: list[str] = Field(default_factory=list)
    total_distance_km: float = Field(default=0.0, ge=0.0)
    estimated_drive_hours: float = Field(default=0.0, ge=0.0)
    vehicle_type: str = "Sedan"
    mileage_km_per_liter: float = Field(default=16.0, ge=1.0)
    fuel_price_per_unit: float = Field(default=102.0, ge=0.0)
    estimated_fuel_cost: float = Field(default=0.0, ge=0.0)
    estimated_toll_cost: float = Field(default=0.0, ge=0.0)
    scenic_route_recommendation: str = ""
    roadside_assistance_note: str = ""
    stops: list[RoadStopItem] = Field(default_factory=list)


class TripHealthWarning(BaseModel):
    day_number: int = 1
    severity: str = "info"
    title: str
    detail: str
    suggested_fix: str = ""


class TripHealthReport(BaseModel):
    score: int = Field(default=90, ge=0, le=100)
    status: str = "Healthy"
    summary: str = ""
    warnings: list[TripHealthWarning] = Field(default_factory=list)


class CarbonModeComparison(BaseModel):
    mode: str
    kg_co2: float = Field(default=0.0, ge=0.0)


class CarbonEstimate(BaseModel):
    total_kg_co2: float = Field(default=0.0, ge=0.0)
    per_person_kg_co2: float = Field(default=0.0, ge=0.0)
    rating: str = "Moderate"
    mode_comparison: list[CarbonModeComparison] = Field(default_factory=list)
    eco_tips: list[str] = Field(default_factory=list)


class NegotiationTip(BaseModel):
    target_item: str
    category: str = "Accommodation"
    estimated_savings: float = Field(default=0.0, ge=0.0)
    strategy: str
    cheaper_alternative: str = ""


class GeneratedItinerary(BaseModel):
    trip_title: str
    destination: str
    destination_country: str = ""
    destination_overview: str
    weather_summary: str = ""
    best_time_tip: str = ""
    destination_coordinates: Coordinates
    currency: str = "USD"
    days: list[DayPlan] = Field(default_factory=list)
    budget_breakdown: BudgetBreakdown
    transport_recommendations: TransportRecommendation
    accommodation_suggestions: list[AccommodationSuggestion] = Field(default_factory=list)
    packing_tips: list[str] = Field(default_factory=list)
    local_etiquette_tips: list[str] = Field(default_factory=list)
    # Next-level intelligence blocks (optional with safe defaults for backward compatibility)
    crowd_intelligence_summary: str = ""
    local_dishes: list[LocalDish] = Field(default_factory=list)
    destination_language: str = ""
    essential_phrases: list[PhraseItem] = Field(default_factory=list)
    smart_packing_list: list[PackingItem] = Field(default_factory=list)
    risk_advisory: Optional[RiskAdvisory] = None
    road_trip_plan: Optional[RoadTripPlan] = None
    trip_health: Optional[TripHealthReport] = None
    carbon_estimate: Optional[CarbonEstimate] = None
    negotiation_tips: list[NegotiationTip] = Field(default_factory=list)
    multi_city_stops: list[str] = Field(default_factory=list)


class TripGenerateRequest(BaseModel):
    destination: str = Field(..., min_length=2, max_length=200)
    starting_location: str = Field(..., min_length=2, max_length=120)
    start_date: str = Field(..., description="YYYY-MM-DD")
    end_date: str = Field(..., description="YYYY-MM-DD")
    duration_days: int = Field(..., ge=1, le=21)
    budget: float = Field(..., ge=1)
    currency: str = Field(default="USD", min_length=3, max_length=3)
    travellers: int = Field(default=2, ge=1, le=20)
    preferences: list[str] = Field(default_factory=list)
    preferred_transport: TransportMode = "Flight"
    notes: str = Field(default="", max_length=800)
    ai_provider: AIProviderChoice = "auto"
    # Extended planning options
    multi_destinations: list[str] = Field(default_factory=list)
    travel_personality: Optional[str] = None
    road_trip_mode: bool = False
    vehicle_type: Optional[str] = None
    vehicle_mileage: Optional[float] = None
    hidden_gems_focus: bool = False


class TripGenerateResponse(BaseModel):
    itinerary: GeneratedItinerary
    cover_image_url: str
    ai_provider_used: str
    ai_model_used: str


class SurpriseMeRequest(BaseModel):
    starting_location: str = Field(..., min_length=2, max_length=120)
    budget: float = Field(..., gt=0)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    duration_days: int = Field(default=2, ge=1, le=14)
    travellers: int = Field(default=2, ge=1, le=20)
    preferred_transport: TransportMode = "Car"
    start_date: str = Field(default="", description="Optional YYYY-MM-DD")
    preferences: list[str] = Field(default_factory=list)
    travel_personality: Optional[str] = None
    notes: str = Field(default="", max_length=400)
    ai_provider: AIProviderChoice = "auto"


class SurpriseMeResponse(BaseModel):
    chosen_destination: str
    surprise_reason: str
    distance_note: str = ""
    itinerary: GeneratedItinerary
    cover_image_url: str
    ai_provider_used: str
    ai_model_used: str


class CompareDestinationsRequest(BaseModel):
    destinations: list[str] = Field(..., min_length=2, max_length=3)
    starting_location: str = Field(..., min_length=2, max_length=120)
    duration_days: int = Field(default=3, ge=1, le=21)
    budget: float = Field(..., gt=0)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    travellers: int = Field(default=2, ge=1, le=20)
    preferences: list[str] = Field(default_factory=list)
    travel_personality: Optional[str] = None
    ai_provider: AIProviderChoice = "auto"


class ComparedDestinationItem(BaseModel):
    destination: str
    country: str = ""
    distance_km: float = Field(default=0.0, ge=0.0)
    estimated_total_cost: float = Field(default=0.0, ge=0.0)
    within_budget: bool = True
    best_transport: str = "Flight"
    travel_time_note: str = ""
    weather_outlook: str = ""
    crowd_level: str = "Moderate"
    experience_score: int = Field(default=85, ge=0, le=100)
    value_for_money_score: int = Field(default=85, ge=0, le=100)
    top_highlights: list[str] = Field(default_factory=list)
    hidden_gem: str = ""
    pros: list[str] = Field(default_factory=list)
    cons: list[str] = Field(default_factory=list)
    best_for: str = ""
    image_url: str = ""


class CompareDestinationsResponse(BaseModel):
    currency: str
    winner_destination: str
    verdict_summary: str
    comparisons: list[ComparedDestinationItem]
    ai_provider_used: str
    ai_model_used: str


class WhatIfRequest(BaseModel):
    current_itinerary: dict[str, Any]
    budget_delta: float = 0.0
    days_delta: int = 0
    travellers_delta: int = 0
    new_transport: Optional[TransportMode] = None
    custom_question: str = Field(default="", max_length=500)
    current_travellers: int = Field(default=2, ge=1, le=20)
    ai_provider: AIProviderChoice = "auto"


class WhatIfResponse(BaseModel):
    summary_of_changes: str
    key_impacts: list[str] = Field(default_factory=list)
    cost_delta: float = 0.0
    updated_itinerary: GeneratedItinerary
    ai_provider_used: str
    ai_model_used: str


class AgentChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class AgentChatRequest(BaseModel):
    messages: list[AgentChatMessage] = Field(..., min_length=1)
    starting_location: str = ""
    currency: str = "USD"
    travel_personality: Optional[str] = None
    current_itinerary: Optional[dict[str, Any]] = None
    ai_provider: AIProviderChoice = "auto"


class AgentChatOutput(BaseModel):
    reply: str
    ready_to_generate: bool = False
    suggested_request: Optional[TripGenerateRequest] = None
    updated_itinerary: Optional[GeneratedItinerary] = None
    quick_followups: list[str] = Field(default_factory=list)


class AgentChatResponse(BaseModel):
    reply: str
    ready_to_generate: bool = False
    suggested_request: Optional[TripGenerateRequest] = None
    updated_itinerary: Optional[GeneratedItinerary] = None
    quick_followups: list[str] = Field(default_factory=list)
    ai_provider_used: str
    ai_model_used: str


class DestinationPredictRequest(BaseModel):
    starting_location: str = Field(default="Bengaluru, India")
    travel_month: str = Field(default="December")
    preferred_weather: str = Field(default="Pleasant / Cool")
    budget: float = Field(default=25000, gt=0)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    duration_days: int = Field(default=3, ge=1, le=21)
    travel_personality: Optional[str] = None
    preferences: list[str] = Field(default_factory=list)
    ai_provider: AIProviderChoice = "auto"


class PredictedDestination(BaseModel):
    destination: str
    country: str = ""
    match_score: int = Field(default=90, ge=0, le=100)
    weather_in_month: str = ""
    temperature_range: str = ""
    crowd_outlook: str = "Moderate"
    estimated_budget: float = Field(default=0.0, ge=0.0)
    why_now: str = ""
    top_experiences: list[str] = Field(default_factory=list)
    hidden_gem_spot: str = ""
    image_url: str = ""


class DestinationPredictResponse(BaseModel):
    season_summary: str
    currency: str
    predictions: list[PredictedDestination]
    ai_provider_used: str
    ai_model_used: str


class PhotoToTripRequest(BaseModel):
    image_base64: str = Field(..., min_length=20)
    mime_type: str = Field(default="image/jpeg")
    starting_location: str = Field(default="Bengaluru, India")
    budget: float = Field(default=30000, gt=0)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    duration_days: int = Field(default=3, ge=1, le=14)
    ai_provider: AIProviderChoice = "auto"


class PhotoMatchDestination(BaseModel):
    destination: str
    country: str = ""
    similarity_reason: str = ""
    estimated_budget: float = Field(default=0.0, ge=0.0)
    best_season: str = ""
    image_url: str = ""


class PhotoToTripOutput(BaseModel):
    detected_place_or_vibe: str
    architectural_and_scenery_cues: list[str] = Field(default_factory=list)
    recommended_transport: TransportMode = "Flight"
    suggested_preferences: list[str] = Field(default_factory=list)
    matching_destinations: list[PhotoMatchDestination] = Field(default_factory=list)


class PhotoToTripResponse(BaseModel):
    detected_place_or_vibe: str
    architectural_and_scenery_cues: list[str] = Field(default_factory=list)
    recommended_transport: TransportMode = "Flight"
    suggested_preferences: list[str] = Field(default_factory=list)
    matching_destinations: list[PhotoMatchDestination] = Field(default_factory=list)
    ai_provider_used: str
    ai_model_used: str


class TranslateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=500)
    target_language: str = Field(..., min_length=2, max_length=60)
    destination: str = ""
    ai_provider: AIProviderChoice = "auto"


class TranslateOutput(BaseModel):
    translated_text: str
    pronunciation: str = ""
    cultural_note: str = ""


class TranslateResponse(BaseModel):
    original_text: str
    target_language: str
    translated_text: str
    pronunciation: str = ""
    cultural_note: str = ""
    ai_provider_used: str
    ai_model_used: str


class TravelStoryRequest(BaseModel):
    trip_title: str
    destination: str
    duration_days: int = 3
    highlights: list[str] = Field(default_factory=list)
    photo_captions: list[str] = Field(default_factory=list)
    tone: str = "Warm & Inspiring"
    notes: str = ""
    ai_provider: AIProviderChoice = "auto"


class TravelStoryOutput(BaseModel):
    story_title: str
    subtitle: str
    journal_markdown: str
    social_caption: str
    hashtags: list[str] = Field(default_factory=list)
    memory_highlights: list[str] = Field(default_factory=list)


class TravelStoryResponse(BaseModel):
    story_title: str
    subtitle: str
    journal_markdown: str
    social_caption: str
    hashtags: list[str] = Field(default_factory=list)
    memory_highlights: list[str] = Field(default_factory=list)
    ai_provider_used: str
    ai_model_used: str


class RoadTripCalcRequest(BaseModel):
    waypoints: list[str] = Field(..., min_length=2, max_length=8)
    vehicle_type: str = "Sedan"
    mileage_km_per_liter: float = Field(default=16.0, gt=0.5, le=200.0)
    fuel_price_per_unit: float = Field(default=102.0, ge=0.0)
    is_ev: bool = False
    currency: str = "INR"
    estimated_distance_km: Optional[float] = Field(default=None, ge=1.0)
    travellers: int = Field(default=3, ge=1, le=20)


class RoadTripCalcResponse(BaseModel):
    waypoints: list[str]
    total_distance_km: float
    estimated_drive_hours: float
    estimated_fuel_cost: float
    estimated_toll_cost: float
    total_road_cost: float
    per_person_road_cost: float
    currency: str
    vehicle_type: str
    is_ev: bool
    recommended_rest_stops_count: int
    ev_charging_stops_needed: int
    co2_kg_estimate: float
    roadside_assistance_numbers: list[str]
    suggested_stops: list[RoadStopItem]


class NearbyPlaceItem(BaseModel):
    name: str
    category: str
    latitude: float
    longitude: float
    distance_km: float
    address: str = ""
    tag_note: str = ""


class NearbySearchResponse(BaseModel):
    center: Coordinates
    category: str
    source: str
    places: list[NearbyPlaceItem]


class WeatherRiskResponse(BaseModel):
    destination: str
    coordinates: Coordinates
    source: str
    temperature_min_c: float
    temperature_max_c: float
    precipitation_probability: int
    wind_speed_kmh: float
    weather_summary: str
    risk_advisory: RiskAdvisory


class TripSaveRequest(BaseModel):
    title: str
    destination: str
    destination_country: str = ""
    starting_location: str
    start_date: str
    end_date: str
    duration_days: int = Field(..., ge=1)
    travellers: int = Field(..., ge=1)
    budget_total: float = Field(..., ge=0)
    currency: str = "USD"
    preferences: list[str] = Field(default_factory=list)
    preferred_transport: str = "Flight"
    status: TripStatus = "upcoming"
    is_favorite: bool = False
    cover_image_url: str = ""
    summary: str = ""
    ai_provider: str = "gemini"
    ai_model: str = ""
    total_estimated_cost: float = 0.0
    budget_breakdown: dict
    itinerary_json: dict
    notes: str = ""


class TripUpdateRequest(BaseModel):
    title: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    budget_total: Optional[float] = None
    status: Optional[TripStatus] = None
    is_favorite: Optional[bool] = None
    summary: Optional[str] = None
    total_estimated_cost: Optional[float] = None
    budget_breakdown: Optional[dict] = None
    itinerary_json: Optional[dict] = None
    notes: Optional[str] = None


class RefineDayRequest(BaseModel):
    instruction: str = Field(..., min_length=3, max_length=500)
    day_number: Optional[int] = None
    ai_provider: AIProviderChoice = "auto"


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    avatar_url: Optional[str] = None
    home_city: Optional[str] = None
    default_currency: Optional[str] = None
    preferred_travel_styles: Optional[list[str]] = None
    preferred_transport: Optional[str] = None
    theme_preference: Optional[str] = None
    travel_personality: Optional[str] = None
