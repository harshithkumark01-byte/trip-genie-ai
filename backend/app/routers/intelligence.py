from fastapi import APIRouter, Body, Query

from app.schemas import (
    GeneratedItinerary,
    NearbySearchResponse,
    RoadTripCalcRequest,
    RoadTripCalcResponse,
    TripHealthReport,
    WeatherRiskResponse,
)
from app.services.intelligence_service import (
    calculate_road_trip_metrics,
    compute_trip_health,
    fetch_weather_risk,
    get_discovery_feeds,
    search_nearby_places,
)

router = APIRouter(prefix="/api/intelligence", tags=["intelligence"])


@router.get("/nearby", response_model=NearbySearchResponse)
async def nearby_explorer(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    category: str = Query(default="attractions"),
    radius_m: int = Query(default=3500, ge=300, le=25000),
):
    """Explore nearby attractions, restaurants, cafes, hospitals, shopping, fuel, ATMs, or EV chargers."""
    return await search_nearby_places(lat=lat, lng=lng, category=category, radius_m=radius_m)


@router.get("/weather-risk", response_model=WeatherRiskResponse)
async def weather_risk_detector(
    destination: str = Query(..., min_length=2),
    lat: float | None = Query(default=None),
    lng: float | None = Query(default=None),
):
    """Detect live weather warnings, heavy rainfall, extreme temperatures, and travel advisories."""
    return await fetch_weather_risk(destination=destination, lat=lat, lng=lng)


@router.post("/road-trip-calc", response_model=RoadTripCalcResponse)
async def road_trip_calculator(payload: RoadTripCalcRequest):
    """Calculate distance, fuel/EV cost, tolls, rest stops, and roadside assistance for multi-stop road trips."""
    return await calculate_road_trip_metrics(payload)


@router.post("/health-check", response_model=TripHealthReport)
async def trip_health_check(itinerary: GeneratedItinerary = Body(...)):
    """Audit an itinerary for unrealistic pacing, zig-zags, missing meals, or budget mismatches."""
    return compute_trip_health(itinerary)


@router.get("/discover")
async def dashboard_discovery(
    home_city: str = Query(default=""),
    personality: str = Query(default=""),
):
    """Return curated popular, trending, weekend, weather-based, and budget-friendly destination feeds."""
    return get_discovery_feeds(home_city=home_city, personality=personality)
