from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "Proxima Class ERP API"
    environment: str = "development"
    frontend_url: str = "http://localhost:3000"
    supabase_url: str = ""
    supabase_key: str = ""
    auth_secret: str = "proxima-erp-local-dev-secret-key"
    token_ttl_seconds: int = 86400
    notifications_db_path: str = "data/student_notifications.db"
    max_upload_size_mb: int = 10
    allowed_material_extensions: tuple[str, ...] = (
        ".pdf",
        ".ppt",
        ".pptx",
        ".doc",
        ".docx",
        ".png",
        ".jpg",
        ".jpeg",
        ".gif",
        ".webp",
    )

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
