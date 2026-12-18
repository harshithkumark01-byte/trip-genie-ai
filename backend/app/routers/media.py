import urllib.parse
import httpx
from fastapi import APIRouter, HTTPException, Query, Response

router = APIRouter(prefix="/api/media", tags=["media"])

ALLOWED_MEDIA_HOSTS = {"upload.wikimedia.org", "thumb.wikimedia.org"}
WIKIMEDIA_HEADERS = {
    "User-Agent": "TripGenieAI/2.0 (https://tripgenie.local; travel-planner)",
    "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
}


@router.get("/proxy")
async def proxy_wikimedia_image(url: str = Query(..., min_length=12, max_length=2000)):
    """Stream allowlisted Wikimedia image URLs to the browser with proper headers and caching."""
    parsed = urllib.parse.urlparse(url)
    host = (parsed.hostname or "").lower()
    if parsed.scheme != "https" or host not in ALLOWED_MEDIA_HOSTS:
        raise HTTPException(status_code=400, detail="Unsupported image host.")

    async with httpx.AsyncClient(timeout=12.0, follow_redirects=True) as client:
        try:
            resp = await client.get(url, headers=WIKIMEDIA_HEADERS)
        except httpx.RequestError as exc:
            raise HTTPException(status_code=502, detail=f"Failed to fetch image: {exc}")

    if resp.status_code != 200:
        raise HTTPException(status_code=404, detail="Upstream image unavailable.")

    content_type = (resp.headers.get("content-type") or "").split(";")[0].strip().lower()
    if not content_type.startswith("image/"):
        raise HTTPException(status_code=415, detail="Upstream URL did not return an image.")

    if len(resp.content) > 8 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image too large.")

    return Response(
        content=resp.content,
        media_type=content_type,
        headers={
            "Cache-Control": "public, max-age=86400",
        },
    )
