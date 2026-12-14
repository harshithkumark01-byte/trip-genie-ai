from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
ENV_FILE_PATH = BACKEND_DIR / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE_PATH),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Trip Genie AI"
    frontend_url: str = "http://localhost:5173"

    # Supabase
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""

    # AI Providers
    ai_provider: str = "auto"  # "auto" | "gemini" | "openai"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"

    # Media
    unsplash_access_key: str = ""

    @property
    def has_gemini(self) -> bool:
        key = self.gemini_api_key.strip()
        return bool(key and not key.startswith("your-"))

    @property
    def has_openai(self) -> bool:
        key = self.openai_api_key.strip()
        return bool(key and not key.startswith("your-"))

    @property
    def has_supabase(self) -> bool:
        url = self.supabase_url.strip()
        anon = self.supabase_anon_key.strip()
        return bool(
            url
            and anon
            and not url.startswith("https://your-project-ref")
            and not anon.startswith("your-")
        )


def get_settings() -> Settings:
    return Settings()


get_settings.cache_clear = lambda: None  # type: ignore[attr-defined]
