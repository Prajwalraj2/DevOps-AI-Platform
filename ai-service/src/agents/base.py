"""Base agent configuration and factory using LangChain v1 create_agent."""

from dataclasses import dataclass, field
from typing import Any, Sequence

from langchain.agents import create_agent
from langchain_core.language_models import BaseChatModel
from langchain_core.tools import BaseTool

from src.config import get_settings
from src.llm.gateway import get_llm
from src.prompts.system_prompts import GENERAL_ASSISTANT_PROMPT
from src.tools import ALL_TOOLS
from src.utils.logger import get_logger

logger = get_logger(__name__)


@dataclass
class AgentConfig:
    """Configuration for a specialized agent."""

    name: str
    description: str
    system_prompt: str
    tools: Sequence[BaseTool] = field(default_factory=list)
    model: str = "gpt-4-turbo"
    temperature: float = 0.3
    max_iterations: int = 10
    require_approval_for: list[str] = field(default_factory=list)


def create_agent_from_config(
    config: AgentConfig,
    context: str | None = None,
    llm: BaseChatModel | None = None,
) -> Any:
    """
    Create an agent using LangChain v1's create_agent.

    Args:
        config: Agent configuration
        context: Optional additional context to inject into the prompt
        llm: Optional LLM instance (creates one from config if not provided)

    Returns:
        A compiled LangGraph agent ready to invoke
    """
    # Build the system prompt with optional context
    system_prompt = config.system_prompt
    if context:
        system_prompt = f"{config.system_prompt}\n\n## Current Context\n{context}"

    # Get LLM instance if not provided
    if llm is None:
        llm = get_llm(
            model=config.model,
            temperature=config.temperature,
            streaming=True,
        )

    logger.info(
        "Creating agent",
        agent=config.name,
        model=config.model,
        tools=len(config.tools),
    )

    # Create the agent using LangChain v1 API
    # Pass the model instance directly instead of a string
    agent = create_agent(
        model=llm,
        tools=list(config.tools) if config.tools else None,
        system_prompt=system_prompt,
    )

    return agent


# Pre-defined agent configurations
GENERAL_AGENT_CONFIG = AgentConfig(
    name="general_assistant",
    description="General DevOps AI assistant for answering questions and querying DevOps data",
    system_prompt=GENERAL_ASSISTANT_PROMPT,
    tools=ALL_TOOLS,  # Include all tools for querying backend
    model="gpt-4-turbo",
    temperature=0.5,
    max_iterations=10,
)


def get_general_agent(context: str | None = None) -> Any:
    """Get a general assistant agent with backend query tools."""
    return create_agent_from_config(GENERAL_AGENT_CONFIG, context=context)
