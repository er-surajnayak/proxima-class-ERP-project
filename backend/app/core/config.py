from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "Proxima Class ERP API"
    environment: str = "development"
    frontend_url: str = "http://localhost:3000"
    supabase_url: str = ""
    supabase_key: str = ""
    max_upload_size_mb: int = 10
    # Demo accounts are for the class showcase. Set DEMO_AUTH_ENABLED=false
    # (and AUTH_SECRET to a long random value) for a real deployment.
    demo_auth_enabled: bool = True
    auth_secret: str = ""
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
