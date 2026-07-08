"""Configuration management for AI Service."""

from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Server
    host: str = "0.0.0.0"
    port: int = 8000
    debug: bool = False
    environment: Literal["development", "staging", "production"] = "development"

    # Backend API
    backend_api_url: str = "http://localhost:3001/api/v1"
    backend_api_timeout: int = 30

    # LLM Providers
    openai_api_key: str = ""
    anthropic_api_key: str = ""

    # Default LLM Settings
    default_llm_provider: Literal["openai", "anthropic"] = "openai"
    default_llm_model: str = "gpt-4-turbo"
    default_llm_temperature: float = 0.3
    default_llm_max_tokens: int = 4096

    # Database
    database_url: str = Field(
        default="postgresql+asyncpg://postgres:postgres@localhost:5432/devops_ai_platform"
    )

    # Redis
    redis_url: str = "redis://localhost:6379/1"

    # Vector Database (optional)
    pinecone_api_key: str | None = None
    pinecone_environment: str | None = None
    pinecone_index_name: str = "devops-ai-embeddings"

    # Observability
    langsmith_tracing: bool = False
    langsmith_api_key: str | None = None
    langsmith_project: str = "devops-ai-platform"

    # Security
    cors_origins: str = "http://localhost:3000,http://localhost:3001"
    api_key_header: str = "x-api-key"
    internal_api_key: str = ""

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse CORS origins from comma-separated string."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_development(self) -> bool:
        """Check if running in development mode."""
        return self.environment == "development"

    @property
    def is_production(self) -> bool:
        """Check if running in production mode."""
        return self.environment == "production"


@lru_cache
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()
