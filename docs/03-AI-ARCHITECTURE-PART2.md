# AI Architecture - Part 2: LLM Gateway & Agents

## 4. LLM Gateway

The LLM Gateway abstracts multiple LLM providers, handles caching, rate limiting, and failover.

### Gateway Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              LLM GATEWAY                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   Request ──▶ ┌─────────────┐    ┌─────────────┐    ┌─────────────┐        │
│               │   Router    │───▶│   Cache     │───▶│  Provider   │        │
│               │             │    │   Check     │    │  Selector   │        │
│               └─────────────┘    └─────────────┘    └──────┬──────┘        │
│                                                             │               │
│                                        ┌────────────────────┼───────────┐  │
│                                        │                    │           │  │
│                                        ▼                    ▼           ▼  │
│                                  ┌──────────┐        ┌──────────┐ ┌──────────┐
│                                  │  OpenAI  │        │Anthropic │ │  Local   │
│                                  │  GPT-4   │        │  Claude  │ │  LLaMA   │
│                                  └──────────┘        └──────────┘ └──────────┘
│                                        │                    │           │  │
│                                        └────────────────────┼───────────┘  │
│                                                             │               │
│                                                             ▼               │
│                                                    ┌─────────────┐         │
│   Response ◀────────────────────────────────────── │  Response   │         │
│                                                    │  Formatter  │         │
│                                                    └─────────────┘         │
│                                                                             │
│   Features:                                                                 │
│   • Multi-provider support (OpenAI, Anthropic, Local)                      │
│   • Semantic caching (Redis)                                               │
│   • Automatic failover                                                     │
│   • Rate limiting per org                                                  │
│   • Token counting & cost tracking                                         │
│   • Streaming support                                                      │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### LLM Gateway Implementation

```python
# src/llm/gateway.py

from typing import AsyncGenerator, Optional, Literal
from dataclasses import dataclass
from enum import Enum
import asyncio
from structlog import get_logger
from tenacity import retry, stop_after_attempt, wait_exponential

from .providers import OpenAIProvider, AnthropicProvider, LocalProvider
from .cache import LLMCache
from .token_counter import TokenCounter

logger = get_logger()


class LLMProvider(str, Enum):
    OPENAI = "openai"
    ANTHROPIC = "anthropic"
    LOCAL = "local"


@dataclass
class LLMRequest:
    prompt: str
    model: Optional[str] = None
    max_tokens: int = 2000
    temperature: float = 0.7
    stream: bool = False
    system_prompt: Optional[str] = None
    
    # Routing preferences
    preferred_provider: Optional[LLMProvider] = None
    require_fast: bool = False  # Use faster model
    require_cheap: bool = False  # Use cheaper model


@dataclass
class LLMResponse:
    content: str
    model: str
    provider: LLMProvider
    tokens_used: int
    latency_ms: int
    cached: bool = False
    cost_usd: float = 0.0


class LLMGateway:
    """
    Central gateway for all LLM interactions.
    Handles routing, caching, failover, and cost tracking.
    """

    # Model capabilities and costs
    MODEL_CONFIG = {
        # OpenAI
        "gpt-4-turbo": {
            "provider": LLMProvider.OPENAI,
            "context_window": 128000,
            "cost_per_1k_input": 0.01,
            "cost_per_1k_output": 0.03,
            "speed": "medium",
            "quality": "high",
        },
        "gpt-4": {
            "provider": LLMProvider.OPENAI,
            "context_window": 8192,
            "cost_per_1k_input": 0.03,
            "cost_per_1k_output": 0.06,
            "speed": "slow",
            "quality": "high",
        },
        "gpt-3.5-turbo": {
            "provider": LLMProvider.OPENAI,
            "context_window": 16385,
            "cost_per_1k_input": 0.0005,
            "cost_per_1k_output": 0.0015,
            "speed": "fast",
            "quality": "medium",
        },
        # Anthropic
        "claude-3-opus": {
            "provider": LLMProvider.ANTHROPIC,
            "context_window": 200000,
            "cost_per_1k_input": 0.015,
            "cost_per_1k_output": 0.075,
            "speed": "slow",
            "quality": "highest",
        },
        "claude-3-sonnet": {
            "provider": LLMProvider.ANTHROPIC,
            "context_window": 200000,
            "cost_per_1k_input": 0.003,
            "cost_per_1k_output": 0.015,
            "speed": "medium",
            "quality": "high",
        },
        "claude-3-haiku": {
            "provider": LLMProvider.ANTHROPIC,
            "context_window": 200000,
            "cost_per_1k_input": 0.00025,
            "cost_per_1k_output": 0.00125,
            "speed": "fast",
            "quality": "medium",
        },
        # Local
        "llama-3-70b": {
            "provider": LLMProvider.LOCAL,
            "context_window": 8192,
            "cost_per_1k_input": 0.0,
            "cost_per_1k_output": 0.0,
            "speed": "medium",
            "quality": "high",
        },
    }

    # Default model selection
    DEFAULT_MODEL = "gpt-4-turbo"
    FAST_MODEL = "gpt-3.5-turbo"
    CHEAP_MODEL = "claude-3-haiku"

    def __init__(
        self,
        openai_provider: OpenAIProvider,
        anthropic_provider: AnthropicProvider,
        local_provider: Optional[LocalProvider],
        cache: LLMCache,
        token_counter: TokenCounter,
    ):
        self.providers = {
            LLMProvider.OPENAI: openai_provider,
            LLMProvider.ANTHROPIC: anthropic_provider,
            LLMProvider.LOCAL: local_provider,
        }
        self.cache = cache
        self.token_counter = token_counter

    async def complete(
        self,
        prompt: str,
        model: Optional[str] = None,
        max_tokens: int = 2000,
        temperature: float = 0.7,
        system_prompt: Optional[str] = None,
        use_cache: bool = True,
        organization_id: Optional[str] = None,
    ) -> LLMResponse:
        """
        Get a completion from an LLM.
        """
        # Select model
        model = model or self.DEFAULT_MODEL
        model_config = self.MODEL_CONFIG.get(model, self.MODEL_CONFIG[self.DEFAULT_MODEL])
        provider = model_config["provider"]

        # Check cache
        if use_cache:
            cached = await self.cache.get(prompt, model, system_prompt)
            if cached:
                logger.info("Cache hit", model=model)
                return LLMResponse(
                    content=cached,
                    model=model,
                    provider=provider,
                    tokens_used=0,
                    latency_ms=0,
                    cached=True,
                )

        # Call provider with retry
        start_time = asyncio.get_event_loop().time()
        
        try:
            response = await self._call_provider(
                provider=provider,
                model=model,
                prompt=prompt,
                max_tokens=max_tokens,
                temperature=temperature,
                system_prompt=system_prompt,
            )
        except Exception as e:
            # Failover to backup provider
            logger.warning("Provider failed, trying failover", provider=provider, error=str(e))
            response = await self._failover(
                failed_provider=provider,
                model=model,
                prompt=prompt,
                max_tokens=max_tokens,
                temperature=temperature,
                system_prompt=system_prompt,
            )

        latency_ms = int((asyncio.get_event_loop().time() - start_time) * 1000)

        # Count tokens and calculate cost
        input_tokens = self.token_counter.count(prompt + (system_prompt or ""))
        output_tokens = self.token_counter.count(response)
        cost = self._calculate_cost(model, input_tokens, output_tokens)

        # Cache response
        if use_cache:
            await self.cache.set(prompt, model, system_prompt, response)

        # Track usage
        await self._track_usage(
            organization_id=organization_id,
            model=model,
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            cost=cost,
        )

        return LLMResponse(
            content=response,
            model=model,
            provider=provider,
            tokens_used=input_tokens + output_tokens,
            latency_ms=latency_ms,
            cost_usd=cost,
        )

    async def stream(
        self,
        prompt: str,
        model: Optional[str] = None,
        max_tokens: int = 2000,
        temperature: float = 0.7,
        system_prompt: Optional[str] = None,
    ) -> AsyncGenerator[str, None]:
        """
        Stream a completion from an LLM.
        """
        model = model or self.DEFAULT_MODEL
        model_config = self.MODEL_CONFIG.get(model, self.MODEL_CONFIG[self.DEFAULT_MODEL])
        provider = model_config["provider"]

        provider_instance = self.providers[provider]
        
        async for chunk in provider_instance.stream(
            model=model,
            prompt=prompt,
            max_tokens=max_tokens,
            temperature=temperature,
            system_prompt=system_prompt,
        ):
            yield chunk

    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=1, max=10),
    )
    async def _call_provider(
        self,
        provider: LLMProvider,
        model: str,
        prompt: str,
        max_tokens: int,
        temperature: float,
        system_prompt: Optional[str],
    ) -> str:
        """Call a specific provider with retries."""
        provider_instance = self.providers[provider]
        if not provider_instance:
            raise ValueError(f"Provider {provider} not configured")

        return await provider_instance.complete(
            model=model,
            prompt=prompt,
            max_tokens=max_tokens,
            temperature=temperature,
            system_prompt=system_prompt,
        )

    async def _failover(
        self,
        failed_provider: LLMProvider,
        model: str,
        prompt: str,
        max_tokens: int,
        temperature: float,
        system_prompt: Optional[str],
    ) -> str:
        """Failover to backup provider."""
        # Define failover order
        failover_order = [
            LLMProvider.OPENAI,
            LLMProvider.ANTHROPIC,
            LLMProvider.LOCAL,
        ]
        
        for backup_provider in failover_order:
            if backup_provider == failed_provider:
                continue
            if not self.providers.get(backup_provider):
                continue

            try:
                # Get equivalent model for backup provider
                backup_model = self._get_equivalent_model(model, backup_provider)
                return await self._call_provider(
                    provider=backup_provider,
                    model=backup_model,
                    prompt=prompt,
                    max_tokens=max_tokens,
                    temperature=temperature,
                    system_prompt=system_prompt,
                )
            except Exception:
                continue

        raise RuntimeError("All providers failed")

    def _get_equivalent_model(self, model: str, provider: LLMProvider) -> str:
        """Get equivalent model for a different provider."""
        equivalents = {
            # OpenAI -> Anthropic
            ("gpt-4-turbo", LLMProvider.ANTHROPIC): "claude-3-sonnet",
            ("gpt-4", LLMProvider.ANTHROPIC): "claude-3-opus",
            ("gpt-3.5-turbo", LLMProvider.ANTHROPIC): "claude-3-haiku",
            # Anthropic -> OpenAI
            ("claude-3-opus", LLMProvider.OPENAI): "gpt-4",
            ("claude-3-sonnet", LLMProvider.OPENAI): "gpt-4-turbo",
            ("claude-3-haiku", LLMProvider.OPENAI): "gpt-3.5-turbo",
        }
        return equivalents.get((model, provider), self.DEFAULT_MODEL)

    def _calculate_cost(self, model: str, input_tokens: int, output_tokens: int) -> float:
        """Calculate cost for a completion."""
        config = self.MODEL_CONFIG.get(model, {})
        input_cost = (input_tokens / 1000) * config.get("cost_per_1k_input", 0)
        output_cost = (output_tokens / 1000) * config.get("cost_per_1k_output", 0)
        return input_cost + output_cost

    async def _track_usage(
        self,
        organization_id: Optional[str],
        model: str,
        input_tokens: int,
        output_tokens: int,
        cost: float,
    ):
        """Track LLM usage for billing and analytics."""
        # This would write to a database or metrics system
        logger.info(
            "LLM usage",
            organization_id=organization_id,
            model=model,
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            cost_usd=cost,
        )
```

### OpenAI Provider

```python
# src/llm/providers/openai_provider.py

from typing import AsyncGenerator, Optional
from openai import AsyncOpenAI
from structlog import get_logger

logger = get_logger()


class OpenAIProvider:
    """OpenAI API provider."""

    def __init__(self, api_key: str):
        self.client = AsyncOpenAI(api_key=api_key)

    async def complete(
        self,
        model: str,
        prompt: str,
        max_tokens: int = 2000,
        temperature: float = 0.7,
        system_prompt: Optional[str] = None,
    ) -> str:
        """Get a completion from OpenAI."""
        messages = []
        
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        
        messages.append({"role": "user", "content": prompt})

        response = await self.client.chat.completions.create(
            model=model,
            messages=messages,
            max_tokens=max_tokens,
            temperature=temperature,
        )

        return response.choices[0].message.content

    async def stream(
        self,
        model: str,
        prompt: str,
        max_tokens: int = 2000,
        temperature: float = 0.7,
        system_prompt: Optional[str] = None,
    ) -> AsyncGenerator[str, None]:
        """Stream a completion from OpenAI."""
        messages = []
        
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        
        messages.append({"role": "user", "content": prompt})

        stream = await self.client.chat.completions.create(
            model=model,
            messages=messages,
            max_tokens=max_tokens,
            temperature=temperature,
            stream=True,
        )

        async for chunk in stream:
            if chunk.choices[0].delta.content:
                yield chunk.choices[0].delta.content
```

---

## 5. AI Agents

Agents are specialized AI assistants that use LangChain's `create_agent` with tools to accomplish tasks.

### Agent Framework with `create_agent`

We use LangChain's `create_tool_calling_agent` which internally leverages LangGraph for state management, giving us a clean API while maintaining the benefits of explicit control through our middleware stack.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        AGENT ARCHITECTURE (LangChain)                        │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   User Query + Context                                                      │
│       │                                                                     │
│       ▼                                                                     │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │                    create_tool_calling_agent                        │   │
│   │                                                                     │   │
│   │   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐              │   │
│   │   │   System    │   │  LangChain  │   │ Middleware  │              │   │
│   │   │   Prompt    │   │    Tools    │   │   Stack     │              │   │
│   │   └─────────────┘   └─────────────┘   └─────────────┘              │   │
│   │                                                                     │   │
│   │            LANGGRAPH STATE MACHINE (Internal)                       │   │
│   │   ┌─────────────────────────────────────────────────────────────┐  │   │
│   │   │                                                             │  │   │
│   │   │   LLM Reasoning  →   Tool Calling   →   Result Processing   │  │   │
│   │   │        │                  │                    │            │  │   │
│   │   │        └──────────────────┴────────────────────┘            │  │   │
│   │   │              (Automatic loop until completion)               │  │   │
│   │   │                                                             │  │   │
│   │   └─────────────────────────────────────────────────────────────┘  │   │
│   │                                                                     │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│   SPECIALIZED AGENT CONFIGS (Same pattern, different prompts/tools):        │
│   ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐          │
│   │  Incident   │ │ Deployment  │ │    Cost     │ │  Security   │          │
│   │   Config    │ │   Config    │ │   Config    │ │   Config    │          │
│   └─────────────┘ └─────────────┘ └─────────────┘ └─────────────┘          │
│   ┌─────────────┐ ┌─────────────┐                                          │
│   │   Infra     │ │  General    │                                          │
│   │   Config    │ │   Config    │                                          │
│   └─────────────┘ └─────────────┘                                          │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Agent Configuration Pattern

Instead of creating separate agent classes, we use configuration objects that define agent behavior. The `create_tool_calling_agent` from LangChain handles the actual execution.

```python
# src/agents/config.py

from dataclasses import dataclass, field
from typing import Optional
from langchain_core.tools import BaseTool


@dataclass
class AgentConfig:
    """
    Configuration for a specialized agent.
    
    Instead of inheritance, we use composition - each agent type
    is defined by its configuration, and create_agent handles execution.
    """
    name: str
    description: str
    system_prompt: str
    tools: list[BaseTool]
    model: str = "gpt-4-turbo"
    temperature: float = 0.3
    max_iterations: int = 10
    
    # Optional customizations
    require_approval_for: list[str] = field(default_factory=list)
    allowed_permissions: list[str] = field(default_factory=list)


# src/agents/tools_registry.py

from typing import Optional
from langchain_core.tools import tool, StructuredTool
from structlog import get_logger

logger = get_logger()


def create_metrics_tool(backend_client: "BackendAPIClient") -> StructuredTool:
    """Create the metrics query tool."""
    
    @tool
    async def query_metrics(
        service: str,
        metric: str,
        time_range: str,
        aggregation: str = "avg"
    ) -> dict:
        """
        Query metrics for a service or resource.
        Use this to check CPU, memory, latency, error rates, and other metrics.
        
        Args:
            service: Service name to query metrics for
            metric: Metric name (e.g., 'latency_p99', 'error_rate', 'cpu_usage')
            time_range: Time range (e.g., '1h', '24h', '7d')
            aggregation: Aggregation function (avg, max, min, sum)
        
        Returns:
            Metric data with current value, trend, and data points
        """
        from datetime import datetime, timedelta
        
        end_time = datetime.utcnow()
        # Parse time range
        unit = time_range[-1]
        value = int(time_range[:-1])
        if unit == "h":
            start_time = end_time - timedelta(hours=value)
        elif unit == "d":
            start_time = end_time - timedelta(days=value)
        else:
            start_time = end_time - timedelta(hours=1)
        
        result = await backend_client.query_metrics(
            service=service,
            metric=metric,
            start_time=start_time,
            end_time=end_time,
            aggregation=aggregation,
        )
        
        return {
            "service": service,
            "metric": metric,
            "current_value": result.get("current"),
            "average": result.get("average"),
            "trend": result.get("trend"),
            "anomaly_detected": result.get("anomaly", False),
        }
    
    return query_metrics


def create_logs_tool(backend_client: "BackendAPIClient") -> StructuredTool:
    """Create the logs search tool."""
    
    @tool
    async def search_logs(
        query: str,
        time_range: str,
        service: Optional[str] = None,
        level: str = "all",
        limit: int = 20,
    ) -> dict:
        """
        Search logs for a service or across all services.
        Use this to find error messages, stack traces, and debug information.
        
        Args:
            query: Search query (supports keywords, phrases)
            time_range: Time range (e.g., '1h', '24h')
            service: Service name to search logs for (optional)
            level: Log level filter (error, warn, info, all)
            limit: Maximum number of results
        
        Returns:
            Matching log entries with timestamps
        """
        result = await backend_client.search_logs(
            query=query,
            service=service,
            level=level if level != "all" else None,
            time_range=time_range,
            limit=limit,
        )
        
        return {
            "query": query,
            "total_matches": result.get("total", 0),
            "logs": [
                {
                    "timestamp": log.get("timestamp"),
                    "level": log.get("level"),
                    "service": log.get("service"),
                    "message": log.get("message")[:500],
                }
                for log in result.get("logs", [])
            ],
        }
    
    return search_logs


def create_deployments_tool(backend_client: "BackendAPIClient") -> StructuredTool:
    """Create the deployments tool."""
    
    @tool
    async def get_deployments(
        service: str,
        time_range: str,
        limit: int = 10,
    ) -> dict:
        """
        Get recent deployments for a service.
        Use this to correlate incidents with recent changes.
        
        Args:
            service: Service name
            time_range: Time range to look back (e.g., '24h', '7d')
            limit: Maximum number of deployments
        
        Returns:
            Deployment history with versions, timestamps, and status
        """
        result = await backend_client.get_deployments(
            service=service,
            time_range=time_range,
            limit=limit,
        )
        
        return {
            "service": service,
            "deployments": [
                {
                    "id": d.get("id"),
                    "version": d.get("version"),
                    "deployed_at": d.get("started_at"),
                    "status": d.get("status"),
                    "triggered_by": d.get("triggered_by"),
                    "commit_message": d.get("commit_message"),
                }
                for d in result.get("deployments", [])
            ]
        }
    
    return get_deployments


def create_kubernetes_tools(backend_client: "BackendAPIClient") -> list[StructuredTool]:
    """Create Kubernetes-related tools."""
    
    @tool
    async def get_pod_status(
        cluster: str,
        namespace: str,
        deployment: Optional[str] = None,
    ) -> dict:
        """
        Get status of pods for a deployment.
        Returns pod names, status, restarts, and resource usage.
        
        Args:
            cluster: Kubernetes cluster name
            namespace: Kubernetes namespace
            deployment: Deployment name (optional)
        """
        result = await backend_client.get_pods(
            cluster=cluster,
            namespace=namespace,
            deployment=deployment,
        )
        
        return {
            "cluster": cluster,
            "namespace": namespace,
            "pods": [
                {
                    "name": p.get("name"),
                    "status": p.get("status"),
                    "ready": p.get("ready"),
                    "restarts": p.get("restarts"),
                    "cpu_usage": p.get("cpu_usage"),
                    "memory_usage": p.get("memory_usage"),
                }
                for p in result.get("pods", [])
            ]
        }
    
    @tool
    async def scale_deployment(
        cluster: str,
        namespace: str,
        deployment: str,
        replicas: int,
    ) -> dict:
        """
        Scale a Kubernetes deployment to a specified number of replicas.
        CAUTION: This modifies production systems. Requires approval for production.
        
        Args:
            cluster: Kubernetes cluster name
            namespace: Kubernetes namespace
            deployment: Deployment name
            replicas: Target number of replicas
        """
        result = await backend_client.scale_deployment(
            cluster=cluster,
            namespace=namespace,
            deployment=deployment,
            replicas=replicas,
        )
        
        return {
            "success": result.get("success", False),
            "deployment": deployment,
            "previous_replicas": result.get("previous_replicas"),
            "current_replicas": result.get("current_replicas"),
            "message": result.get("message"),
        }
    
    return [get_pod_status, scale_deployment]
```

### Agent Configurations

```python
# src/agents/configs/incident_config.py

from ..config import AgentConfig
from ..tools_registry import (
    create_metrics_tool,
    create_logs_tool,
    create_deployments_tool,
    create_kubernetes_tools,
)
from ...prompts.system_prompts import INCIDENT_INVESTIGATOR_PROMPT


def create_incident_agent_config(backend_client: "BackendAPIClient") -> AgentConfig:
    """Create configuration for the incident investigation agent."""
    
    # Gather all tools for incident investigation
    tools = [
        create_metrics_tool(backend_client),
        create_logs_tool(backend_client),
        create_deployments_tool(backend_client),
        *create_kubernetes_tools(backend_client),
    ]
    
    return AgentConfig(
        name="incident_investigator",
        description="Investigates incidents, correlates data, and identifies root causes",
        system_prompt=INCIDENT_INVESTIGATOR_PROMPT,
        tools=tools,
        model="gpt-4-turbo",
        temperature=0.3,
        max_iterations=15,  # Allow more iterations for complex investigations
        require_approval_for=["scale_deployment", "restart_pods"],
    )


# src/agents/configs/deployment_config.py

from ..config import AgentConfig
from ..tools_registry import create_deployments_tool, create_metrics_tool
from ...prompts.system_prompts import DEPLOYMENT_ADVISOR_PROMPT


def create_deployment_agent_config(backend_client: "BackendAPIClient") -> AgentConfig:
    """Create configuration for the deployment advisor agent."""
    
    # Additional deployment-specific tools would be added here
    tools = [
        create_deployments_tool(backend_client),
        create_metrics_tool(backend_client),
        # create_rollback_tool(backend_client),
        # create_canary_tool(backend_client),
    ]
    
    return AgentConfig(
        name="deployment_advisor",
        description="Assists with safe deployments, risk assessment, and rollbacks",
        system_prompt=DEPLOYMENT_ADVISOR_PROMPT,
        tools=tools,
        model="gpt-4-turbo",
        temperature=0.2,  # Lower temperature for more consistent advice
        max_iterations=10,
        require_approval_for=["trigger_deployment", "rollback_deployment"],
    )


# src/agents/configs/cost_config.py

from ..config import AgentConfig
from ...prompts.system_prompts import COST_OPTIMIZER_PROMPT


def create_cost_agent_config(backend_client: "BackendAPIClient") -> AgentConfig:
    """Create configuration for the cost optimization agent."""
    
    # Cost-specific tools would be defined here
    tools = [
        # create_cost_query_tool(backend_client),
        # create_resource_recommendations_tool(backend_client),
        # create_reserved_instance_tool(backend_client),
    ]
    
    return AgentConfig(
        name="cost_optimizer",
        description="Analyzes cloud costs and provides optimization recommendations",
        system_prompt=COST_OPTIMIZER_PROMPT,
        tools=tools,
        model="gpt-4-turbo",
        temperature=0.3,
        max_iterations=10,
    )
```

### Agent Factory with `create_agent`

```python
# src/agents/__init__.py

from typing import Optional
from dataclasses import dataclass

from langchain.agents import create_tool_calling_agent, AgentExecutor
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.messages import BaseMessage

from .config import AgentConfig
from .configs.incident_config import create_incident_agent_config
from .configs.deployment_config import create_deployment_agent_config
from .configs.cost_config import create_cost_agent_config
from ..llm import get_langchain_llm


@dataclass
class AgentContext:
    """Context passed to the agent."""
    user_id: str
    organization_id: str
    permissions: list[str]
    chat_history: list[BaseMessage]
    relevant_documents: list[dict]
    selected_service: Optional[dict] = None
    selected_incident: Optional[dict] = None


def get_agent_config_for_intent(
    intent: "Intent",
    user_permissions: list[str],
    backend_client: "BackendAPIClient" = None,
) -> AgentConfig:
    """
    Factory function to get the appropriate agent configuration based on intent.
    
    Returns an AgentConfig that will be used with create_tool_calling_agent.
    """
    # Map intents to config factories
    config_factories = {
        "incident_investigation": create_incident_agent_config,
        "deployment_query": create_deployment_agent_config,
        "cost_analysis": create_cost_agent_config,
        # "security_query": create_security_agent_config,
        # "infrastructure_query": create_infrastructure_agent_config,
        # "general": create_general_agent_config,
    }

    factory = config_factories.get(intent.name)
    
    if factory and backend_client:
        return factory(backend_client)
    
    # Fallback to general agent config
    return AgentConfig(
        name="general_assistant",
        description="General DevOps AI assistant",
        system_prompt="You are a helpful DevOps AI assistant.",
        tools=[],
        model="gpt-4-turbo",
        temperature=0.5,
    )


def create_agent_executor(
    config: AgentConfig,
    context: AgentContext,
) -> AgentExecutor:
    """
    Create an AgentExecutor using LangChain's create_tool_calling_agent.
    
    This is the main entry point for agent execution. It:
    1. Gets the appropriate LLM
    2. Builds the prompt template with context
    3. Creates the agent using create_tool_calling_agent
    4. Wraps in AgentExecutor for execution management
    """
    # Get LangChain LLM
    llm = get_langchain_llm(
        model=config.model,
        temperature=config.temperature,
    )
    
    # Build prompt template
    prompt = ChatPromptTemplate.from_messages([
        ("system", config.system_prompt),
        ("system", _format_context(context)),
        MessagesPlaceholder(variable_name="chat_history"),
        ("human", "{input}"),
        MessagesPlaceholder(variable_name="agent_scratchpad"),
    ])
    
    # Create agent using LangChain's create_tool_calling_agent
    # This internally uses LangGraph for state management
    agent = create_tool_calling_agent(
        llm=llm,
        tools=config.tools,
        prompt=prompt,
    )
    
    # Wrap in AgentExecutor for execution management
    return AgentExecutor(
        agent=agent,
        tools=config.tools,
        verbose=True,
        max_iterations=config.max_iterations,
        return_intermediate_steps=True,
        handle_parsing_errors=True,
    )


def _format_context(context: AgentContext) -> str:
    """Format context for the system prompt."""
    sections = []
    
    if context.selected_service:
        service = context.selected_service
        sections.append(f"""Current Service Context:
- Name: {service.get('name')}
- Health: {service.get('health_status')}
- Tier: {service.get('tier')}""")
    
    if context.selected_incident:
        incident = context.selected_incident
        sections.append(f"""Current Incident Context:
- ID: {incident.get('id')}
- Title: {incident.get('title')}
- Severity: {incident.get('severity')}
- Status: {incident.get('status')}""")
    
    if context.relevant_documents:
        docs = "\n".join([
            f"- {doc.get('title', 'Document')}: {doc.get('content', '')[:200]}..."
            for doc in context.relevant_documents[:3]
        ])
        sections.append(f"Relevant Documentation:\n{docs}")
    
    return "\n\n".join(sections) if sections else "No additional context available."


# src/llm/__init__.py

from langchain_openai import ChatOpenAI
from langchain_anthropic import ChatAnthropic


def get_langchain_llm(
    model: str = "gpt-4-turbo",
    temperature: float = 0.3,
    **kwargs,
):
    """
    Get a LangChain LLM instance based on model name.
    """
    if model.startswith("gpt"):
        return ChatOpenAI(
            model=model,
            temperature=temperature,
            **kwargs,
        )
    elif model.startswith("claude"):
        return ChatAnthropic(
            model=model,
            temperature=temperature,
            **kwargs,
        )
    else:
        # Default to OpenAI
        return ChatOpenAI(
            model="gpt-4-turbo",
            temperature=temperature,
            **kwargs,
        )
```

### Custom Middleware for Tool Approval

```python
# src/agents/middleware/tool_approval.py

from typing import Any, Callable
from langchain_core.callbacks import BaseCallbackHandler
from structlog import get_logger

logger = get_logger()


class ToolApprovalCallback(BaseCallbackHandler):
    """
    Callback handler that intercepts tool calls for approval.
    
    This middleware integrates with our approval system to:
    1. Check if a tool requires approval
    2. Request approval for high-risk actions
    3. Block or allow tool execution
    """
    
    def __init__(
        self,
        action_approver: "ActionApprover",
        user_permissions: list[str],
        on_approval_needed: Callable[[str, dict], bool] = None,
    ):
        self.action_approver = action_approver
        self.user_permissions = user_permissions
        self.on_approval_needed = on_approval_needed
        self.blocked_tools: list[str] = []
    
    async def on_tool_start(
        self,
        serialized: dict,
        input_str: str,
        **kwargs,
    ) -> None:
        """Called when a tool is about to be executed."""
        tool_name = serialized.get("name", "")
        
        # Check if approval is needed
        approval = await self.action_approver.check(
            tool_name=tool_name,
            arguments=kwargs.get("arguments", {}),
            user_permissions=self.user_permissions,
        )
        
        if approval.requires_approval:
            logger.warning(
                "Tool requires approval",
                tool=tool_name,
                reason=approval.reason,
            )
            
            # If approval callback is provided, request approval
            if self.on_approval_needed:
                approved = await self.on_approval_needed(tool_name, kwargs)
                if not approved:
                    self.blocked_tools.append(tool_name)
                    raise ToolBlockedError(
                        f"Tool '{tool_name}' blocked: {approval.reason}"
                    )
            else:
                self.blocked_tools.append(tool_name)
                raise ToolBlockedError(
                    f"Tool '{tool_name}' requires approval: {approval.reason}"
                )
    
    def on_tool_end(self, output: str, **kwargs) -> None:
        """Called when a tool finishes execution."""
        logger.info("Tool completed", output_preview=output[:100])


class ToolBlockedError(Exception):
    """Raised when a tool is blocked by the approval system."""
    pass
```

---

## 6. Tool Framework

Tools are the interfaces through which agents interact with external systems.

### Base Tool

```python
# src/tools/base_tool.py

from abc import ABC, abstractmethod
from typing import Any, Optional
from pydantic import BaseModel
from structlog import get_logger

logger = get_logger()


class BaseTool(ABC):
    """Base class for all agent tools."""

    name: str
    description: str
    parameters_schema: dict  # JSON Schema for parameters

    @abstractmethod
    async def execute(self, **kwargs) -> Any:
        """Execute the tool with given parameters."""
        pass

    def validate_parameters(self, **kwargs) -> bool:
        """Validate parameters against schema."""
        # Basic validation - can be enhanced with jsonschema
        required = self.parameters_schema.get("required", [])
        for param in required:
            if param not in kwargs:
                raise ValueError(f"Missing required parameter: {param}")
        return True
```

### Metrics Query Tool

```python
# src/tools/metrics_tools.py

from typing import Optional, Literal
from datetime import datetime, timedelta
from .base_tool import BaseTool


class QueryMetricsTool(BaseTool):
    """Tool to query metrics from observability systems."""

    name = "query_metrics"
    description = """Query metrics for a service or resource.
    Use this to check CPU, memory, latency, error rates, and other metrics.
    Returns time-series data with timestamps and values."""
    
    parameters_schema = {
        "type": "object",
        "properties": {
            "service": {
                "type": "string",
                "description": "Service name to query metrics for"
            },
            "metric": {
                "type": "string",
                "description": "Metric name (e.g., 'latency_p99', 'error_rate', 'cpu_usage', 'memory_usage')"
            },
            "time_range": {
                "type": "string",
                "description": "Time range (e.g., '1h', '24h', '7d')"
            },
            "aggregation": {
                "type": "string",
                "description": "Aggregation function (avg, max, min, sum)",
                "default": "avg"
            }
        },
        "required": ["service", "metric", "time_range"]
    }

    def __init__(self, backend_client: "BackendAPIClient"):
        self.backend = backend_client

    async def execute(
        self,
        service: str,
        metric: str,
        time_range: str,
        aggregation: str = "avg",
    ) -> dict:
        """Query metrics from the backend."""
        
        # Parse time range
        end_time = datetime.utcnow()
        start_time = self._parse_time_range(time_range, end_time)

        # Query backend
        result = await self.backend.query_metrics(
            service=service,
            metric=metric,
            start_time=start_time,
            end_time=end_time,
            aggregation=aggregation,
        )

        # Format result for agent consumption
        return {
            "service": service,
            "metric": metric,
            "time_range": time_range,
            "current_value": result.get("current"),
            "average": result.get("average"),
            "max": result.get("max"),
            "min": result.get("min"),
            "trend": result.get("trend"),  # "increasing", "decreasing", "stable"
            "anomaly_detected": result.get("anomaly", False),
            "data_points": result.get("data_points", [])[:10],  # Limit for context
        }

    def _parse_time_range(self, time_range: str, end_time: datetime) -> datetime:
        """Parse time range string to datetime."""
        unit = time_range[-1]
        value = int(time_range[:-1])
        
        if unit == "h":
            return end_time - timedelta(hours=value)
        elif unit == "d":
            return end_time - timedelta(days=value)
        elif unit == "m":
            return end_time - timedelta(minutes=value)
        else:
            return end_time - timedelta(hours=1)


class SearchLogsTool(BaseTool):
    """Tool to search logs."""

    name = "search_logs"
    description = """Search logs for a service or across all services.
    Use this to find error messages, stack traces, and debug information.
    Returns matching log entries with timestamps."""
    
    parameters_schema = {
        "type": "object",
        "properties": {
            "query": {
                "type": "string",
                "description": "Search query (supports keywords, phrases, regex)"
            },
            "service": {
                "type": "string",
                "description": "Service name to search logs for (optional)"
            },
            "level": {
                "type": "string",
                "description": "Log level filter (error, warn, info)",
                "default": "all"
            },
            "time_range": {
                "type": "string",
                "description": "Time range (e.g., '1h', '24h')"
            },
            "limit": {
                "type": "integer",
                "description": "Maximum number of results",
                "default": 20
            }
        },
        "required": ["query", "time_range"]
    }

    def __init__(self, backend_client: "BackendAPIClient"):
        self.backend = backend_client

    async def execute(
        self,
        query: str,
        time_range: str,
        service: Optional[str] = None,
        level: str = "all",
        limit: int = 20,
    ) -> dict:
        """Search logs."""
        
        result = await self.backend.search_logs(
            query=query,
            service=service,
            level=level if level != "all" else None,
            time_range=time_range,
            limit=limit,
        )

        return {
            "query": query,
            "total_matches": result.get("total", 0),
            "logs": [
                {
                    "timestamp": log.get("timestamp"),
                    "level": log.get("level"),
                    "service": log.get("service"),
                    "message": log.get("message")[:500],  # Truncate long messages
                }
                for log in result.get("logs", [])
            ],
            "patterns": result.get("patterns", []),  # Common patterns found
        }


class GetDeploymentsTool(BaseTool):
    """Tool to get deployment history."""

    name = "get_deployments"
    description = """Get recent deployments for a service.
    Use this to correlate incidents with recent changes.
    Returns deployment history with versions, timestamps, and status."""
    
    parameters_schema = {
        "type": "object",
        "properties": {
            "service": {
                "type": "string",
                "description": "Service name"
            },
            "time_range": {
                "type": "string",
                "description": "Time range to look back (e.g., '24h', '7d')"
            },
            "limit": {
                "type": "integer",
                "description": "Maximum number of deployments to return",
                "default": 10
            }
        },
        "required": ["service", "time_range"]
    }

    def __init__(self, backend_client: "BackendAPIClient"):
        self.backend = backend_client

    async def execute(
        self,
        service: str,
        time_range: str,
        limit: int = 10,
    ) -> dict:
        """Get deployment history."""
        
        result = await self.backend.get_deployments(
            service=service,
            time_range=time_range,
            limit=limit,
        )

        return {
            "service": service,
            "deployments": [
                {
                    "id": d.get("id"),
                    "version": d.get("version"),
                    "deployed_at": d.get("started_at"),
                    "status": d.get("status"),
                    "triggered_by": d.get("triggered_by"),
                    "commit_message": d.get("commit_message"),
                    "changes_count": d.get("changes_count"),
                }
                for d in result.get("deployments", [])
            ]
        }
```

### Kubernetes Tools

```python
# src/tools/kubernetes_tools.py

from typing import Optional, Literal
from .base_tool import BaseTool


class ScaleDeploymentTool(BaseTool):
    """Tool to scale a Kubernetes deployment."""

    name = "scale_deployment"
    description = """Scale a Kubernetes deployment to a specified number of replicas.
    Use this to scale up during high load or scale down to save resources.
    CAUTION: This modifies production systems."""
    
    parameters_schema = {
        "type": "object",
        "properties": {
            "cluster": {
                "type": "string",
                "description": "Kubernetes cluster name"
            },
            "namespace": {
                "type": "string",
                "description": "Kubernetes namespace"
            },
            "deployment": {
                "type": "string",
                "description": "Deployment name"
            },
            "replicas": {
                "type": "integer",
                "description": "Target number of replicas"
            }
        },
        "required": ["cluster", "namespace", "deployment", "replicas"]
    }
    
    # Mark as requiring approval
    requires_approval = True
    action_type = "write"

    def __init__(self, backend_client: "BackendAPIClient"):
        self.backend = backend_client

    async def execute(
        self,
        cluster: str,
        namespace: str,
        deployment: str,
        replicas: int,
    ) -> dict:
        """Scale a deployment."""
        
        result = await self.backend.scale_deployment(
            cluster=cluster,
            namespace=namespace,
            deployment=deployment,
            replicas=replicas,
        )

        return {
            "success": result.get("success", False),
            "deployment": deployment,
            "previous_replicas": result.get("previous_replicas"),
            "current_replicas": result.get("current_replicas"),
            "message": result.get("message"),
        }


class RestartPodsTool(BaseTool):
    """Tool to restart pods in a deployment."""

    name = "restart_pods"
    description = """Restart pods in a deployment by triggering a rolling restart.
    Use this to recover from stuck states or apply config changes.
    CAUTION: This may cause brief service interruption."""
    
    parameters_schema = {
        "type": "object",
        "properties": {
            "cluster": {
                "type": "string",
                "description": "Kubernetes cluster name"
            },
            "namespace": {
                "type": "string",
                "description": "Kubernetes namespace"
            },
            "deployment": {
                "type": "string",
                "description": "Deployment name"
            }
        },
        "required": ["cluster", "namespace", "deployment"]
    }
    
    requires_approval = True
    action_type = "write"

    def __init__(self, backend_client: "BackendAPIClient"):
        self.backend = backend_client

    async def execute(
        self,
        cluster: str,
        namespace: str,
        deployment: str,
    ) -> dict:
        """Restart pods."""
        
        result = await self.backend.restart_deployment(
            cluster=cluster,
            namespace=namespace,
            deployment=deployment,
        )

        return {
            "success": result.get("success", False),
            "deployment": deployment,
            "message": result.get("message"),
        }


class GetPodStatusTool(BaseTool):
    """Tool to get pod status."""

    name = "get_pod_status"
    description = """Get status of pods for a deployment.
    Returns pod names, status, restarts, and resource usage."""
    
    parameters_schema = {
        "type": "object",
        "properties": {
            "cluster": {
                "type": "string",
                "description": "Kubernetes cluster name"
            },
            "namespace": {
                "type": "string",
                "description": "Kubernetes namespace"
            },
            "deployment": {
                "type": "string",
                "description": "Deployment name (optional)"
            }
        },
        "required": ["cluster", "namespace"]
    }
    
    requires_approval = False
    action_type = "read"

    def __init__(self, backend_client: "BackendAPIClient"):
        self.backend = backend_client

    async def execute(
        self,
        cluster: str,
        namespace: str,
        deployment: Optional[str] = None,
    ) -> dict:
        """Get pod status."""
        
        result = await self.backend.get_pods(
            cluster=cluster,
            namespace=namespace,
            deployment=deployment,
        )

        return {
            "cluster": cluster,
            "namespace": namespace,
            "pods": [
                {
                    "name": p.get("name"),
                    "status": p.get("status"),
                    "ready": p.get("ready"),
                    "restarts": p.get("restarts"),
                    "age": p.get("age"),
                    "cpu_usage": p.get("cpu_usage"),
                    "memory_usage": p.get("memory_usage"),
                }
                for p in result.get("pods", [])
            ]
        }
```

---

*Continued in 03-AI-ARCHITECTURE-PART3.md*
