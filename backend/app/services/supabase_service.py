from dataclasses import dataclass
from typing import Any
import httpx
from fastapi import Header, HTTPException, status

from app.config import get_settings


@dataclass
class AuthenticatedUser:
    id: str
    email: str
    access_token: str


def _supabase_headers(access_token: str | None = None, prefer: str | None = None) -> dict[str, str]:
    settings = get_settings()
    if not settings.has_supabase:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY in backend/.env.",
        )
    headers = {
        "apikey": settings.supabase_anon_key,
        "Content-Type": "application/json",
    }
    if access_token:
        headers["Authorization"] = f"Bearer {access_token}"
    if prefer:
        headers["Prefer"] = prefer
    return headers


async def get_current_user(authorization: str | None = Header(default=None)) -> AuthenticatedUser:
    """Verify Supabase Auth Bearer token via Supabase Auth API."""
    settings = get_settings()
    if not settings.has_supabase:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase is not configured on the backend.",
        )

    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in.",
        )

    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authorization token.",
        )

    base_url = settings.supabase_url.rstrip("/")
    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            resp = await client.get(
                f"{base_url}/auth/v1/user",
                headers=_supabase_headers(access_token=token),
            )
        except httpx.RequestError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Could not reach Supabase Auth: {exc}",
            )

    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired or invalid. Please sign in again.",
        )

    user_data = resp.json()
    return AuthenticatedUser(
        id=user_data["id"],
        email=user_data.get("email", ""),
        access_token=token,
    )


async def list_trips(user: AuthenticatedUser, status_filter: str | None = None) -> list[dict[str, Any]]:
    settings = get_settings()
    base_url = settings.supabase_url.rstrip("/")
    params: dict[str, str] = {
        "select": "*",
        "user_id": f"eq.{user.id}",
        "order": "created_at.desc",
    }
    if status_filter and status_filter in ("upcoming", "completed", "draft"):
        params["status"] = f"eq.{status_filter}"

    async with httpx.AsyncClient(timeout=12.0) as client:
        resp = await client.get(
            f"{base_url}/rest/v1/trips",
            params=params,
            headers=_supabase_headers(user.access_token),
        )
    if resp.status_code >= 400:
        raise HTTPException(status_code=resp.status_code, detail=resp.text)
    return resp.json()


async def get_trip(user: AuthenticatedUser, trip_id: str) -> dict[str, Any]:
    settings = get_settings()
    base_url = settings.supabase_url.rstrip("/")
    async with httpx.AsyncClient(timeout=12.0) as client:
        resp = await client.get(
            f"{base_url}/rest/v1/trips",
            params={"select": "*", "id": f"eq.{trip_id}", "user_id": f"eq.{user.id}"},
            headers=_supabase_headers(user.access_token),
        )
    if resp.status_code >= 400:
        raise HTTPException(status_code=resp.status_code, detail=resp.text)
    rows = resp.json()
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip not found.")
    return rows[0]


async def create_trip(user: AuthenticatedUser, payload: dict[str, Any]) -> dict[str, Any]:
    settings = get_settings()
    base_url = settings.supabase_url.rstrip("/")
    row = {**payload, "user_id": user.id}

    async with httpx.AsyncClient(timeout=12.0) as client:
        resp = await client.post(
            f"{base_url}/rest/v1/trips",
            json=row,
            headers=_supabase_headers(user.access_token, prefer="return=representation"),
        )
    if resp.status_code >= 400:
        raise HTTPException(status_code=resp.status_code, detail=resp.text)
    rows = resp.json()
    return rows[0] if isinstance(rows, list) and rows else rows


async def update_trip(user: AuthenticatedUser, trip_id: str, updates: dict[str, Any]) -> dict[str, Any]:
    settings = get_settings()
    base_url = settings.supabase_url.rstrip("/")
    clean_updates = {k: v for k, v in updates.items() if v is not None}
    if not clean_updates:
        return await get_trip(user, trip_id)

    async with httpx.AsyncClient(timeout=12.0) as client:
        resp = await client.patch(
            f"{base_url}/rest/v1/trips",
            params={"id": f"eq.{trip_id}", "user_id": f"eq.{user.id}"},
            json=clean_updates,
            headers=_supabase_headers(user.access_token, prefer="return=representation"),
        )
    if resp.status_code >= 400:
        raise HTTPException(status_code=resp.status_code, detail=resp.text)
    rows = resp.json()
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip not found.")
    return rows[0]


async def delete_trip(user: AuthenticatedUser, trip_id: str) -> None:
    settings = get_settings()
    base_url = settings.supabase_url.rstrip("/")
    async with httpx.AsyncClient(timeout=12.0) as client:
        resp = await client.delete(
            f"{base_url}/rest/v1/trips",
            params={"id": f"eq.{trip_id}", "user_id": f"eq.{user.id}"},
            headers=_supabase_headers(user.access_token, prefer="return=representation"),
        )
    if resp.status_code >= 400:
        raise HTTPException(status_code=resp.status_code, detail=resp.text)
    rows = resp.json()
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip not found.")


async def get_profile(user: AuthenticatedUser) -> dict[str, Any]:
    settings = get_settings()
    base_url = settings.supabase_url.rstrip("/")
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(
            f"{base_url}/rest/v1/profiles",
            params={"select": "*", "id": f"eq.{user.id}"},
            headers=_supabase_headers(user.access_token),
        )
    if resp.status_code >= 400:
        raise HTTPException(status_code=resp.status_code, detail=resp.text)
    rows = resp.json()
    if rows:
        return rows[0]

    # Auto-create profile row if missing
    async with httpx.AsyncClient(timeout=10.0) as client:
        create_resp = await client.post(
            f"{base_url}/rest/v1/profiles",
            json={
                "id": user.id,
                "email": user.email,
                "full_name": user.email.split("@")[0] if user.email else "Traveller",
            },
            headers=_supabase_headers(user.access_token, prefer="return=representation"),
        )
    if create_resp.status_code >= 400:
        raise HTTPException(status_code=create_resp.status_code, detail=create_resp.text)
    created = create_resp.json()
    return created[0] if isinstance(created, list) else created


async def update_profile(user: AuthenticatedUser, updates: dict[str, Any]) -> dict[str, Any]:
    settings = get_settings()
    base_url = settings.supabase_url.rstrip("/")
    clean = {k: v for k, v in updates.items() if v is not None}
    await get_profile(user)
    if not clean:
        return await get_profile(user)

    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.patch(
            f"{base_url}/rest/v1/profiles",
            params={"id": f"eq.{user.id}"},
            json=clean,
            headers=_supabase_headers(user.access_token, prefer="return=representation"),
        )
        if resp.status_code >= 400 and "travel_personality" in clean:
            fallback_clean = {k: v for k, v in clean.items() if k != "travel_personality"}
            if fallback_clean:
                resp = await client.patch(
                    f"{base_url}/rest/v1/profiles",
                    params={"id": f"eq.{user.id}"},
                    json=fallback_clean,
                    headers=_supabase_headers(user.access_token, prefer="return=representation"),
                )
    if resp.status_code >= 400:
        raise HTTPException(status_code=resp.status_code, detail=resp.text)
    rows = resp.json()
    return rows[0] if rows else await get_profile(user)
