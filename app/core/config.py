import os
from functools import lru_cache

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


PLACEHOLDER_SECRET = "replace-with-a-long-random-secret-key-at-least-32-chars"


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/food_rescue_db"
    test_database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/food_rescue_test_db"
    jwt_secret_key: str = PLACEHOLDER_SECRET
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 120
    cors_origins: str = "http://localhost:8000,http://127.0.0.1:8000"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("database_url", "test_database_url")
    @classmethod
    def use_psycopg_driver(cls, value: str) -> str:
        """Hosting providers give postgres:// links, SQLAlchemy needs the driver name."""
        for prefix in ("postgres://", "postgresql://"):
            if value.startswith(prefix):
                return "postgresql+psycopg://" + value.removeprefix(prefix)
        return value

    @model_validator(mode="after")
    def require_real_secret_online(self) -> "Settings":
        # VERCEL is set by the hosting platform. The placeholder is public, so never sign with it.
        if os.getenv("VERCEL") and self.jwt_secret_key == PLACEHOLDER_SECRET:
            raise ValueError("JWT_SECRET_KEY must be set in the hosting settings")
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
