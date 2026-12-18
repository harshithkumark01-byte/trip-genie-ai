import asyncio
import base64
import json
from datetime import datetime, timedelta
from typing import Any, Type, TypeVar

from google import genai
from google.genai import types as genai_types
from openai import AsyncOpenAI
from pydantic import BaseModel, Field

from app.config import get_settings
from app.schemas import (
    AIProviderChoice,
    AgentChatOutput,
    AgentChatRequest,
    AgentChatResponse,
    CompareDestinationsRequest,
    CompareDestinationsResponse,
    ComparedDestinationItem,
    DestinationPredictRequest,
    DestinationPredictResponse,
    GeneratedItinerary,
    PhotoToTripOutput,
    PhotoToTripRequest,
    PhotoToTripResponse,
    PredictedDestination,
    SurpriseMeRequest,
    SurpriseMeResponse,
    TranslateOutput,
    TranslateRequest,
    TranslateResponse,
    TravelStoryOutput,
    TravelStoryRequest,
    TravelStoryResponse,
    TripGenerateRequest,
    WhatIfRequest,
    WhatIfResponse,
)
from app.services.intelligence_service import (
    compute_carbon_footprint,
    compute_trip_health,
    enrich_stay_contacts,
    fetch_weather_risk,
    geocode_place,
)

TModel = TypeVar("TModel", bound=BaseModel)


class AIProviderError(Exception):
    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class _SurpriseGenerationSchema(BaseModel):
    chosen_destination: str
    surprise_reason: str
    distance_note: str
    itinerary: GeneratedItinerary


class _CompareSchema(BaseModel):
    winner_destination: str
    verdict_summary: str
    comparisons: list[ComparedDestinationItem]


class _PredictSchema(BaseModel):
    season_summary: str
    predictions: list[PredictedDestination]


class _WhatIfSchema(BaseModel):
    summary_of_changes: str
    key_impacts: list[str]
    updated_itinerary: GeneratedItinerary


def _resolve_provider(choice: AIProviderChoice) -> tuple[str, str]:
    settings = get_settings()
    preferred = choice if choice != "auto" else settings.ai_provider.lower().strip()

    if preferred == "gemini":
        if not settings.has_gemini:
            raise AIProviderError(
                "Gemini API key is not configured. Add GEMINI_API_KEY in backend/.env.",
                status_code=503,
            )
        return "gemini", settings.gemini_model

    if preferred == "openai":
        if not settings.has_openai:
            raise AIProviderError(
                "OpenAI API key is not configured. Add OPENAI_API_KEY in backend/.env.",
                status_code=503,
            )
        return "openai", settings.openai_model

    if settings.has_gemini:
        return "gemini", settings.gemini_model
    if settings.has_openai:
        return "openai", settings.openai_model

    raise AIProviderError(
        "No AI API key is configured. Please set GEMINI_API_KEY or OPENAI_API_KEY in backend/.env.",
        status_code=503,
    )


GEMINI_FALLBACK_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3.6-flash",
    "gemini-3.7-flash",
    "gemini-3.1-flash-lite",
]


async def _call_structured_gemini(
    contents: Any,
    model: str,
    response_schema: Type[TModel],
    temperature: float = 0.6,
) -> tuple[TModel, str]:
    settings = get_settings()
    client = genai.Client(api_key=settings.gemini_api_key)
    candidate_models = [model] + [m for m in GEMINI_FALLBACK_MODELS if m != model]
    last_exc: Exception | None = None

    for candidate in candidate_models:
        def _sync_generate(target_model: str = candidate) -> str:
            response = client.models.generate_content(
                model=target_model,
                contents=contents,
                config=genai_types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=response_schema,
                    temperature=temperature,
                ),
            )
            return response.text or ""

        for attempt in range(2):
            try:
                raw_text = await asyncio.to_thread(_sync_generate)
                if not raw_text.strip():
                    raise AIProviderError("Gemini returned an empty response.", 502)
                try:
                    data = json.loads(raw_text)
                    return response_schema.model_validate(data), candidate
                except Exception as parse_exc:
                    raise AIProviderError(
                        f"Failed to parse structured output from Gemini: {parse_exc}", 502
                    )
            except AIProviderError:
                raise
            except Exception as exc:
                last_exc = exc
                msg = str(exc)
                if "API_KEY_INVALID" in msg or "401" in msg or "403" in msg:
                    raise AIProviderError(
                        "Invalid Gemini API key or insufficient permissions.", 401
                    )
                if "429" in msg or "RESOURCE_EXHAUSTED" in msg:
                    raise AIProviderError(
                        "Gemini API rate limit reached. Please try again shortly.", 429
                    )
                is_transient = "503" in msg or "UNAVAILABLE" in msg or "500" in msg
                is_not_found = "404" in msg or "NOT_FOUND" in msg
                if is_transient and attempt == 0:
                    await asyncio.sleep(1.5)
                    continue
                if is_transient or is_not_found:
                    break
                raise AIProviderError(f"Gemini generation failed: {msg}", 502)

    msg = str(last_exc) if last_exc else "Gemini models are temporarily unavailable."
    raise AIProviderError(
        f"Gemini is experiencing temporary high demand across models. Please try again in a moment. ({msg})",
        503,
    )


async def _call_structured_openai(
    messages: list[dict[str, Any]],
    model: str,
    response_schema: Type[TModel],
    temperature: float = 0.6,
) -> TModel:
    settings = get_settings()
    client = AsyncOpenAI(api_key=settings.openai_api_key)

    try:
        completion = await client.beta.chat.completions.parse(
            model=model,
            messages=messages,  # type: ignore[arg-type]
            response_format=response_schema,
            temperature=temperature,
        )
        parsed = completion.choices[0].message.parsed
        if parsed is None:
            raw = completion.choices[0].message.content or ""
            return response_schema.model_validate_json(raw)
        return parsed
    except Exception as exc:
        msg = str(exc)
        lower = msg.lower()
        if "401" in msg or "invalid_api_key" in lower:
            raise AIProviderError("Invalid OpenAI API key.", 401)
        if "insufficient_quota" in lower or "exceeded your current quota" in lower:
            raise AIProviderError(
                "OpenAI API quota exceeded (no available API billing credits). Add credits in platform.openai.com/settings/organization/billing, or switch to a free Google Gemini API key in backend/.env.",
                429,
            )
        if "429" in msg or "rate_limit" in lower:
            raise AIProviderError(
                "OpenAI API rate limit reached. Please wait a moment and try again.", 429
            )
        raise AIProviderError(f"OpenAI generation failed: {msg}", 502)


async def _run_structured_ai(
    prompt: str,
    response_schema: Type[TModel],
    ai_provider: AIProviderChoice = "auto",
    temperature: float = 0.6,
    system_prompt: str = "You are an expert AI travel architect. Return accurate, structured JSON matching the schema.",
) -> tuple[TModel, str, str]:
    provider, model = _resolve_provider(ai_provider)
    if provider == "gemini":
        result, used_model = await _call_structured_gemini(
            prompt, model, response_schema, temperature=temperature
        )
        return result, provider, used_model
    result = await _call_structured_openai(
        [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": prompt},
        ],
        model,
        response_schema,
        temperature=temperature,
    )
    return result, provider, model


def _build_generation_prompt(req: TripGenerateRequest) -> str:
    prefs = ", ".join(req.preferences) if req.preferences else "Balanced sightseeing, local food, culture"
    try:
        start_dt = datetime.strptime(req.start_date, "%Y-%m-%d")
        dates_list = [
            (start_dt + timedelta(days=i)).strftime("%Y-%m-%d")
            for i in range(req.duration_days)
        ]
    except ValueError:
        dates_list = [req.start_date]

    multi_line = (
        f"- Multi-Destination Route: {' -> '.join(req.multi_destinations)} (cover all cities thoughtfully across the {req.duration_days} days)"
        if req.multi_destinations and len(req.multi_destinations) > 1
        else ""
    )
    personality_line = (
        f"- Traveller Personality Profile: {req.travel_personality} (heavily tailor pace, dining, stays, and experiences to this profile)"
        if req.travel_personality
        else ""
    )
    road_trip_line = (
        f"- ROAD TRIP MODE ACTIVE: Vehicle={req.vehicle_type or 'Sedan'}, Mileage={req.vehicle_mileage or 16} km/L. "
        "Populate `road_trip_plan` completely with route_summary, waypoints, total_distance_km, estimated_drive_hours, "
        "estimated_fuel_cost, estimated_toll_cost, scenic_route_recommendation, roadside_assistance_note, and 4-6 realistic `stops` "
        "(Highway Restaurant, Rest Stop, EV Charger, Fuel Station, Scenic Viewpoint) with accurate lat/lng."
        if req.road_trip_mode or req.preferred_transport == "Car"
        else "- If Car/road travel is minimal, leave `road_trip_plan` null or fill basic highway tips."
    )
    hidden_line = (
        "- HIDDEN GEMS PRIORITY: Emphasize off-the-beaten-path, quiet local gems (at least 2 hidden gems per day)."
        if req.hidden_gems_focus
        else "- Include at least 1 genuine hidden gem (`category: 'hidden_gem'`, `is_hidden_gem: true`) per day."
    )

    return f"""You are an expert luxury, road-trip, and budget travel architect. Create a deeply personalized, realistic, logistically coherent {req.duration_days}-day travel itinerary.

TRIP PARAMETERS:
- Destination: {req.destination}
- Starting Location: {req.starting_location}
- Travel Dates: {req.start_date} to {req.end_date} ({req.duration_days} days; dates: {", ".join(dates_list)})
- Number of Travellers: {req.travellers}
- Total Budget: {req.budget} {req.currency} (TOTAL for all {req.travellers} traveller(s), including accommodation, food, local & intercity transport, activities, and shopping)
- Travel Preferences: {prefs}
- Preferred Transportation: {req.preferred_transport}
{multi_line}
{personality_line}
{road_trip_line}
{hidden_line}
- Extra Notes from Traveller: {req.notes or "None"}

STRICT QUALITY & DATA REQUIREMENTS:
1. Generate EXACTLY {req.duration_days} DayPlan objects, numbered 1 to {req.duration_days} with matching dates.
2. CORRECT LOGISTICAL PLAN & SCENIC VIEWS:
   - Each day must have 5 to 6 chronologically ordered, non-overlapping stops clustered in the SAME geographic zone/area to avoid unrealistic backtracking.
   - Include: breakfast (`category: "food"`, `meal_type: "breakfast"`), morning iconic landmark or scenic viewpoint, lunch (`meal_type: "lunch"`), afternoon **scenic view / nature / panorama / waterfall / beach / hidden gem** (`category: "hidden_gem"`, `is_hidden_gem: true`), optional sunset viewpoint / local cafe (`meal_type: "cafe"`), and dinner (`meal_type: "dinner"`).
   - In `why_special`, clearly describe what makes the place special—especially **the views, atmosphere, photo spots, and signature local experiences**.
3. CROWD INTELLIGENCE: On EVERY activity, fill `crowd_level` ("Low", "Moderate", or "High"), `best_visiting_hours`, `popular_times_note`, and `less_crowded_alternative`. Also write `crowd_intelligence_summary`.
4. Geographic accuracy is CRITICAL: Every activity MUST be a real, existing place in or near {req.destination} with accurate WGS84 `latitude` and `longitude` (never 0,0).
5. Budget Breakdown & AI Negotiator:
   - `budget_breakdown.user_budget` = {req.budget}.
   - Estimate realistic totals in **{req.currency}** for all {req.travellers} traveller(s).
   - Provide 2-4 `affordable_alternatives` AND 2-3 `negotiation_tips` (cheaper booking swaps, off-peak passes, local hacks).
6. PERFECT ROOMS, HOME STAYS & HOTELS (`accommodation_suggestions`):
   - Provide EXACTLY 6 real-world-style, highly rated stays in {req.destination} spanning ALL of these types:
     * 2 **Home Stays / Villas / Apartments / Cottages** (`stay_type`: `"Home / Villa"` or `"Apartment"`, e.g., scenic estate homestay, cozy apartment, or private family villa)
     * 2 **Boutique & Scenic View Hotels / Resorts** (`stay_type`: `"Boutique Stay"` or `"Hotel Room"`, highlighting mountain/lake/city/sea views and rooms)
     * 2 **Smart Budget Hotels / Guesthouses** (`stay_type`: `"Hotel Room"` or `"Hostel / Guesthouse"`)
   - Cover Budget, Mid-Range, and Luxury tiers.
   - For EVERY stay include: specific realistic `stay_name`, exact `neighborhood`, rich `description` (mention room type, bed setup, balcony/view, and comfort), 4-5 `amenities` (e.g., "Scenic View Balcony", "Complimentary Breakfast", "High-Speed Wi-Fi", "Free Parking"), realistic `estimated_nightly_rate` and `total_stay_cost` for {max(1, req.duration_days - 1)} night(s) in {req.currency}, `rating` (4.2-4.9), accurate `latitude`/`longitude` inside {req.destination} (never 0,0), and `booking_note` (check-in/check-out times and direct booking guidance). For `contact_phone`, `contact_email`, and `website_url`, ONLY fill real publicly known official hotel/property contacts—otherwise leave them as "" (never fabricate fake phone numbers). Leave `image_url` as "".
7. FOOD, LANGUAGE & PACKING:
   - Populate 4-5 `local_dishes` famous in {req.destination} with `dietary_tag`, `where_to_try`, and `approx_cost` in {req.currency}.
   - Populate `destination_language` and 5-6 `essential_phrases` (useful local phrases with pronunciation).
   - Populate 6-10 weather-aware `smart_packing_list` items (`PackingItem`).
8. If `multi_destinations` are used, populate `multi_city_stops`.
"""


def _normalize_itinerary(
    itinerary: GeneratedItinerary,
    budget: float,
    currency: str,
    travellers: int,
    duration_days: int,
    primary_transport: str,
) -> GeneratedItinerary:
    """Ensure mathematical consistency across daily costs, budget breakdown, health, and carbon."""
    itinerary.currency = currency.upper()

    for day in itinerary.days:
        activity_sum = round(sum(max(0.0, a.estimated_cost) for a in day.activities), 2)
        if day.daily_estimated_cost <= 0 and activity_sum > 0:
            day.daily_estimated_cost = activity_sum

    b = itinerary.budget_breakdown
    b.currency = currency.upper()
    b.user_budget = round(budget, 2)
    computed_total = round(
        max(0.0, b.accommodation)
        + max(0.0, b.food)
        + max(0.0, b.transport)
        + max(0.0, b.activities)
        + max(0.0, b.shopping)
        + max(0.0, b.miscellaneous),
        2,
    )
    if computed_total > 0:
        b.total_estimated = computed_total

    b.per_person_estimated = round(b.total_estimated / max(1, travellers), 2)
    b.budget_difference = round(b.user_budget - b.total_estimated, 2)
    b.within_budget = b.total_estimated <= b.user_budget

    if not b.budget_status_message:
        if b.within_budget:
            b.budget_status_message = (
                f"Estimated trip cost is {b.currency} {b.total_estimated:,.0f}, leaving "
                f"{b.currency} {b.budget_difference:,.0f} under your budget."
            )
        else:
            over = abs(b.budget_difference)
            b.budget_status_message = (
                f"Estimated trip cost exceeds your budget by {b.currency} {over:,.0f}. "
                "Review the affordable alternatives below to bring costs back in range."
            )

    nights = max(1, duration_days - 1)
    base_lat = itinerary.destination_coordinates.latitude
    base_lng = itinerary.destination_coordinates.longitude
    for idx, stay in enumerate(itinerary.accommodation_suggestions):
        if not stay.stay_name and stay.example_stays:
            stay.stay_name = stay.example_stays[0]
        if stay.total_stay_cost <= 0 and stay.estimated_nightly_rate > 0:
            stay.total_stay_cost = round(stay.estimated_nightly_rate * nights, 2)
        if (stay.latitude == 0 and stay.longitude == 0) and (base_lat != 0 or base_lng != 0):
            stay.latitude = round(base_lat + ((idx % 3) - 1) * 0.012, 5)
            stay.longitude = round(base_lng + ((idx // 3) - 0.5) * 0.012, 5)

    for d_idx, day in enumerate(itinerary.days):
        for a_idx, act in enumerate(day.activities):
            if (act.latitude == 0 and act.longitude == 0) and (base_lat != 0 or base_lng != 0):
                act.latitude = round(base_lat + (d_idx * 0.006) + ((a_idx % 3) - 1) * 0.008, 5)
                act.longitude = round(base_lng + (a_idx * 0.005) - 0.008, 5)

    # Always compute deterministic health & carbon intelligence
    itinerary.trip_health = compute_trip_health(itinerary)
    itinerary.carbon_estimate = compute_carbon_footprint(
        itinerary, travellers=travellers, primary_mode=primary_transport
    )

    return itinerary


async def _enrich_live_risk(itinerary: GeneratedItinerary) -> GeneratedItinerary:
    if (
        itinerary.destination_coordinates.latitude == 0
        and itinerary.destination_coordinates.longitude == 0
    ):
        geo = await geocode_place(itinerary.destination)
        if geo:
            itinerary.destination_coordinates = geo

    try:
        weather = await fetch_weather_risk(
            itinerary.destination,
            lat=itinerary.destination_coordinates.latitude,
            lng=itinerary.destination_coordinates.longitude,
        )
        itinerary.risk_advisory = weather.risk_advisory
        if not itinerary.weather_summary:
            itinerary.weather_summary = weather.weather_summary
    except Exception:
        pass

    try:
        itinerary = await enrich_stay_contacts(itinerary)
    except Exception:
        pass
    return itinerary


async def generate_itinerary(req: TripGenerateRequest) -> tuple[GeneratedItinerary, str, str]:
    prompt = _build_generation_prompt(req)
    itinerary, provider, model = await _run_structured_ai(
        prompt, GeneratedItinerary, req.ai_provider
    )
    normalized = _normalize_itinerary(
        itinerary,
        budget=req.budget,
        currency=req.currency,
        travellers=req.travellers,
        duration_days=req.duration_days,
        primary_transport=req.preferred_transport,
    )
    normalized = await _enrich_live_risk(normalized)
    return normalized, provider, model


async def refine_itinerary(
    current_itinerary: dict[str, Any],
    instruction: str,
    day_number: int | None,
    ai_provider: AIProviderChoice = "auto",
) -> tuple[GeneratedItinerary, str, str]:
    target_scope = (
        f"Focus specifically on Day {day_number}"
        if day_number
        else "Apply across the itinerary as appropriate"
    )
    prompt = f"""You are refining an existing travel itinerary based on the traveller's request.
Preserve real WGS84 coordinates, currency, crowd intelligence, local dishes, and structure while applying the change cleanly.

USER REFINEMENT INSTRUCTION:
{instruction}
SCOPE: {target_scope}

CURRENT ITINERARY JSON:
{json.dumps(current_itinerary, ensure_ascii=False)}

Return the complete updated GeneratedItinerary JSON with recalculated daily_estimated_cost and budget_breakdown totals.
"""
    updated, provider, model = await _run_structured_ai(
        prompt, GeneratedItinerary, ai_provider
    )
    b = updated.budget_breakdown
    travellers_est = (
        max(1, round(b.total_estimated / b.per_person_estimated))
        if b.per_person_estimated > 0 and b.total_estimated > 0
        else 2
    )
    normalized = _normalize_itinerary(
        updated,
        budget=b.user_budget,
        currency=updated.currency or b.currency,
        travellers=travellers_est,
        duration_days=max(1, len(updated.days)),
        primary_transport=updated.transport_recommendations.primary_mode,
    )
    return normalized, provider, model


async def generate_surprise_trip(req: SurpriseMeRequest) -> tuple[SurpriseMeResponse, str, str]:
    start_date = req.start_date.strip() or (datetime.now() + timedelta(days=7)).strftime("%Y-%m-%d")
    try:
        sdt = datetime.strptime(start_date, "%Y-%m-%d")
    except ValueError:
        sdt = datetime.now() + timedelta(days=7)
        start_date = sdt.strftime("%Y-%m-%d")
    end_date = (sdt + timedelta(days=max(0, req.duration_days - 1))).strftime("%Y-%m-%d")
    prefs = ", ".join(req.preferences) if req.preferences else "Scenic nature, local food, hidden gems"

    prompt = f"""You are a Surprise Trip AI! The traveller did NOT choose a destination—YOU must select the single BEST realistic destination that fits their exact constraints.

CONSTRAINTS:
- Starting Location: {req.starting_location}
- Total Budget: {req.budget} {req.currency} (TOTAL for {req.travellers} people combined)
- Duration: {req.duration_days} days ({start_date} to {end_date})
- People: {req.travellers}
- Transport: {req.preferred_transport}
- Travel Personality: {req.travel_personality or "Balanced Explorer"}
- Interests: {prefs}
- Extra Notes: {req.notes or "None"}

RULES:
1. Choose a destination realistically reachable from {req.starting_location} by {req.preferred_transport} within {req.duration_days} days and {req.budget} {req.currency}!
   For example, if starting from Bengaluru with ₹5,000 for 2 days by Car for 3 people, pick a realistic drivable getaway like Mysuru, Coorg, Chikmagalur, Sakleshpur, Yelagiri, or Lepakshi—NOT an international flight.
2. Explain in `surprise_reason` why this destination is a thrilling match for their budget, transport, and group.
3. Generate the complete `GeneratedItinerary` with 5-6 real activities per day, real coordinates, crowd intelligence, local dishes, packing tips, and realistic {req.currency} costs fitting close to {req.budget} {req.currency}.
4. If transport is Car, also fill `road_trip_plan` with distance, fuel, tolls, and highway stops.
"""
    result, provider, model = await _run_structured_ai(
        prompt, _SurpriseGenerationSchema, req.ai_provider, temperature=0.7
    )
    normalized = _normalize_itinerary(
        result.itinerary,
        budget=req.budget,
        currency=req.currency,
        travellers=req.travellers,
        duration_days=req.duration_days,
        primary_transport=req.preferred_transport,
    )
    normalized = await _enrich_live_risk(normalized)
    return (
        SurpriseMeResponse(
            chosen_destination=result.chosen_destination,
            surprise_reason=result.surprise_reason,
            distance_note=result.distance_note,
            itinerary=normalized,
            cover_image_url="",
            ai_provider_used=provider,
            ai_model_used=model,
        ),
        provider,
        model,
    )


async def compare_destinations(
    req: CompareDestinationsRequest,
) -> tuple[CompareDestinationsResponse, str, str]:
    dest_list = ", ".join(req.destinations)
    prefs = ", ".join(req.preferences) if req.preferences else "Culture, Food, Nature"
    prompt = f"""Compare these {len(req.destinations)} destinations side-by-side for a traveller departing from {req.starting_location}:
Destinations: {dest_list}
Duration: {req.duration_days} days
Target Budget: {req.budget} {req.currency} total for {req.travellers} traveller(s)
Travel Personality: {req.travel_personality or "Balanced Explorer"}
Interests: {prefs}

For EACH destination, return realistic `distance_km` from {req.starting_location}, `estimated_total_cost` in {req.currency}, `within_budget`, `best_transport`, `travel_time_note`, `weather_outlook`, `crowd_level` (Low/Moderate/High), `experience_score` (0-100), `value_for_money_score` (0-100), `top_highlights` (3 items), `hidden_gem` (1 unique spot), `pros` (2-3), `cons` (1-2), and `best_for`. Leave `image_url` as "".
Pick the clearest `winner_destination` and provide a crisp `verdict_summary`.
"""
    result, provider, model = await _run_structured_ai(
        prompt, _CompareSchema, req.ai_provider, temperature=0.5
    )
    return (
        CompareDestinationsResponse(
            currency=req.currency.upper(),
            winner_destination=result.winner_destination,
            verdict_summary=result.verdict_summary,
            comparisons=result.comparisons,
            ai_provider_used=provider,
            ai_model_used=model,
        ),
        provider,
        model,
    )


async def simulate_what_if(req: WhatIfRequest) -> tuple[WhatIfResponse, str, str]:
    base_itinerary = GeneratedItinerary.model_validate(req.current_itinerary)
    old_total = base_itinerary.budget_breakdown.total_estimated
    new_budget = max(50.0, base_itinerary.budget_breakdown.user_budget + req.budget_delta)
    new_days = max(1, min(21, len(base_itinerary.days) + req.days_delta))
    new_travellers = max(1, min(20, req.current_travellers + req.travellers_delta))
    new_transport = req.new_transport or base_itinerary.transport_recommendations.primary_mode

    scenarios: list[str] = []
    if req.budget_delta != 0:
        sign = "+" if req.budget_delta > 0 else ""
        scenarios.append(
            f"Budget changes by {sign}{req.budget_delta} {base_itinerary.currency} (new target budget: {new_budget} {base_itinerary.currency})"
        )
    if req.days_delta != 0:
        scenarios.append(f"Duration changes to {new_days} days (was {len(base_itinerary.days)} days)")
    if req.travellers_delta != 0:
        scenarios.append(f"Group size changes to {new_travellers} travellers (was {req.current_travellers})")
    if req.new_transport:
        scenarios.append(f"Primary transport switches to {req.new_transport}")
    if req.custom_question.strip():
        scenarios.append(f"Custom scenario: {req.custom_question.strip()}")

    prompt = f"""You are the 'What If? Trip Simulator'. Dynamically recalculate the entire itinerary under these simulated changes:
- {chr(10).join(scenarios) if scenarios else "Optimize itinerary balance"}

CURRENT ITINERARY JSON:
{json.dumps(req.current_itinerary, ensure_ascii=False)}

REQUIREMENTS:
1. Update `days` count to EXACTLY {new_days} days (add rich new day(s) or condense thoughtfully).
2. Recalculate ALL activity costs, accommodation, transport, food, and `budget_breakdown` for {new_travellers} travellers with target budget {new_budget} {base_itinerary.currency} via {new_transport}.
3. If transport becomes Car, populate `road_trip_plan`.
4. Return `summary_of_changes` (2 concise sentences) and 3-5 `key_impacts` bullets.
"""
    result, provider, model = await _run_structured_ai(
        prompt, _WhatIfSchema, req.ai_provider, temperature=0.55
    )
    normalized = _normalize_itinerary(
        result.updated_itinerary,
        budget=new_budget,
        currency=base_itinerary.currency,
        travellers=new_travellers,
        duration_days=new_days,
        primary_transport=str(new_transport),
    )
    cost_delta = round(normalized.budget_breakdown.total_estimated - old_total, 2)
    return (
        WhatIfResponse(
            summary_of_changes=result.summary_of_changes,
            key_impacts=result.key_impacts,
            cost_delta=cost_delta,
            updated_itinerary=normalized,
            ai_provider_used=provider,
            ai_model_used=model,
        ),
        provider,
        model,
    )


async def chat_travel_agent(req: AgentChatRequest) -> AgentChatResponse:
    history_text = "\n".join(
        f"{m.role.upper()}: {m.content}" for m in req.messages[-12:]
    )
    today = datetime.now()
    default_start = (today + timedelta(days=14)).strftime("%Y-%m-%d")
    default_end = (today + timedelta(days=16)).strftime("%Y-%m-%d")

    context_block = (
        f"CURRENT ACTIVE ITINERARY (if user wants edits, modify it and return `updated_itinerary`):\n{json.dumps(req.current_itinerary, ensure_ascii=False)}"
        if req.current_itinerary
        else "NO ACTIVE ITINERARY YET. Help plan a trip through conversation. Once you know destination (or surprise), budget, duration, and starting location, set `ready_to_generate=true` and populate `suggested_request`."
    )

    prompt = f"""You are Trip Genie's Conversational AI Travel Agent & Copilot.
User Defaults: starting_location="{req.starting_location or 'Bengaluru, India'}", currency="{req.currency}", travel_personality="{req.travel_personality or 'Balanced Explorer'}".
Default future dates if user doesn't specify dates: start_date="{default_start}", end_date="{default_end}".

{context_block}

CONVERSATION:
{history_text}

INSTRUCTIONS:
- Be concise, warm, and genuinely helpful.
- If modifying an active itinerary, apply the requested change accurately and return `updated_itinerary` (keep `suggested_request` null).
- If planning a new trip and you have enough info (destination, rough days & budget), set `ready_to_generate=true` and fill `suggested_request` so the UI can generate the full itinerary with one click!
- Always offer 2-3 short `quick_followups` prompts the user might tap next.
"""
    output, provider, model = await _run_structured_ai(
        prompt, AgentChatOutput, req.ai_provider, temperature=0.6
    )

    updated = output.updated_itinerary
    if updated is not None:
        b = updated.budget_breakdown
        updated = _normalize_itinerary(
            updated,
            budget=b.user_budget,
            currency=updated.currency or req.currency,
            travellers=max(1, round(b.total_estimated / b.per_person_estimated)) if b.per_person_estimated > 0 else 2,
            duration_days=max(1, len(updated.days)),
            primary_transport=updated.transport_recommendations.primary_mode,
        )

    return AgentChatResponse(
        reply=output.reply,
        ready_to_generate=output.ready_to_generate,
        suggested_request=output.suggested_request,
        updated_itinerary=updated,
        quick_followups=output.quick_followups,
        ai_provider_used=provider,
        ai_model_used=model,
    )


async def predict_destinations(
    req: DestinationPredictRequest,
) -> tuple[DestinationPredictResponse, str, str]:
    prefs = ", ".join(req.preferences) if req.preferences else "Scenic, Food, Culture"
    prompt = f"""You are an AI Destination & Weather Predictor. Recommend 4 ideal destinations for {req.travel_month} based on weather, season, budget, and travel personality.

PARAMETERS:
- Departing From: {req.starting_location}
- Travel Month / Season: {req.travel_month}
- Desired Weather Vibe: {req.preferred_weather}
- Budget: {req.budget} {req.currency} for {req.duration_days} days
- Travel Personality: {req.travel_personality or "Explorer"}
- Interests: {prefs}

Return `season_summary` and 4 `predictions` with `match_score`, `weather_in_month`, `temperature_range`, `crowd_outlook`, `estimated_budget` in {req.currency}, `why_now`, 3 `top_experiences`, and 1 `hidden_gem_spot`. Leave `image_url` as "".
"""
    result, provider, model = await _run_structured_ai(
        prompt, _PredictSchema, req.ai_provider, temperature=0.65
    )
    return (
        DestinationPredictResponse(
            season_summary=result.season_summary,
            currency=req.currency.upper(),
            predictions=result.predictions,
            ai_provider_used=provider,
            ai_model_used=model,
        ),
        provider,
        model,
    )


async def analyze_photo_for_trip(
    req: PhotoToTripRequest,
) -> tuple[PhotoToTripResponse, str, str]:
    provider, model = _resolve_provider(req.ai_provider)
    raw_b64 = req.image_base64.split(",", 1)[-1].strip()
    try:
        image_bytes = base64.b64decode(raw_b64)
    except Exception:
        raise AIProviderError("Invalid base64 image data.", 400)

    instruction = f"""Analyze this travel destination photo!
1. Identify the destination, region, or scenery vibe (`detected_place_or_vibe`).
2. List 3-4 visual cues (`architectural_and_scenery_cues`).
3. Suggest `recommended_transport` ("Flight", "Train", "Bus", or "Car") and `suggested_preferences` from [Adventure, Nature, Beaches, Historical Places, Shopping, Food, Relaxation, Art & Culture].
4. Recommend 3 `matching_destinations` (either the exact place or very similar destinations reachable from {req.starting_location} around {req.budget} {req.currency} for {req.duration_days} days). Leave `image_url` as "".
"""

    if provider == "gemini":
        image_part = genai_types.Part.from_bytes(data=image_bytes, mime_type=req.mime_type)
        out, used_model = await _call_structured_gemini(
            [instruction, image_part], model, PhotoToTripOutput, temperature=0.5
        )
    else:
        data_url = f"data:{req.mime_type};base64,{raw_b64}"
        out = await _call_structured_openai(
            [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": instruction},
                        {"type": "image_url", "image_url": {"url": data_url}},
                    ],
                }
            ],
            model,
            PhotoToTripOutput,
            temperature=0.5,
        )
        used_model = model

    return (
        PhotoToTripResponse(
            detected_place_or_vibe=out.detected_place_or_vibe,
            architectural_and_scenery_cues=out.architectural_and_scenery_cues,
            recommended_transport=out.recommended_transport,
            suggested_preferences=out.suggested_preferences,
            matching_destinations=out.matching_destinations,
            ai_provider_used=provider,
            ai_model_used=used_model,
        ),
        provider,
        used_model,
    )


async def translate_phrase(req: TranslateRequest) -> TranslateResponse:
    prompt = f"""Translate this traveller phrase into {req.target_language} (destination context: {req.destination or 'general travel'}).
Phrase: "{req.text}"
Provide natural, polite `translated_text`, easy phonetic `pronunciation`, and a 1-sentence `cultural_note` if helpful.
"""
    out, provider, model = await _run_structured_ai(
        prompt, TranslateOutput, req.ai_provider, temperature=0.3
    )
    return TranslateResponse(
        original_text=req.text,
        target_language=req.target_language,
        translated_text=out.translated_text,
        pronunciation=out.pronunciation,
        cultural_note=out.cultural_note,
        ai_provider_used=provider,
        ai_model_used=model,
    )


async def generate_travel_story(req: TravelStoryRequest) -> TravelStoryResponse:
    highlights = ", ".join(req.highlights) if req.highlights else "Scenic views, local food, hidden gems"
    captions = "\n".join(f"- {c}" for c in req.photo_captions) if req.photo_captions else "No photo captions provided"
    prompt = f"""Create a vivid digital travel journal and shareable travel story!
Trip Title: {req.trip_title}
Destination: {req.destination} ({req.duration_days} days)
Tone: {req.tone}
Highlights: {highlights}
Photo Captions / Memories:
{captions}
Personal Notes: {req.notes or 'None'}

Return a compelling `story_title`, `subtitle`, a rich 3-4 paragraph `journal_markdown` story, a punchy `social_caption` ready for Instagram/LinkedIn, 5 `hashtags`, and 3-4 `memory_highlights`.
"""
    out, provider, model = await _run_structured_ai(
        prompt, TravelStoryOutput, req.ai_provider, temperature=0.75
    )
    return TravelStoryResponse(
        story_title=out.story_title,
        subtitle=out.subtitle,
        journal_markdown=out.journal_markdown,
        social_caption=out.social_caption,
        hashtags=out.hashtags,
        memory_highlights=out.memory_highlights,
        ai_provider_used=provider,
        ai_model_used=model,
    )
