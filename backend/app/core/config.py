from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "Proxima Class ERP API"
    environment: str = "development"
    frontend_url: str = "http://localhost:3000"
    supabase_url: str = ""
    supabase_key: str = ""
    attendance_threshold: float = 75.0
    parent_auth_secret: str = "proxima-parent-local-dev-secret-change-in-prod"
    parent_token_ttl_seconds: int = 86400
    attendance_db_path: str = "data/attendance.db"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
