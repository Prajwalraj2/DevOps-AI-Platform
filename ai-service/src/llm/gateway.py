"""LLM Gateway - Multi-provider router for LLM calls."""

from typing import Literal

from langchain_anthropic import ChatAnthropic
from langchain_core.language_models import BaseChatModel
from langchain_openai import ChatOpenAI

from src.config import get_settings
from src.utils.logger import get_logger

logger = get_logger(__name__)

# Model configurations
MODEL_CONFIG = {
    # OpenAI models
    "gpt-4-turbo": {
        "provider": "openai",
        "context_window": 128000,
        "cost_per_1k_input": 0.01,
        "cost_per_1k_output": 0.03,
    },
    "gpt-4o": {
        "provider": "openai",
        "context_window": 128000,
        "cost_per_1k_input": 0.005,
        "cost_per_1k_output": 0.015,
    },
    "gpt-4o-mini": {
        "provider": "openai",
        "context_window": 128000,
        "cost_per_1k_input": 0.00015,
        "cost_per_1k_output": 0.0006,
    },
    "gpt-3.5-turbo": {
        "provider": "openai",
        "context_window": 16385,
        "cost_per_1k_input": 0.0005,
        "cost_per_1k_output": 0.0015,
    },
    # Anthropic models
    "claude-3-5-sonnet-latest": {
        "provider": "anthropic",
        "context_window": 200000,
        "cost_per_1k_input": 0.003,
        "cost_per_1k_output": 0.015,
    },
    "claude-3-opus-latest": {
        "provider": "anthropic",
        "context_window": 200000,
        "cost_per_1k_input": 0.015,
        "cost_per_1k_output": 0.075,
    },
    "claude-3-haiku-20240307": {
        "provider": "anthropic",
        "context_window": 200000,
        "cost_per_1k_input": 0.00025,
        "cost_per_1k_output": 0.00125,
    },
}

Provider = Literal["openai", "anthropic"]


def get_llm(
    model: str | None = None,
    temperature: float | None = None,
    max_tokens: int | None = None,
    streaming: bool = True,
) -> BaseChatModel:
    """
    Get a LangChain chat model instance.

    Args:
        model: Model name (e.g., "gpt-4-turbo", "claude-3-5-sonnet-latest")
        temperature: Sampling temperature (0.0 - 1.0)
        max_tokens: Maximum tokens to generate
        streaming: Whether to enable streaming

    Returns:
        A LangChain BaseChatModel instance
    """
    settings = get_settings()

    # Use defaults from settings if not provided
    model = model or settings.default_llm_model
    temperature = temperature if temperature is not None else settings.default_llm_temperature
    max_tokens = max_tokens or settings.default_llm_max_tokens

    # Determine provider from model name
    model_config = MODEL_CONFIG.get(model)
    if model_config:
        provider = model_config["provider"]
    elif model.startswith("gpt") or model.startswith("o1"):
        provider = "openai"
    elif model.startswith("claude"):
        provider = "anthropic"
    else:
        provider = settings.default_llm_provider

    logger.debug(
        "Creating LLM instance",
        model=model,
        provider=provider,
        temperature=temperature,
        streaming=streaming,
    )

    if provider == "openai":
        if not settings.openai_api_key:
            raise ValueError("OPENAI_API_KEY not configured")
        return ChatOpenAI(
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
            streaming=streaming,
            api_key=settings.openai_api_key,
        )
    elif provider == "anthropic":
        if not settings.anthropic_api_key:
            raise ValueError("ANTHROPIC_API_KEY not configured")
        return ChatAnthropic(
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
            streaming=streaming,
            api_key=settings.anthropic_api_key,
        )
    else:
        raise ValueError(f"Unknown provider: {provider}")


def get_fast_llm(streaming: bool = True) -> BaseChatModel:
    """Get a fast, cheap LLM for simple tasks like intent classification."""
    settings = get_settings()
    if settings.openai_api_key:
        return get_llm(model="gpt-4o-mini", temperature=0.0, streaming=streaming)
    elif settings.anthropic_api_key:
        return get_llm(model="claude-3-haiku-20240307", temperature=0.0, streaming=streaming)
    else:
        raise ValueError("No LLM API key configured")


def get_smart_llm(streaming: bool = True) -> BaseChatModel:
    """Get a smart LLM for complex reasoning tasks."""
    settings = get_settings()
    if settings.openai_api_key:
        return get_llm(model="gpt-4-turbo", streaming=streaming)
    elif settings.anthropic_api_key:
        return get_llm(model="claude-3-5-sonnet-latest", streaming=streaming)
    else:
        raise ValueError("No LLM API key configured")
