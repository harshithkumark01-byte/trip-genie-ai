from fastapi import APIRouter
from app.config import get_settings

router = APIRouter(prefix="/api", tags=["config"])


@router.get("/health")
async def health_check():
    settings = get_settings()
    return {
        "status": "ok",
        "app_name": settings.app_name,
        "services": {
            "supabase_configured": settings.has_supabase,
            "gemini_configured": settings.has_gemini,
            "openai_configured": settings.has_openai,
            "ai_provider_default": settings.ai_provider,
            "gemini_model": settings.gemini_model,
            "openai_model": settings.openai_model,
        },
    }
