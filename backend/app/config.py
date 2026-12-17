from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    gemini_api_key: str = ""
    # gemini-3.5-flash-lite is fast and reliable on the free tier (~2s replies).
    # gemini-4-hydrogen is newer and sometimes better quality, but on the free
    # tier it is frequently overloaded (high latency, 503s) -- try it with
    # GEMINI_MODEL in .env if you want, but it is not the default for now.
    gemini_model: str = "gemini-3.5-flash-lite"
    app_key: str = ""  # optional X-App-Key header check, set for deployed builds
    glitchtip_dsn: str = ""  # crash reporting; blank = reporting stays off

    # "gemini" (free AI provider) or "opensource" (self-hosted IndicTrans2 +
    # Opus-MT engine service in engine/, see docs/SELF_HOSTING.md).
    translation_engine: str = "gemini"
    # Where the open-source engine service listens (docker compose name).
    engine_url: str = "http://engine:8001"
    engine_timeout_seconds: float = 60.0
    # POST /compare runs both engines side by side. Off (404) by default:
    # it doubles the cost of every call and is only meant for evaluation.
    enable_compare: bool = False

    # Voice transcription with faster-whisper. Off by default: the "small"
    # model needs ~500 MB RAM, more than Render's free plan has.
    whisper_enabled: bool = False
    whisper_model: str = "small"


settings = Settings()
