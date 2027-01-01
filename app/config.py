"""Application configuration powered by environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Utsav Ghimire Portfolio"
    environment: str = "development"
    debug: bool = False

    # Comma-separated list of allowed origins for CORS
    cors_origins: str = "http://localhost:8000,http://127.0.0.1:8000"

    # Contact form delivery configuration (explicitly opt-in; never fakes success)
    # Supported values: "none", "webhook", "resend", "smtp", "sqlite"
    contact_provider: str = "none"
    contact_recipient_email: str = ""
    contact_webhook_url: str = ""
    resend_api_key: str = ""
    resend_from_email: str = "portfolio@example.com"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_use_tls: bool = True

    # Optional database URL (PostgreSQL recommended in production; SQLite optional for local contact inbox)
    database_url: str = ""

    # Rate limit for contact submissions and break-my-backend simulation
    contact_rate_limit: str = "5/minute"
    api_rate_limit: str = "60/minute"

    data_dir: Path = Field(default=BASE_DIR / "data")
    static_dir: Path = Field(default=BASE_DIR / "static")
    templates_dir: Path = Field(default=BASE_DIR / "app" / "templates")

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [item.strip() for item in self.cors_origins.split(",") if item.strip()]
        return origins or ["http://localhost:8000"]


@lru_cache
def get_settings() -> Settings:
    return Settings()
