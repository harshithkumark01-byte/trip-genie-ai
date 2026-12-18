import asyncio
import re
import urllib.parse
import httpx

from app.config import get_settings
from app.schemas import GeneratedItinerary

BROWSER_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
}

API_HEADERS = {"User-Agent": "TripGenieAI/2.0 (https://tripgenie.local; travel-planner)"}

NON_PHOTO_TERMS = (
    "flag_of",
    "coat_of_arms",
    "locator",
    "map_of",
    "diagram",
    "logo",
    "signature",
    "emblem",
    "seal_of",
    "escudo",
    ".svg",
    ".pdf",
    ".tif",
    ".ogg",
)

FALLBACK_TRAVEL_PHOTOS = [
    "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1488085061387-422e29b40080?auto=format&fit=crop&w=1600&q=80",
]

CATEGORY_FALLBACK_PHOTOS: dict[str, list[str]] = {
    "home": [
        "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
    ],
    "hotel": [
        "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1000&q=80",
    ],
    "food": [
        "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=900&q=80",
    ],
    "scenic": [
        "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=900&q=80",
    ],
    "attraction": [
        "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1500835556837-99ac94a94552?auto=format&fit=crop&w=900&q=80",
    ],
    "hidden_gem": [
        "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&w=900&q=80",
    ],
    "shopping": [
        "https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=900&q=80",
    ],
    "relaxation": [
        "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80",
        "https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=900&q=80",
    ],
}


def _to_proxied_wikimedia_url(url: str) -> str:
    """Wrap Wikimedia image URLs through the backend proxy so browsers never hit 400/403 hotlink blocks."""
    parsed = urllib.parse.urlparse(url)
    host = (parsed.hostname or "").lower()
    if host in ("upload.wikimedia.org", "thumb.wikimedia.org") and parsed.scheme == "https":
        return f"/api/media/proxy?url={urllib.parse.quote(url, safe='')}"
    return url


def _is_valid_photo_filename(url: str) -> bool:
    lower = url.lower()
    return bool(url.startswith("http")) and not any(bad in lower for bad in NON_PHOTO_TERMS)


def _tokenize(text: str) -> set[str]:
    return {t for t in re.findall(r"[a-z0-9]+", text.lower()) if len(t) >= 3}


def _pick_category_fallback(seed: str, category: str, slot_idx: int = 0) -> str:
    lower = seed.lower()
    effective_cat = category
    if category in ("attraction", "hidden_gem") and any(
        k in lower
        for k in ("view", "peak", "hill", "falls", "waterfall", "lake", "valley", "sunrise", "sunset", "trek", "garden", "park", "beach", "tea", "coffee")
    ):
        effective_cat = "scenic"

    pool = CATEGORY_FALLBACK_PHOTOS.get(effective_cat, CATEGORY_FALLBACK_PHOTOS["attraction"])
    idx = (sum(ord(ch) for ch in seed) + slot_idx) % len(pool)
    return pool[idx]


async def _is_browser_reachable_image(client: httpx.AsyncClient, url: str) -> bool:
    """Verify non-Wikimedia URLs load cleanly in standard browsers."""
    if not _is_valid_photo_filename(url):
        return False
    if "wikimedia.org" in url.lower():
        return False
    try:
        resp = await client.get(
            url,
            headers={**BROWSER_HEADERS, "Range": "bytes=0-64"},
            timeout=5.0,
        )
        ctype = resp.headers.get("content-type", "").lower()
        return resp.status_code in (200, 206) and ctype.startswith("image/")
    except Exception:
        return False


async def _search_unsplash(client: httpx.AsyncClient, query: str) -> str | None:
    settings = get_settings()
    if not settings.unsplash_access_key:
        return None
    try:
        resp = await client.get(
            "https://api.unsplash.com/search/photos",
            params={"query": query, "orientation": "landscape", "per_page": 2},
            headers={"Authorization": f"Client-ID {settings.unsplash_access_key}"},
        )
        if resp.status_code == 200:
            results = resp.json().get("results", [])
            if results:
                return results[0].get("urls", {}).get("regular")
    except Exception:
        pass
    return None


async def _search_wikipedia_exact(
    client: httpx.AsyncClient, place_name: str, city_hint: str = ""
) -> str | None:
    """Find the most relevant Wikipedia article photo for the exact place and return a proxied URL."""
    place_tokens = _tokenize(place_name)
    queries = [place_name] if len(place_tokens) >= 2 else []
    if city_hint:
        queries.append(f"{place_name} {city_hint}")
    if not queries:
        queries.append(place_name)

    best_score = -1
    best_url: str | None = None

    for q in queries:
        try:
            resp = await client.get(
                "https://en.wikipedia.org/w/api.php",
                params={
                    "action": "query",
                    "generator": "search",
                    "gsrsearch": q,
                    "gsrlimit": 4,
                    "prop": "pageimages",
                    "piprop": "thumbnail",
                    "pithumbsize": 900,
                    "format": "json",
                },
                headers=API_HEADERS,
                timeout=6.0,
            )
            if resp.status_code != 200:
                continue
            pages = sorted(
                resp.json().get("query", {}).get("pages", {}).values(),
                key=lambda x: x.get("index", 99),
            )
            for page in pages:
                src = page.get("thumbnail", {}).get("source", "")
                if not src or not _is_valid_photo_filename(src):
                    continue
                title = page.get("title", "")
                title_tokens = _tokenize(title)
                overlap = len(place_tokens & title_tokens)
                # Require strong title match when searching without city context
                if q == place_name and overlap == 0:
                    continue
                score = overlap * 10 - int(page.get("index", 10))
                if score > best_score:
                    best_score = score
                    best_url = src
            if best_url and best_score >= 10:
                break
        except Exception:
            continue

    if best_url:
        return _to_proxied_wikimedia_url(best_url)
    return None


async def _search_wikimedia_commons(
    client: httpx.AsyncClient, place_name: str, city_hint: str = ""
) -> str | None:
    """Search Wikimedia Commons File namespace for specific place/restaurant/stay photos."""
    place_tokens = _tokenize(place_name)
    for q in (f"{place_name} {city_hint}".strip(), place_name):
        try:
            resp = await client.get(
                "https://commons.wikimedia.org/w/api.php",
                params={
                    "action": "query",
                    "generator": "search",
                    "gsrnamespace": 6,
                    "gsrsearch": q,
                    "gsrlimit": 4,
                    "prop": "imageinfo",
                    "iiprop": "url|mime",
                    "iiurlwidth": 900,
                    "format": "json",
                },
                headers=API_HEADERS,
                timeout=6.0,
            )
            if resp.status_code != 200:
                continue
            pages = sorted(
                resp.json().get("query", {}).get("pages", {}).values(),
                key=lambda x: x.get("index", 99),
            )
            for page in pages:
                infos = page.get("imageinfo", [])
                if not infos:
                    continue
                mime = infos[0].get("mime", "")
                thumb = infos[0].get("thumburl") or infos[0].get("url") or ""
                if mime not in ("image/jpeg", "image/png", "image/webp"):
                    continue
                if not _is_valid_photo_filename(thumb):
                    continue
                file_tokens = _tokenize(page.get("title", "") + " " + thumb)
                if place_tokens & file_tokens:
                    return _to_proxied_wikimedia_url(thumb)
        except Exception:
            continue
    return None


async def _search_openverse(client: httpx.AsyncClient, query: str) -> str | None:
    """Search Openverse CC-licensed photos and return a verified reachable image URL."""
    try:
        resp = await client.get(
            "https://api.openverse.org/v1/images/",
            params={"q": query, "page_size": 4, "mature": "false"},
            headers=API_HEADERS,
            timeout=6.0,
        )
        if resp.status_code != 200:
            return None
        for item in resp.json().get("results", []):
            thumb = item.get("thumbnail")
            if thumb and await _is_browser_reachable_image(client, thumb):
                return thumb
            direct = item.get("url")
            if direct and await _is_browser_reachable_image(client, direct):
                return direct
    except Exception:
        pass
    return None


async def fetch_destination_image(destination: str) -> str:
    """Fetch a verified photo of the specific destination."""
    clean_dest = destination.split("→")[0].split(",")[0].strip()

    async with httpx.AsyncClient(timeout=7.0, follow_redirects=True) as client:
        unsplash = await _search_unsplash(client, f"{clean_dest} landmark scenic")
        if unsplash:
            return unsplash

        try:
            encoded = urllib.parse.quote(clean_dest.replace(" ", "_"))
            resp = await client.get(
                f"https://en.wikipedia.org/api/rest_v1/page/summary/{encoded}",
                headers=API_HEADERS,
            )
            if resp.status_code == 200:
                data = resp.json()
                candidate = data.get("originalimage", {}).get("source") or data.get("thumbnail", {}).get("source")
                if candidate and _is_valid_photo_filename(candidate):
                    return _to_proxied_wikimedia_url(candidate)
        except Exception:
            pass

        wiki = await _search_wikipedia_exact(client, clean_dest)
        if wiki:
            return wiki

        commons = await _search_wikimedia_commons(client, clean_dest)
        if commons:
            return commons

        openverse = await _search_openverse(client, f"{clean_dest} landscape")
        if openverse:
            return openverse

    idx = sum(ord(ch) for ch in clean_dest) % len(FALLBACK_TRAVEL_PHOTOS)
    return FALLBACK_TRAVEL_PHOTOS[idx]


async def enrich_itinerary_images(itinerary: GeneratedItinerary) -> GeneratedItinerary:
    """Populate real place-specific photography URLs for activities and stays concurrently."""
    clean_dest = itinerary.destination.split("→")[0].split(",")[0].strip()
    sem = asyncio.Semaphore(5)

    async with httpx.AsyncClient(timeout=6.5, follow_redirects=True) as client:
        async def resolve_place_photo(name: str, category: str, slot_idx: int) -> str:
            async with sem:
                img = await _search_unsplash(client, f"{name} {clean_dest}")
                if not img:
                    img = await _search_wikipedia_exact(client, name, clean_dest)
                if not img:
                    img = await _search_wikimedia_commons(client, name, clean_dest)
                if not img and category in ("attraction", "hidden_gem", "relaxation"):
                    img = await _search_openverse(client, f"{name} {clean_dest}")
                return img or _pick_category_fallback(f"{name}-{clean_dest}", category, slot_idx)

        async def resolve_stay_photo(stay_name: str, stay_type: str, neighborhood: str, slot_idx: int) -> str:
            async with sem:
                is_home = any(
                    k in stay_type.lower() for k in ("home", "apartment", "villa", "airbnb", "loft", "cottage")
                )
                query = (
                    f"{stay_name} {clean_dest}"
                    if stay_name
                    else f"{clean_dest} {neighborhood} {'homestay' if is_home else 'hotel'}"
                )
                img = await _search_unsplash(client, query)
                if not img and stay_name:
                    img = await _search_wikipedia_exact(client, stay_name, clean_dest)
                if not img and stay_name:
                    img = await _search_wikimedia_commons(client, stay_name, clean_dest)
                if not img:
                    img = await _search_openverse(
                        client,
                        f"{clean_dest} {'villa homestay' if is_home else 'hotel resort'}",
                    )
                return img or _pick_category_fallback(
                    f"{stay_name}-{neighborhood}", "home" if is_home else "hotel", slot_idx
                )

        activity_tasks = []
        activity_refs = []
        slot_counter = 0
        for day in itinerary.days:
            for act in day.activities:
                activity_refs.append((act, slot_counter))
                activity_tasks.append(resolve_place_photo(act.name, act.category, slot_counter))
                slot_counter += 1

        stay_tasks = []
        stay_refs = []
        for s_idx, stay in enumerate(itinerary.accommodation_suggestions):
            stay_refs.append((stay, s_idx))
            stay_tasks.append(
                resolve_stay_photo(
                    stay.stay_name or (stay.example_stays[0] if stay.example_stays else stay.tier),
                    stay.stay_type,
                    stay.neighborhood,
                    s_idx,
                )
            )

        all_results = await asyncio.gather(*activity_tasks, *stay_tasks, return_exceptions=True)

        idx = 0
        for act, s_num in activity_refs:
            res = all_results[idx]
            idx += 1
            act.image_url = (
                res if isinstance(res, str) else _pick_category_fallback(act.name, act.category, s_num)
            )

        for stay, s_num in stay_refs:
            res = all_results[idx]
            idx += 1
            is_home = any(k in stay.stay_type.lower() for k in ("home", "apartment", "villa", "cottage"))
            stay.image_url = (
                res
                if isinstance(res, str)
                else _pick_category_fallback(
                    stay.stay_name or stay.neighborhood, "home" if is_home else "hotel", s_num
                )
            )

    return itinerary
