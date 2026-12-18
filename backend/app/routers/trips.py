import asyncio
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.schemas import (
    AgentChatRequest,
    AgentChatResponse,
    CompareDestinationsRequest,
    CompareDestinationsResponse,
    DestinationPredictRequest,
    DestinationPredictResponse,
    PhotoToTripRequest,
    PhotoToTripResponse,
    RefineDayRequest,
    SurpriseMeRequest,
    SurpriseMeResponse,
    TranslateRequest,
    TranslateResponse,
    TravelStoryRequest,
    TravelStoryResponse,
    TripGenerateRequest,
    TripGenerateResponse,
    TripSaveRequest,
    TripUpdateRequest,
    WhatIfRequest,
    WhatIfResponse,
)
from app.services.ai_service import (
    AIProviderError,
    analyze_photo_for_trip,
    chat_travel_agent,
    compare_destinations,
    generate_itinerary,
    generate_surprise_trip,
    generate_travel_story,
    predict_destinations,
    refine_itinerary,
    simulate_what_if,
    translate_phrase,
)
from app.services.intelligence_service import enrich_stay_contacts
from app.services.media_service import enrich_itinerary_images, fetch_destination_image
from app.services.supabase_service import (
    AuthenticatedUser,
    create_trip,
    delete_trip,
    get_current_user,
    get_trip,
    list_trips,
    update_trip,
)

router = APIRouter(prefix="/api/trips", tags=["trips"])


@router.post("/generate", response_model=TripGenerateResponse)
async def generate_trip_plan(payload: TripGenerateRequest):
    """Generate a personalized AI itinerary + destination photo."""
    try:
        itinerary, provider_used, model_used = await generate_itinerary(payload)
    except AIProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    cover_image_url, enriched_itinerary = await asyncio.gather(
        fetch_destination_image(payload.destination),
        enrich_itinerary_images(itinerary),
    )
    return TripGenerateResponse(
        itinerary=enriched_itinerary,
        cover_image_url=cover_image_url,
        ai_provider_used=provider_used,
        ai_model_used=model_used,
    )


@router.post("/surprise", response_model=SurpriseMeResponse)
async def surprise_me_trip(payload: SurpriseMeRequest):
    """Automatically select the best destination for the user's budget/transport and build a full itinerary."""
    try:
        result, _, _ = await generate_surprise_trip(payload)
    except AIProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    cover_image_url, enriched_itinerary = await asyncio.gather(
        fetch_destination_image(result.chosen_destination),
        enrich_itinerary_images(result.itinerary),
    )
    result.cover_image_url = cover_image_url
    result.itinerary = enriched_itinerary
    return result


@router.post("/compare", response_model=CompareDestinationsResponse)
async def compare_trip_destinations(payload: CompareDestinationsRequest):
    """Compare up to 3 destinations on budget, distance, weather, crowds, and experience."""
    try:
        result, _, _ = await compare_destinations(payload)
    except AIProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    imgs = await asyncio.gather(
        *(fetch_destination_image(item.destination) for item in result.comparisons),
        return_exceptions=True,
    )
    for item, img in zip(result.comparisons, imgs):
        if isinstance(img, str):
            item.image_url = img
    return result


@router.post("/what-if", response_model=WhatIfResponse)
async def what_if_simulator(payload: WhatIfRequest):
    """Simulate budget, duration, group size, or transport changes on an itinerary."""
    try:
        result, _, _ = await simulate_what_if(payload)
    except AIProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    result.updated_itinerary = await enrich_itinerary_images(result.updated_itinerary)
    return result


@router.post("/agent-chat", response_model=AgentChatResponse)
async def conversational_travel_agent(payload: AgentChatRequest):
    """Plan or edit any part of a trip through conversation with the AI Travel Agent."""
    try:
        res = await chat_travel_agent(payload)
    except AIProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    if res.updated_itinerary is not None:
        res.updated_itinerary = await enrich_itinerary_images(res.updated_itinerary)
    return res


@router.post("/predict-destinations", response_model=DestinationPredictResponse)
async def destination_predictor(payload: DestinationPredictRequest):
    """Predict best destinations based on travel month, weather, personality, and budget."""
    try:
        result, _, _ = await predict_destinations(payload)
    except AIProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    imgs = await asyncio.gather(
        *(fetch_destination_image(item.destination) for item in result.predictions),
        return_exceptions=True,
    )
    for item, img in zip(result.predictions, imgs):
        if isinstance(img, str):
            item.image_url = img
    return result


@router.post("/photo-to-trip", response_model=PhotoToTripResponse)
async def photo_to_trip(payload: PhotoToTripRequest):
    """Upload a destination photo to detect the place/vibe and find similar trips."""
    try:
        result, _, _ = await analyze_photo_for_trip(payload)
    except AIProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    imgs = await asyncio.gather(
        *(fetch_destination_image(item.destination) for item in result.matching_destinations),
        return_exceptions=True,
    )
    for item, img in zip(result.matching_destinations, imgs):
        if isinstance(img, str):
            item.image_url = img
    return result


@router.post("/translate", response_model=TranslateResponse)
async def travel_translator(payload: TranslateRequest):
    """Translate phrases into the destination's local language with pronunciation."""
    try:
        return await translate_phrase(payload)
    except AIProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.post("/story", response_model=TravelStoryResponse)
async def travel_story_generator(payload: TravelStoryRequest):
    """Generate a digital travel journal and shareable story from trip highlights and photos."""
    try:
        return await generate_travel_story(payload)
    except AIProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.get("")
async def get_user_trips(
    status_filter: str | None = Query(default=None, alias="status"),
    user: AuthenticatedUser = Depends(get_current_user),
):
    trips = await list_trips(user, status_filter=status_filter)
    return {"trips": trips}


@router.post("", status_code=status.HTTP_201_CREATED)
async def save_user_trip(
    payload: TripSaveRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    data = payload.model_dump()
    if not data.get("cover_image_url"):
        data["cover_image_url"] = await fetch_destination_image(payload.destination)
    saved = await create_trip(user, data)
    return {"trip": saved}


@router.get("/{trip_id}")
async def get_single_trip(
    trip_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    trip = await get_trip(user, trip_id)
    return {"trip": trip}


@router.patch("/{trip_id}")
async def patch_user_trip(
    trip_id: str,
    payload: TripUpdateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    updated = await update_trip(user, trip_id, payload.model_dump(exclude_unset=True))
    return {"trip": updated}


@router.post("/{trip_id}/duplicate", status_code=status.HTTP_201_CREATED)
async def duplicate_user_trip(
    trip_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    original = await get_trip(user, trip_id)
    copy_payload = {
        "title": f"{original['title']} (Copy)",
        "destination": original["destination"],
        "destination_country": original.get("destination_country", ""),
        "starting_location": original["starting_location"],
        "start_date": original["start_date"],
        "end_date": original["end_date"],
        "duration_days": original["duration_days"],
        "travellers": original["travellers"],
        "budget_total": original["budget_total"],
        "currency": original.get("currency", "USD"),
        "preferences": original.get("preferences", []),
        "preferred_transport": original.get("preferred_transport", "Flight"),
        "status": "upcoming",
        "is_favorite": False,
        "cover_image_url": original.get("cover_image_url", ""),
        "summary": original.get("summary", ""),
        "ai_provider": original.get("ai_provider", "gemini"),
        "ai_model": original.get("ai_model", ""),
        "total_estimated_cost": original.get("total_estimated_cost", 0),
        "budget_breakdown": original.get("budget_breakdown", {}),
        "itinerary_json": original.get("itinerary_json", {}),
        "notes": original.get("notes", ""),
    }
    duplicated = await create_trip(user, copy_payload)
    return {"trip": duplicated}


@router.post("/{trip_id}/refine")
async def refine_saved_trip(
    trip_id: str,
    payload: RefineDayRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    existing = await get_trip(user, trip_id)
    try:
        updated_itinerary, provider_used, model_used = await refine_itinerary(
            current_itinerary=existing.get("itinerary_json", {}),
            instruction=payload.instruction,
            day_number=payload.day_number,
            ai_provider=payload.ai_provider,
        )
    except AIProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    updated_itinerary = await enrich_itinerary_images(updated_itinerary)
    updated_itinerary = await enrich_stay_contacts(updated_itinerary)

    saved = await update_trip(
        user,
        trip_id,
        {
            "itinerary_json": updated_itinerary.model_dump(),
            "budget_breakdown": updated_itinerary.budget_breakdown.model_dump(),
            "total_estimated_cost": updated_itinerary.budget_breakdown.total_estimated,
            "summary": updated_itinerary.destination_overview,
            "ai_provider": provider_used,
            "ai_model": model_used,
        },
    )
    return {"trip": saved}


@router.delete("/{trip_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_user_trip(
    trip_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    await delete_trip(user, trip_id)
    return None
