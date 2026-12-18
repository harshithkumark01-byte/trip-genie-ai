import math
from datetime import datetime
from typing import Optional
import httpx

from app.schemas import (
    CarbonEstimate,
    CarbonModeComparison,
    Coordinates,
    GeneratedItinerary,
    NearbyPlaceItem,
    NearbySearchResponse,
    RiskAdvisory,
    RiskAlertItem,
    RoadStopItem,
    RoadTripCalcRequest,
    RoadTripCalcResponse,
    TripHealthReport,
    TripHealthWarning,
    WeatherRiskResponse,
)

HEADERS = {"User-Agent": "TripGenieAI/2.0 (https://tripgenie.local)"}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance in kilometers between two WGS84 coordinates."""
    r = 6371.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


async def geocode_place(query: str) -> Optional[Coordinates]:
    """Geocode a city or place using Open-Meteo Geocoding API (no key required)."""
    clean = query.split(",")[0].strip()
    if not clean:
        return None
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.get(
                "https://geocoding-api.open-meteo.com/v1/search",
                params={"name": clean, "count": 1, "language": "en", "format": "json"},
                headers=HEADERS,
            )
            if resp.status_code == 200:
                results = resp.json().get("results") or []
                if results:
                    return Coordinates(
                        latitude=float(results[0]["latitude"]),
                        longitude=float(results[0]["longitude"]),
                    )
    except Exception:
        pass
    return None


async def fetch_weather_risk(
    destination: str,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
) -> WeatherRiskResponse:
    """Check real-time weather forecast and generate travel risk alerts via Open-Meteo."""
    coords = (
        Coordinates(latitude=lat, longitude=lng)
        if lat is not None and lng is not None and (lat != 0 or lng != 0)
        else await geocode_place(destination)
    )
    if coords is None:
        coords = Coordinates(latitude=12.9716, longitude=77.5946)

    temp_min = 19.0
    temp_max = 28.0
    precip_prob = 15
    wind_kmh = 14.0
    source = "smart-baseline"

    try:
        async with httpx.AsyncClient(timeout=7.0) as client:
            resp = await client.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": coords.latitude,
                    "longitude": coords.longitude,
                    "daily": "temperature_2m_max,temperature_2m_min,precipitation_probability_max,windspeed_10m_max",
                    "timezone": "auto",
                    "forecast_days": 5,
                },
                headers=HEADERS,
            )
            if resp.status_code == 200:
                daily = resp.json().get("daily", {})
                tmax = daily.get("temperature_2m_max") or []
                tmin = daily.get("temperature_2m_min") or []
                pprob = daily.get("precipitation_probability_max") or []
                winds = daily.get("windspeed_10m_max") or []
                if tmax and tmin:
                    temp_max = round(max(tmax), 1)
                    temp_min = round(min(tmin), 1)
                    precip_prob = int(max(pprob)) if pprob else 10
                    wind_kmh = round(max(winds), 1) if winds else 12.0
                    source = "open-meteo-live"
    except Exception:
        pass

    alerts: list[RiskAlertItem] = []
    safer_alts: list[str] = []
    safety_score = 94
    overall_risk = "low"

    if precip_prob >= 70:
        alerts.append(
            RiskAlertItem(
                category="Rainfall",
                severity="high",
                title="Heavy Rainfall Expected",
                detail=f"Up to {precip_prob}% chance of heavy rain in {destination}. Outdoor viewpoints and hill roads may be slippery.",
                alternative_suggestion="Prioritize indoor museums, covered markets, heritage cafes, and buffer extra transit time.",
            )
        )
        safer_alts.append("Schedule morning outdoor visits and reserve afternoons for indoor cultural spots.")
        safety_score -= 18
        overall_risk = "high"
    elif precip_prob >= 45:
        alerts.append(
            RiskAlertItem(
                category="Weather",
                severity="moderate",
                title="Moderate Showers Possible",
                detail=f"Precipitation probability around {precip_prob}% over the forecast window.",
                alternative_suggestion="Carry a compact umbrella or rain shell and keep flexible indoor backups.",
            )
        )
        safety_score -= 8
        overall_risk = "moderate"

    if temp_max >= 38.0:
        alerts.append(
            RiskAlertItem(
                category="Temperature",
                severity="high",
                title="Extreme Heat Advisory",
                detail=f"Daytime highs may reach {temp_max}°C. Midday outdoor walking can cause heat fatigue.",
                alternative_suggestion="Explore outdoor landmarks before 10:00 AM or after 5:00 PM; stay hydrated.",
            )
        )
        safer_alts.append("Consider hill stations or coastal destinations if travelling with kids or seniors.")
        safety_score -= 15
        overall_risk = "high" if overall_risk != "high" else overall_risk
    elif temp_min <= 2.0:
        alerts.append(
            RiskAlertItem(
                category="Temperature",
                severity="moderate",
                title="Cold Weather & Frost Alert",
                detail=f"Night/early morning lows around {temp_min}°C.",
                alternative_suggestion="Pack thermal layers and verify mountain road conditions before early departures.",
            )
        )
        safety_score -= 10
        if overall_risk == "low":
            overall_risk = "moderate"

    if wind_kmh >= 45.0:
        alerts.append(
            RiskAlertItem(
                category="Advisory",
                severity="moderate",
                title="Strong Gusty Winds",
                detail=f"Peak winds forecasted around {wind_kmh} km/h — coastal ferries or cable cars may face delays.",
                alternative_suggestion="Confirm boat/cable-car timings the evening before.",
            )
        )
        safety_score -= 8
        if overall_risk == "low":
            overall_risk = "moderate"

    if not alerts:
        alerts.append(
            RiskAlertItem(
                category="Weather",
                severity="low",
                title="Favorable Travel Conditions",
                detail=f"Comfortable temperatures ({temp_min}°C to {temp_max}°C) with low rain risk ({precip_prob}%).",
                alternative_suggestion="Great window for walking tours, scenic drives, and outdoor dining.",
            )
        )

    rainfall_text = (
        f"High rain risk ({precip_prob}%)"
        if precip_prob >= 65
        else f"Moderate rain chance ({precip_prob}%)"
        if precip_prob >= 35
        else f"Low rain risk ({precip_prob}%)"
    )
    summary = f"{temp_min}°C – {temp_max}°C • {rainfall_text} • Max wind {wind_kmh} km/h"

    advisory = RiskAdvisory(
        overall_risk_level=overall_risk,
        safety_score=max(40, safety_score),
        temperature_summary=f"{temp_min}°C to {temp_max}°C",
        rainfall_risk=rainfall_text,
        road_and_travel_advisory=(
            "Check local highway updates before night driving in hilly terrain."
            if overall_risk != "low"
            else "Roads and standard local transit operating normally."
        ),
        alerts=alerts,
        safer_alternatives=safer_alts,
    )

    return WeatherRiskResponse(
        destination=destination,
        coordinates=coords,
        source=source,
        temperature_min_c=temp_min,
        temperature_max_c=temp_max,
        precipitation_probability=precip_prob,
        wind_speed_kmh=wind_kmh,
        weather_summary=summary,
        risk_advisory=advisory,
    )


OVERPASS_CATEGORY_FILTERS: dict[str, tuple[str, str]] = {
    "attractions": ('node["tourism"~"attraction|museum|viewpoint|gallery"]', "Attraction"),
    "restaurants": ('node["amenity"="restaurant"]', "Restaurant"),
    "cafes": ('node["amenity"="cafe"]', "Cafe"),
    "hospitals": ('node["amenity"~"hospital|clinic"]', "Hospital / Clinic"),
    "shopping": ('node["shop"~"mall|department_store|souvenir|clothes"]', "Shopping"),
    "fuel": ('node["amenity"="fuel"]', "Fuel Station"),
    "atm": ('node["amenity"~"atm|bank"]', "ATM / Bank"),
    "ev_charging": ('node["amenity"="charging_station"]', "EV Charging"),
}


async def search_nearby_places(
    lat: float,
    lng: float,
    category: str = "attractions",
    radius_m: int = 3500,
) -> NearbySearchResponse:
    """Query nearby POIs around (lat, lng) using OpenStreetMap Overpass API with curated fallback."""
    norm_cat = category.lower().strip()
    osm_filter, label = OVERPASS_CATEGORY_FILTERS.get(
        norm_cat, OVERPASS_CATEGORY_FILTERS["attractions"]
    )
    places: list[NearbyPlaceItem] = []
    source = "openstreetmap-overpass"

    query = f"""
    [out:json][timeout:6];
    (
      {osm_filter}(around:{radius_m},{lat},{lng});
    );
    out body 18;
    """
    try:
        async with httpx.AsyncClient(timeout=7.0) as client:
            resp = await client.post(
                "https://overpass-api.de/api/interpreter",
                data={"data": query},
                headers=HEADERS,
            )
            if resp.status_code == 200:
                elements = resp.json().get("elements", [])
                seen: set[str] = set()
                for el in elements:
                    tags = el.get("tags", {})
                    name = tags.get("name")
                    if not name or name in seen:
                        continue
                    seen.add(name)
                    plat = float(el.get("lat", lat))
                    plng = float(el.get("lon", lng))
                    dist = haversine_km(lat, lng, plat, plng)
                    addr_parts = [
                        tags.get("addr:street", ""),
                        tags.get("addr:suburb", ""),
                        tags.get("addr:city", ""),
                    ]
                    address = ", ".join(p for p in addr_parts if p)
                    tag_note = (
                        tags.get("cuisine")
                        or tags.get("opening_hours")
                        or tags.get("operator")
                        or label
                    )
                    places.append(
                        NearbyPlaceItem(
                            name=name,
                            category=norm_cat,
                            latitude=plat,
                            longitude=plng,
                            distance_km=dist,
                            address=address or "Nearby area",
                            tag_note=str(tag_note)[:60],
                        )
                    )
                places.sort(key=lambda p: p.distance_km)
                places = places[:10]
    except Exception:
        pass

    if not places:
        source = "smart-nearby-estimate"
        offsets = [
            (0.0045, 0.0055, "Central", "Open 24/7 or daily"),
            (-0.006, 0.004, "Main Avenue", "Popular nearby option"),
            (0.007, -0.005, "Old Quarter", "Highly rated local spot"),
            (-0.003, -0.008, "Station Road", "Easy access"),
        ]
        for idx, (dlat, dlng, area, note) in enumerate(offsets, start=1):
            plat = round(lat + dlat, 5)
            plng = round(lng + dlng, 5)
            places.append(
                NearbyPlaceItem(
                    name=f"{area} {label} #{idx}",
                    category=norm_cat,
                    latitude=plat,
                    longitude=plng,
                    distance_km=haversine_km(lat, lng, plat, plng),
                    address=f"{area} District",
                    tag_note=note,
                )
            )

    return NearbySearchResponse(
        center=Coordinates(latitude=lat, longitude=lng),
        category=norm_cat,
        source=source,
        places=places,
    )


async def enrich_stay_contacts(itinerary: GeneratedItinerary) -> GeneratedItinerary:
    """Enrich accommodation suggestions with real contact phone/email/website from OpenStreetMap when available."""
    if not itinerary.accommodation_suggestions:
        return itinerary

    lat = itinerary.destination_coordinates.latitude
    lng = itinerary.destination_coordinates.longitude
    if lat == 0 and lng == 0:
        return itinerary

    query = f"""
    [out:json][timeout:6];
    (
      node["tourism"~"hotel|guest_house|hostel|apartment|chalet|resort"](around:12000,{lat},{lng});
      way["tourism"~"hotel|guest_house|hostel|apartment|chalet|resort"](around:12000,{lat},{lng});
    );
    out center 40;
    """
    osm_stays: list[dict[str, str]] = []
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.post(
                "https://overpass-api.de/api/interpreter",
                data={"data": query},
                headers=HEADERS,
            )
            if resp.status_code == 200:
                for el in resp.json().get("elements", []):
                    tags = el.get("tags", {})
                    name = (tags.get("name") or "").strip()
                    phone = (tags.get("contact:phone") or tags.get("phone") or "").strip()
                    email = (tags.get("contact:email") or tags.get("email") or "").strip()
                    website = (tags.get("contact:website") or tags.get("website") or "").strip()
                    if name and (phone or email or website):
                        osm_stays.append(
                            {
                                "name": name.lower(),
                                "phone": phone,
                                "email": email,
                                "website": website,
                            }
                        )
    except Exception:
        pass

    for stay in itinerary.accommodation_suggestions:
        target = (stay.stay_name or "").lower().strip()
        if target and osm_stays:
            target_tokens = {w for w in target.split() if len(w) > 3}
            best = None
            for cand in osm_stays:
                if target in cand["name"] or cand["name"] in target:
                    best = cand
                    break
                if target_tokens and any(tok in cand["name"] for tok in target_tokens):
                    best = cand
                    break
            if best:
                if not stay.contact_phone and best["phone"]:
                    stay.contact_phone = best["phone"]
                if not stay.contact_email and best["email"]:
                    stay.contact_email = best["email"]
                if not stay.website_url and best["website"]:
                    stay.website_url = best["website"]

        if not stay.booking_note:
            stay.booking_note = (
                "Standard check-in ~12:00 PM–2:00 PM; verify direct host/front-desk availability via Google or official listing."
            )

    return itinerary


def compute_trip_health(itinerary: GeneratedItinerary) -> TripHealthReport:
    """Audit an itinerary for unrealistic pacing, long zig-zags, missing meals, or budget mismatches."""
    warnings: list[TripHealthWarning] = []
    score = 100

    for day in itinerary.days:
        count = len(day.activities)
        if count > 8:
            score -= 12
            warnings.append(
                TripHealthWarning(
                    day_number=day.day_number,
                    severity="warning",
                    title=f"Day {day.day_number} looks over-packed ({count} stops)",
                    detail="Fitting more than 8 stops in a single day leaves very little buffer for traffic or queues.",
                    suggested_fix="Trim 1-2 lower-priority stops or shift an afternoon visit to another day.",
                )
            )
        elif count < 3:
            score -= 4
            warnings.append(
                TripHealthWarning(
                    day_number=day.day_number,
                    severity="info",
                    title=f"Day {day.day_number} has light scheduling ({count} stops)",
                    detail="You have ample free time on this day for spontaneous exploring or rest.",
                    suggested_fix="Add a local cafe or hidden gem if you prefer a fuller day.",
                )
            )

        # Check intra-day zig-zag distances
        prev_act = None
        for act in day.activities:
            if prev_act and (act.latitude != 0 or act.longitude != 0) and (prev_act.latitude != 0 or prev_act.longitude != 0):
                dist = haversine_km(prev_act.latitude, prev_act.longitude, act.latitude, act.longitude)
                if dist > 45.0:
                    score -= 10
                    warnings.append(
                        TripHealthWarning(
                            day_number=day.day_number,
                            severity="warning",
                            title=f"Long hop on Day {day.day_number}: {prev_act.name} → {act.name} ({dist:.0f} km)",
                            detail="Travelling over 45 km between consecutive stops within one day can eat up 2+ hours.",
                            suggested_fix="Group nearby attractions together or swap one stop for a closer neighborhood spot.",
                        )
                    )
            prev_act = act

        has_food = any(a.category == "food" for a in day.activities)
        if not has_food and count > 0:
            score -= 5
            warnings.append(
                TripHealthWarning(
                    day_number=day.day_number,
                    severity="info",
                    title=f"No meal stops scheduled on Day {day.day_number}",
                    detail="Adding lunch/dinner breaks keeps energy steady and budget accurate.",
                    suggested_fix="Ask AI Copilot to add local dining recommendations.",
                )
            )

    b = itinerary.budget_breakdown
    if not b.within_budget and b.user_budget > 0:
        over_pct = ((b.total_estimated - b.user_budget) / b.user_budget) * 100
        if over_pct > 20:
            score -= 15
            warnings.append(
                TripHealthWarning(
                    day_number=1,
                    severity="high",
                    title=f"Budget overrun of {over_pct:.0f}%",
                    detail=f"Estimated total ({b.currency} {b.total_estimated:,.0f}) significantly exceeds your target ({b.currency} {b.user_budget:,.0f}).",
                    suggested_fix="Use AI Travel Negotiator or 'Optimize with AI' to bring costs back in range.",
                )
            )
        else:
            score -= 7
            warnings.append(
                TripHealthWarning(
                    day_number=1,
                    severity="warning",
                    title=f"Slightly over budget (+{over_pct:.0f}%)",
                    detail="Minor adjustments to dining or stay tier will bring this within your target.",
                    suggested_fix="Review affordable alternatives in the Budget tab.",
                )
            )

    score = max(35, min(100, score))
    if score >= 85:
        status = "Optimal & Realistic"
        summary = "Your pacing, neighborhood grouping, meal breaks, and budget alignment look well-balanced."
    elif score >= 68:
        status = "Needs Minor Tweaks"
        summary = "Overall feasible itinerary with a few pacing or budget items worth smoothing out."
    else:
        status = "Overloaded / Risky"
        summary = "Several schedule or budget stress points detected. Consider trimming stops or optimizing costs."

    if not warnings:
        warnings.append(
            TripHealthWarning(
                day_number=1,
                severity="info",
                title="All pacing & transit checks passed",
                detail="Every day has realistic stop counts, compact routing, and balanced breaks.",
                suggested_fix="You're ready to travel!",
            )
        )

    return TripHealthReport(score=score, status=status, summary=summary, warnings=warnings)


def compute_carbon_footprint(
    itinerary: GeneratedItinerary,
    travellers: int,
    primary_mode: str,
    distance_km_override: Optional[float] = None,
) -> CarbonEstimate:
    """Estimate round-trip + local travel carbon footprint across transport modes."""
    # Estimate one-way distance from road_trip_plan or default 600km regional / 1800km flight
    if distance_km_override and distance_km_override > 0:
        total_km = distance_km_override
    elif itinerary.road_trip_plan and itinerary.road_trip_plan.total_distance_km > 0:
        total_km = itinerary.road_trip_plan.total_distance_km
    else:
        mode_lower = primary_mode.lower()
        total_km = 2400.0 if "flight" in mode_lower else 700.0 if "train" in mode_lower else 480.0

    # Emissions in kg CO2e per passenger-km (DEFRA/EEA standard averages)
    factors = {
        "Flight": 0.155,
        "Car (Petrol/Diesel)": 0.17 / max(1, min(travellers, 4)),
        "EV Car": 0.045 / max(1, min(travellers, 4)),
        "Bus": 0.032,
        "Train": 0.028,
    }

    mode_key = "Flight"
    ml = primary_mode.lower()
    if "train" in ml:
        mode_key = "Train"
    elif "bus" in ml:
        mode_key = "Bus"
    elif "ev" in ml or "electric" in ml:
        mode_key = "EV Car"
    elif "car" in ml or "road" in ml:
        mode_key = "Car (Petrol/Diesel)"

    per_person = round(total_km * factors[mode_key], 1)
    total_kg = round(per_person * max(1, travellers), 1)
    comparisons = [
        CarbonModeComparison(mode=m, kg_co2=round(total_km * f * max(1, travellers), 1))
        for m, f in factors.items()
    ]
    rating = "Low Impact" if per_person < 60 else "Moderate Impact" if per_person < 220 else "High Impact"
    eco_tips = [
        "Use public transit, metro passes, or walking loops within city neighborhoods.",
        "Carry a reusable water bottle and avoid single-use plastics during day excursions.",
        "Support locally owned stays and farm-to-table restaurants to lower supply-chain footprint.",
    ]
    if mode_key == "Flight":
        eco_tips.insert(0, "For routes under 600 km, taking a train cuts transport emissions by up to 80%.")

    return CarbonEstimate(
        total_kg_co2=total_kg,
        per_person_kg_co2=per_person,
        rating=rating,
        mode_comparison=comparisons,
        eco_tips=eco_tips,
    )


async def calculate_road_trip_metrics(req: RoadTripCalcRequest) -> RoadTripCalcResponse:
    """Compute multi-stop road distance, fuel cost, tolls, EV stops, rest stops, and roadside help."""
    coords_list: list[tuple[str, Coordinates]] = []
    for wp in req.waypoints:
        c = await geocode_place(wp)
        if c:
            coords_list.append((wp, c))

    total_km = req.estimated_distance_km or 0.0
    if total_km <= 0:
        if len(coords_list) >= 2:
            straight = 0.0
            for i in range(len(coords_list) - 1):
                c1, c2 = coords_list[i][1], coords_list[i + 1][1]
                straight += haversine_km(c1.latitude, c1.longitude, c2.latitude, c2.longitude)
            # Road winding factor ~1.22x straight-line distance
            total_km = round(max(40.0, straight * 1.22), 1)
        else:
            total_km = round(max(120.0, (len(req.waypoints) - 1) * 180.0), 1)

    avg_speed = 55.0 if req.vehicle_type.lower() in ("bike", "motorcycle") else 62.0
    drive_hours = round(total_km / avg_speed, 1)

    if req.is_ev:
        # Assume mileage_km_per_liter holds km per full charge or kWh efficiency (~6 km/kWh)
        kwh_needed = total_km / max(4.0, min(req.mileage_km_per_liter, 12.0))
        fuel_cost = round(kwh_needed * (req.fuel_price_per_unit if req.fuel_price_per_unit > 0 else 18.0), 2)
        ev_stops = max(1, int(total_km // 220))
        co2 = round(total_km * 0.045, 1)
    else:
        liters = total_km / max(1.0, req.mileage_km_per_liter)
        fuel_cost = round(liters * req.fuel_price_per_unit, 2)
        ev_stops = 0
        co2 = round(total_km * 0.165, 1)

    # Toll estimate scaled sensibly by currency & distance
    toll_rate_per_km = 1.65 if req.currency.upper() == "INR" else 0.06
    toll_cost = round(total_km * toll_rate_per_km, 2)
    total_cost = round(fuel_cost + toll_cost, 2)
    per_person = round(total_cost / max(1, req.travellers), 2)
    rest_stops_count = max(1, int(total_km // 140))

    suggested_stops: list[RoadStopItem] = []
    if len(coords_list) >= 2:
        cum_km = 0.0
        for i in range(len(coords_list) - 1):
            name_a, ca = coords_list[i]
            name_b, cb = coords_list[i + 1]
            leg_km = haversine_km(ca.latitude, ca.longitude, cb.latitude, cb.longitude) * 1.22
            mid_lat = round((ca.latitude + cb.latitude) / 2, 5)
            mid_lng = round((ca.longitude + cb.longitude) / 2, 5)
            mid_km = round(cum_km + leg_km * 0.5, 1)
            suggested_stops.append(
                RoadStopItem(
                    name=f"Highway Plaza & Dining ({name_a.split(',')[0]} → {name_b.split(',')[0]})",
                    stop_type="EV Charger" if req.is_ev else "Highway Restaurant",
                    distance_from_start_km=mid_km,
                    eta_note=f"~{round(mid_km / avg_speed, 1)} hrs from start",
                    highlight="Clean restrooms, local highway food court, fuel & EV fast-charge bays",
                    latitude=mid_lat,
                    longitude=mid_lng,
                )
            )
            cum_km += leg_km

    assistance = (
        [
            "NHAI Highway Helpline: 1033 (24x7 India)",
            "Emergency Services: 112",
            "Verify spare tire, tow hook, and FASTag balance before departure",
        ]
        if req.currency.upper() == "INR"
        else [
            "Emergency Roadside Assistance: Dial local emergency (911 / 112 / 999)",
            "Save offline maps for mountain or low-signal highway stretches",
        ]
    )

    return RoadTripCalcResponse(
        waypoints=req.waypoints,
        total_distance_km=total_km,
        estimated_drive_hours=drive_hours,
        estimated_fuel_cost=fuel_cost,
        estimated_toll_cost=toll_cost,
        total_road_cost=total_cost,
        per_person_road_cost=per_person,
        currency=req.currency.upper(),
        vehicle_type=req.vehicle_type,
        is_ev=req.is_ev,
        recommended_rest_stops_count=rest_stops_count,
        ev_charging_stops_needed=ev_stops,
        co2_kg_estimate=co2,
        roadside_assistance_numbers=assistance,
        suggested_stops=suggested_stops,
    )


def get_discovery_feeds(home_city: str = "", personality: str = "") -> dict:
    """Return curated, season-aware dashboard discovery sections."""
    month_name = datetime.now().strftime("%B")
    return {
        "current_month": month_name,
        "home_city": home_city or "Bengaluru, India",
        "personality": personality or "Explorer",
        "popular": [
            {
                "name": "Kyoto, Japan",
                "tag": "Culture & Temples",
                "avg_budget": "$1,400 • 5 Days",
                "weather": "14°C • Crisp",
                "image": "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "Coorg, Karnataka",
                "tag": "Coffee Estates & Mist",
                "avg_budget": "₹6,500 • 2 Days",
                "weather": "21°C • Misty",
                "image": "https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "Amalfi Coast, Italy",
                "tag": "Coastal Views",
                "avg_budget": "€1,600 • 4 Days",
                "weather": "22°C • Sunny",
                "image": "https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "Goa, India",
                "tag": "Beaches & Heritage",
                "avg_budget": "₹12,000 • 3 Days",
                "weather": "28°C • Breezy",
                "image": "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=900&q=80",
            },
        ],
        "trending": [
            {
                "name": "Chikmagalur, India",
                "tag": "Hidden Peaks & Coffee",
                "avg_budget": "₹5,500 • 2 Days",
                "trend": "+42% searches",
                "image": "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "Da Nang & Hoi An, Vietnam",
                "tag": "Value & Lantern Towns",
                "avg_budget": "$750 • 5 Days",
                "trend": "+38% searches",
                "image": "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=900&q=80",
            },
            {
                "name": "Tbilisi, Georgia",
                "tag": "Mountains & Old Town",
                "avg_budget": "$900 • 5 Days",
                "trend": "+31% searches",
                "image": "https://images.unsplash.com/photo-1565008576549-57569a49371d?auto=format&fit=crop&w=900&q=80",
            },
        ],
        "weekend_getaways": [
            {
                "name": "Mysuru & Kabini, India",
                "drive": "3.5 hrs drive",
                "budget": "₹4,800",
                "highlight": "Palaces, river safari & heritage dosas",
            },
            {
                "name": "Pondicherry, India",
                "drive": "5.5 hrs drive",
                "budget": "₹6,000",
                "highlight": "French Quarter cafes & Promenade sunrise",
            },
            {
                "name": "Sakleshpur, India",
                "drive": "4 hrs drive",
                "budget": "₹4,500",
                "highlight": "Starfort, misty rail trek & homestays",
            },
            {
                "name": "Ooty & Coonoor, India",
                "drive": "6 hrs drive",
                "budget": "₹6,800",
                "highlight": "Nilgiri toy train & tea gardens",
            },
        ],
        "weather_picks": [
            {
                "name": "Udaipur, Rajasthan",
                "season_note": f"Ideal in {month_name}: 16°C–25°C golden lake sunsets",
                "badge": "Best Weather Now",
            },
            {
                "name": "Kochi & Alleppey, Kerala",
                "season_note": "Calm backwaters, lush palms & cool evenings",
                "badge": "Clear Skies",
            },
            {
                "name": "Chiang Mai, Thailand",
                "season_note": "Cool dry season, lantern markets & mountain cafes",
                "badge": "Peak Dry Season",
            },
        ],
        "budget_friendly": [
            {
                "name": "Hampi, Karnataka",
                "cost": "₹4,200 / 2 Days",
                "style": "UNESCO Ruins & Boulders",
            },
            {
                "name": "Rishikesh, Uttarakhand",
                "cost": "₹5,000 / 3 Days",
                "style": "Riverside Cafes & Rafting",
            },
            {
                "name": "Jaipur, Rajasthan",
                "cost": "₹7,500 / 3 Days",
                "style": "Forts, Bazaars & Heritage",
            },
        ],
        "inspiration": [
            {
                "title": "The Classic Southern Road Loop",
                "route": "Bengaluru → Mysuru → Coorg → Bengaluru",
                "duration": "3 Days • 580 km",
                "tag": "Road Trip Mode",
            },
            {
                "title": "Hidden Temples & Street Food Trail",
                "route": "Kyoto → Nara → Uji",
                "duration": "4 Days • Train",
                "tag": "Food & Hidden Gems",
            },
            {
                "title": "Zero-Stress Solo Coastal Escape",
                "route": "Gokarna → Kumta → Honnavar",
                "duration": "3 Days • Budget",
                "tag": "Solo Traveller",
            },
        ],
    }
