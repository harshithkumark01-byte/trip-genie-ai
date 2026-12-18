from fastapi.testclient import TestClient

from app.main import app
from app.schemas import (
    ActivityItem,
    AffordableAlternative,
    BudgetBreakdown,
    Coordinates,
    DayPlan,
    GeneratedItinerary,
    TransportRecommendation,
    TripGenerateRequest,
)
from app.services.ai_service import _normalize_itinerary

client = TestClient(app)


def test_root_and_health():
    res = client.get("/")
    assert res.status_code == 200
    assert "Trip Genie AI" in res.json()["message"]

    health = client.get("/api/health")
    assert health.status_code == 200
    data = health.json()
    assert data["status"] == "ok"
    assert "services" in data


def test_generate_without_ai_keys_returns_clear_503(monkeypatch):
    monkeypatch.setenv("AI_PROVIDER", "auto")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("OPENAI_API_KEY", "")
    from app.config import get_settings
    get_settings.cache_clear()

    res = client.post(
        "/api/trips/generate",
        json={
            "destination": "Kyoto, Japan",
            "starting_location": "San Francisco, USA",
            "start_date": "2026-05-01",
            "end_date": "2026-05-03",
            "duration_days": 3,
            "budget": 2000,
            "currency": "USD",
            "travellers": 2,
            "preferences": ["Historical Places", "Food"],
            "preferred_transport": "Flight",
        },
    )
    assert res.status_code == 503
    assert "No AI API key" in res.json()["detail"]
    get_settings.cache_clear()


def test_normalize_itinerary_computes_over_budget_accurately():
    req = TripGenerateRequest(
        destination="Paris, France",
        starting_location="London, UK",
        start_date="2026-06-10",
        end_date="2026-06-12",
        duration_days=2,
        budget=1000,
        currency="EUR",
        travellers=2,
        preferences=["Food", "Historical Places"],
        preferred_transport="Train",
    )
    raw = GeneratedItinerary(
        trip_title="Paris Weekend",
        destination="Paris, France",
        destination_country="France",
        destination_overview="Romantic cultural escape.",
        destination_coordinates=Coordinates(latitude=48.8566, longitude=2.3522),
        currency="EUR",
        days=[
            DayPlan(
                day_number=1,
                date="2026-06-10",
                theme="Le Marais & Seine",
                summary="Explore historic streets.",
                daily_estimated_cost=0,
                activities=[
                    ActivityItem(
                        id="d1-a1",
                        name="Cafe de Flore",
                        category="food",
                        meal_type="breakfast",
                        time_slot="08:30 AM - 09:30 AM",
                        description="Classic Parisian breakfast",
                        latitude=48.8540,
                        longitude=2.3326,
                        estimated_cost=45,
                    ),
                    ActivityItem(
                        id="d1-a2",
                        name="Louvre Museum",
                        category="attraction",
                        time_slot="10:00 AM - 01:00 PM",
                        description="World-famous art museum",
                        latitude=48.8606,
                        longitude=2.3376,
                        estimated_cost=44,
                    ),
                ],
            )
        ],
        budget_breakdown=BudgetBreakdown(
            currency="EUR",
            user_budget=1000,
            accommodation=500,
            food=350,
            transport=250,
            activities=150,
            shopping=100,
            miscellaneous=50,
            total_estimated=0,
            affordable_alternatives=[
                AffordableAlternative(
                    category="accommodation",
                    original_plan="Central Boutique Hotel",
                    budget_friendly_swap="Stay in Canal Saint-Martin aparthotel",
                    estimated_savings=180,
                )
            ],
        ),
        transport_recommendations=TransportRecommendation(
            primary_mode="Train",
            intercity_summary="Eurostar London to Paris Gare du Nord",
            estimated_intercity_cost=220,
            local_transit_tips="Use Navigo Easy card for Metro",
            recommended_passes=["Navigo Easy"],
        ),
    )
    normalized = _normalize_itinerary(
        raw,
        budget=req.budget,
        currency=req.currency,
        travellers=req.travellers,
        duration_days=req.duration_days,
        primary_transport=req.preferred_transport,
    )
    assert normalized.days[0].daily_estimated_cost == 89.0
    assert normalized.budget_breakdown.total_estimated == 1400.0
    assert normalized.budget_breakdown.within_budget is False
    assert normalized.budget_breakdown.budget_difference == -400.0
    assert normalized.budget_breakdown.per_person_estimated == 700.0
    assert normalized.trip_health is not None
    assert normalized.trip_health.score < 100
    assert normalized.carbon_estimate is not None
    assert normalized.carbon_estimate.total_kg_co2 > 0


def test_intelligence_discover_and_road_trip_calc():
    discover = client.get("/api/intelligence/discover?home_city=Bengaluru")
    assert discover.status_code == 200
    d_json = discover.json()
    assert "popular" in d_json
    assert "weekend_getaways" in d_json
    assert "weather_picks" in d_json

    road = client.post(
        "/api/intelligence/road-trip-calc",
        json={
            "waypoints": ["Bengaluru", "Mysuru", "Coorg", "Bengaluru"],
            "vehicle_type": "SUV",
            "mileage_km_per_liter": 14.0,
            "fuel_price_per_unit": 102.0,
            "is_ev": False,
            "currency": "INR",
            "estimated_distance_km": 580.0,
            "travellers": 4,
        },
    )
    assert road.status_code == 200
    r_json = road.json()
    assert r_json["total_distance_km"] == 580.0
    assert r_json["estimated_fuel_cost"] > 0
    assert r_json["estimated_toll_cost"] > 0
    assert r_json["per_person_road_cost"] > 0


def test_all_gemini_response_schemas_valid():
    from google import genai
    from google.genai import _transformers as t
    from app.schemas import (
        AgentChatOutput,
        GeneratedItinerary,
        PhotoToTripOutput,
        TranslateOutput,
        TravelStoryOutput,
    )
    from app.services.ai_service import (
        _CompareSchema,
        _PredictSchema,
        _SurpriseGenerationSchema,
        _WhatIfSchema,
    )

    client_genai = genai.Client(api_key="test-key")
    for schema in [
        GeneratedItinerary,
        AgentChatOutput,
        PhotoToTripOutput,
        TranslateOutput,
        TravelStoryOutput,
        _SurpriseGenerationSchema,
        _CompareSchema,
        _PredictSchema,
        _WhatIfSchema,
    ]:
        t.t_schema(client_genai._api_client, schema)


def test_media_proxy_rejects_non_wikimedia_hosts():
    from app.services.media_service import _to_proxied_wikimedia_url

    bad = client.get("/api/media/proxy?url=http://127.0.0.1:8000/secret")
    assert bad.status_code == 400

    bad2 = client.get("/api/media/proxy?url=https://evil.example.com/pic.jpg")
    assert bad2.status_code == 400

    proxied = _to_proxied_wikimedia_url("https://thumb.wikimedia.org/wikipedia/commons/a/a4/Mysore_Palace.jpg")
    assert proxied.startswith("/api/media/proxy?url=")
    assert "thumb.wikimedia.org" in proxied
