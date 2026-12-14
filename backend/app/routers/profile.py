from fastapi import APIRouter, Depends

from app.schemas import ProfileUpdateRequest
from app.services.supabase_service import (
    AuthenticatedUser,
    get_current_user,
    get_profile,
    update_profile,
)

router = APIRouter(prefix="/api/profile", tags=["profile"])


@router.get("")
async def read_profile(user: AuthenticatedUser = Depends(get_current_user)):
    profile = await get_profile(user)
    return {"profile": profile}


@router.patch("")
async def edit_profile(
    payload: ProfileUpdateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    updated = await update_profile(user, payload.model_dump(exclude_unset=True))
    return {"profile": updated}
