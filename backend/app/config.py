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


settings = Settings()
