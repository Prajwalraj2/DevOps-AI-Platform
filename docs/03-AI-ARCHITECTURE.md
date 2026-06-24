# AI Architecture - Complete Deep Dive

## Overview

The AI layer is the "brain" of the DevOps AI Platform. It powers natural language interactions, automated incident investigation, intelligent recommendations, and autonomous operations.

---

## Table of Contents

1. [AI System Overview](#1-ai-system-overview)
2. [Technology Stack](#2-technology-stack)
3. [AI Orchestrator](#3-ai-orchestrator)
4. [LLM Gateway](#4-llm-gateway)
5. [AI Agents](#5-ai-agents)
6. [Tool Framework](#6-tool-framework)
7. [RAG Pipeline](#7-rag-pipeline)
8. [Prompt Engineering](#8-prompt-engineering)
9. [Guardrails & Safety](#9-guardrails--safety)
10. [ML Models](#10-ml-models)

---

## 1. AI System Overview

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                                    AI LAYER                                             │
├─────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                         │
│  ┌─────────────────────────────────────────────────────────────────────────────────┐   │
│  │                            AI ORCHESTRATOR                                       │   │
│  │                         (Python / FastAPI)                                       │   │
│  │                                                                                   │   │
│  │   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐         │   │
│  │   │   Request   │   │   Context   │   │    Agent    │   │  Response   │         │   │
│  │   │   Router    │──▶│   Builder   │──▶│   Executor  │──▶│  Streamer   │         │   │
│  │   └─────────────┘   └─────────────┘   └─────────────┘   └─────────────┘         │   │
│  │         │                  │                 │                                    │   │
│  │         │                  │                 │                                    │   │
│  │         ▼                  ▼                 ▼                                    │   │
│  │   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐                           │   │
│  │   │   Intent    │   │     RAG     │   │    Tool     │                           │   │
│  │   │  Classifier │   │   Pipeline  │   │   Executor  │                           │   │
│  │   └─────────────┘   └─────────────┘   └─────────────┘                           │   │
│  │                                                                                   │   │
│  └─────────────────────────────────────────────────────────────────────────────────┘   │
│                                          │                                              │
│         ┌────────────────────────────────┼────────────────────────────────┐            │
│         │                                │                                │             │
│         ▼                                ▼                                ▼             │
│  ┌─────────────────┐          ┌─────────────────┐          ┌─────────────────┐        │
│  │   LLM GATEWAY   │          │   AI AGENTS     │          │   ML MODELS     │        │
│  │                 │          │                 │          │                 │        │
│  │  ┌───────────┐  │          │  ┌───────────┐  │          │  ┌───────────┐  │        │
│  │  │  OpenAI   │  │          │  │ Incident  │  │          │  │  Anomaly  │  │        │
│  │  │  GPT-4    │  │          │  │   Agent   │  │          │  │ Detector  │  │        │
│  │  └───────────┘  │          │  └───────────┘  │          │  └───────────┘  │        │
│  │  ┌───────────┐  │          │  ┌───────────┐  │          │  ┌───────────┐  │        │
│  │  │ Anthropic │  │          │  │  Deploy   │  │          │  │   Cost    │  │        │
│  │  │  Claude   │  │          │  │   Agent   │  │          │  │ Predictor │  │        │
│  │  └───────────┘  │          │  └───────────┘  │          │  └───────────┘  │        │
│  │  ┌───────────┐  │          │  ┌───────────┐  │          │  ┌───────────┐  │        │
│  │  │   Local   │  │          │  │   Cost    │  │          │  │   Risk    │  │        │
│  │  │   LLaMA   │  │          │  │   Agent   │  │          │  │  Scorer   │  │        │
│  │  └───────────┘  │          │  └───────────┘  │          │  └───────────┘  │        │
│  │                 │          │  ┌───────────┐  │          │                 │        │
│  │                 │          │  │ Security  │  │          │                 │        │
│  │                 │          │  │   Agent   │  │          │                 │        │
│  │                 │          │  └───────────┘  │          │                 │        │
│  └─────────────────┘          └─────────────────┘          └─────────────────┘        │
│                                                                                         │
├─────────────────────────────────────────────────────────────────────────────────────────┤
│                                    DATA STORES                                          │
│                                                                                         │
│  ┌─────────────────┐          ┌─────────────────┐          ┌─────────────────┐        │
│  │  VECTOR DB      │          │     REDIS       │          │   POSTGRESQL    │        │
│  │  (Embeddings)   │          │   (Cache)       │          │   (Sessions)    │        │
│  │                 │          │                 │          │                 │        │
│  │  • Documents    │          │  • LLM Cache    │          │  • Chat History │        │
│  │  • Runbooks     │          │  • Session      │          │  • Agent Runs   │        │
│  │  • Incidents    │          │  • Rate Limits  │          │  • Feedback     │        │
│  │  • Logs         │          │                 │          │                 │        │
│  └─────────────────┘          └─────────────────┘          └─────────────────┘        │
│                                                                                         │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

### Request Flow

```
User: "Why is the checkout service slow?"
                    │
                    ▼
┌─────────────────────────────────────────────────────────────────┐
│ 1. BACKEND (Node.js)                                            │
│    POST /api/v1/ai/chat                                         │
│    - Authenticate user                                          │
│    - Get user context (org, workspace, permissions)             │
│    - Forward to AI Orchestrator                                 │
└─────────────────────────────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────────────┐
│ 2. AI ORCHESTRATOR                                              │
│    a) Intent Classification                                     │
│       → "incident_investigation"                                │
│                                                                 │
│    b) Context Assembly                                          │
│       → Fetch: service details, recent metrics, logs            │
│       → RAG: similar past incidents                             │
│                                                                 │
│    c) Agent Selection                                           │
│       → IncidentInvestigatorAgent                               │
└─────────────────────────────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────────────┐
│ 3. AGENT EXECUTION                                              │
│    IncidentInvestigatorAgent                                    │
│                                                                 │
│    Loop:                                                        │
│    ├── Think: "I need to check recent metrics"                  │
│    ├── Tool: query_metrics(checkout-service, latency, 1h)       │
│    ├── Result: p99 latency spiked to 2.3s at 10:45 AM          │
│    │                                                            │
│    ├── Think: "Need to correlate with deployments"              │
│    ├── Tool: get_deployments(checkout-service, 24h)             │
│    ├── Result: v2.3.1 deployed at 10:42 AM                      │
│    │                                                            │
│    ├── Think: "Check what changed in that deploy"               │
│    ├── Tool: get_deployment_diff(deploy_123)                    │
│    ├── Result: New database query added                         │
│    │                                                            │
│    └── Conclude: Root cause identified                          │
└─────────────────────────────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────────────┐
│ 4. RESPONSE (Streamed)                                          │
│                                                                 │
│    "The checkout service latency spike started at 10:45 AM,     │
│     shortly after deployment v2.3.1 at 10:42 AM.                │
│                                                                 │
│     Root Cause: A new database query was added that scans       │
│     the entire orders table without an index.                   │
│                                                                 │
│     Evidence:                                                   │
│     - p99 latency: 450ms → 2.3s                                │
│     - Database query time: 15ms → 1.8s                         │
│                                                                 │
│     Recommended Actions:                                        │
│     1. Add index on orders.customer_id                          │
│     2. Or rollback to v2.3.0                                   │
│                                                                 │
│     [Rollback Now] [Create Index PR] [Ignore]"                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. Technology Stack

### Core Technologies

| Component | Technology | Purpose |
|-----------|------------|---------|
| **Framework** | FastAPI | High-performance async Python API |
| **Agent Framework** | LangChain `create_agent` + Middleware | Agent creation with explicit control flow |
| **State Management** | LangGraph (internal) | Used internally by `create_agent` for state management |
| **LLM Library** | LangChain | LLM orchestration, tools, chains |
| **Vector DB** | Pinecone / Weaviate / pgvector | Embeddings storage and retrieval |
| **Embeddings** | OpenAI / Sentence Transformers | Text to vector conversion |
| **Cache** | Redis | LLM response caching |
| **Queue** | Celery / BullMQ | Background AI tasks |
| **Monitoring** | LangSmith / Langfuse | LLM observability |

### Why `create_agent` + Middleware?

We chose LangChain's `create_agent` with middleware pattern over alternatives like custom orchestrators or Deep Agents for several reasons:

1. **Explicit Control**: Middleware gives us fine-grained control over the agent execution flow
2. **Debuggability**: Clear execution path makes debugging and monitoring easier
3. **Flexibility**: Easy to add custom logic (guardrails, logging, approval flows) at any stage
4. **Production-Ready**: Battle-tested in production environments
5. **LangGraph Under the Hood**: `create_agent` uses LangGraph internally for state management, giving us the benefits without complexity
6. **Future-Proof**: Can evolve to use more LangGraph features or Deep Agents for specific complex scenarios if needed

### Python Dependencies

```python
# requirements.txt

# Core Framework
fastapi==0.109.0
uvicorn[standard]==0.27.0
pydantic==2.5.0
pydantic-settings==2.1.0

# LLM & AI - LangChain Ecosystem
langchain==0.2.0
langchain-core==0.2.0
langgraph==0.1.0                # Used internally by create_agent
langchain-openai==0.1.0
langchain-anthropic==0.1.0
langchain-community==0.2.0
openai==1.30.0
anthropic==0.25.0
tiktoken==0.7.0

# Vector Database
pinecone-client==3.0.0
# or
weaviate-client==4.4.0
# or
pgvector==0.2.4

# Embeddings
sentence-transformers==2.3.0

# ML Models
scikit-learn==1.4.0
numpy==1.26.0
pandas==2.2.0
prophet==1.1.5          # Time series forecasting
xgboost==2.0.3          # Gradient boosting

# Database
asyncpg==0.29.0
sqlalchemy[asyncio]==2.0.25
redis==5.0.1

# HTTP Client
httpx==0.26.0
aiohttp==3.9.1

# Utilities
python-dotenv==1.0.0
tenacity==8.2.3         # Retry logic
structlog==24.1.0       # Structured logging
prometheus-client==0.19.0

# Testing
pytest==8.0.0
pytest-asyncio==0.23.0
pytest-cov==4.1.0

# Development
black==24.1.0
ruff==0.1.14
mypy==1.8.0
```

### Project Structure

```
ai-service/
├── src/
│   ├── main.py                         # FastAPI application entry
│   ├── config.py                       # Configuration management
│   │
│   ├── api/                            # API Layer
│   │   ├── __init__.py
│   │   ├── routes/
│   │   │   ├── __init__.py
│   │   │   ├── health.py               # Health endpoints
│   │   │   ├── chat.py                 # Chat endpoints
│   │   │   ├── agents.py               # Agent endpoints
│   │   │   └── embeddings.py           # Embedding endpoints
│   │   │
│   │   ├── middleware/
│   │   │   ├── __init__.py
│   │   │   ├── auth.py                 # Authentication
│   │   │   ├── rate_limit.py           # Rate limiting
│   │   │   └── logging.py              # Request logging
│   │   │
│   │   └── schemas/
│   │       ├── __init__.py
│   │       ├── chat.py                 # Chat request/response schemas
│   │       ├── agents.py               # Agent schemas
│   │       └── common.py               # Common schemas
│   │
│   ├── orchestrator/                   # AI Orchestrator
│   │   ├── __init__.py
│   │   ├── orchestrator.py             # Main orchestrator
│   │   ├── intent_classifier.py        # Intent detection
│   │   ├── context_builder.py          # Context assembly
│   │   └── response_formatter.py       # Response formatting
│   │
│   ├── agents/                         # AI Agents
│   │   ├── __init__.py
│   │   ├── base_agent.py               # Base agent class
│   │   ├── incident_agent.py           # Incident investigation
│   │   ├── deployment_agent.py         # Deployment assistance
│   │   ├── cost_agent.py               # Cost optimization
│   │   ├── security_agent.py           # Security analysis
│   │   ├── infrastructure_agent.py     # Infrastructure help
│   │   └── general_agent.py            # General queries
│   │
│   ├── tools/                          # Agent Tools
│   │   ├── __init__.py
│   │   ├── base_tool.py                # Base tool class
│   │   ├── metrics_tools.py            # Query metrics
│   │   ├── logs_tools.py               # Query logs
│   │   ├── kubernetes_tools.py         # K8s operations
│   │   ├── deployment_tools.py         # Deployment operations
│   │   ├── incident_tools.py           # Incident operations
│   │   ├── cloud_tools.py              # Cloud operations
│   │   └── code_tools.py               # Code generation
│   │
│   ├── llm/                            # LLM Gateway
│   │   ├── __init__.py
│   │   ├── gateway.py                  # LLM gateway router
│   │   ├── providers/
│   │   │   ├── __init__.py
│   │   │   ├── openai_provider.py
│   │   │   ├── anthropic_provider.py
│   │   │   └── local_provider.py
│   │   ├── cache.py                    # Response caching
│   │   └── token_counter.py            # Token management
│   │
│   ├── rag/                            # RAG Pipeline
│   │   ├── __init__.py
│   │   ├── retriever.py                # Document retrieval
│   │   ├── embedder.py                 # Text embedding
│   │   ├── chunker.py                  # Document chunking
│   │   └── reranker.py                 # Result reranking
│   │
│   ├── ml/                             # ML Models
│   │   ├── __init__.py
│   │   ├── anomaly_detector.py
│   │   ├── cost_predictor.py
│   │   ├── risk_scorer.py
│   │   └── capacity_planner.py
│   │
│   ├── prompts/                        # Prompt Templates
│   │   ├── __init__.py
│   │   ├── system_prompts.py
│   │   ├── agent_prompts.py
│   │   └── templates/
│   │       ├── incident_investigation.txt
│   │       ├── deployment_analysis.txt
│   │       ├── cost_optimization.txt
│   │       └── code_generation.txt
│   │
│   ├── guardrails/                     # Safety & Guardrails
│   │   ├── __init__.py
│   │   ├── input_validator.py          # Input sanitization
│   │   ├── output_validator.py         # Output checking
│   │   ├── action_approver.py          # Action approval logic
│   │   └── pii_detector.py             # PII detection
│   │
│   ├── db/                             # Database
│   │   ├── __init__.py
│   │   ├── session.py                  # DB session
│   │   ├── models.py                   # SQLAlchemy models
│   │   └── repositories/
│   │       ├── chat_repository.py
│   │       └── agent_run_repository.py
│   │
│   └── utils/                          # Utilities
│       ├── __init__.py
│       ├── logger.py                   # Logging config
│       ├── metrics.py                  # Prometheus metrics
│       └── helpers.py                  # Helper functions
│
├── tests/                              # Tests
│   ├── unit/
│   ├── integration/
│   └── conftest.py
│
├── Dockerfile
├── docker-compose.yml
├── requirements.txt
├── pyproject.toml
└── README.md
```

---

## 3. AI Orchestrator

The orchestrator is the central coordinator that routes requests, assembles context, and manages agent execution. It leverages LangChain's `create_agent` with middleware for explicit control flow.

### Architecture Decision: `create_agent` + Middleware

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         AGENT EXECUTION FLOW                                 │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   User Request                                                              │
│       │                                                                     │
│       ▼                                                                     │
│   ┌─────────────────────────────────────────────────────────────────────┐  │
│   │                        MIDDLEWARE STACK                              │  │
│   │                                                                     │  │
│   │   ┌───────────────┐                                                 │  │
│   │   │ Input Guard   │ ──▶ Validate input, block injection attempts   │  │
│   │   └───────┬───────┘                                                 │  │
│   │           │                                                         │  │
│   │           ▼                                                         │  │
│   │   ┌───────────────┐                                                 │  │
│   │   │ Context       │ ──▶ Inject RAG context, chat history           │  │
│   │   │ Enrichment    │                                                 │  │
│   │   └───────┬───────┘                                                 │  │
│   │           │                                                         │  │
│   │           ▼                                                         │  │
│   │   ┌───────────────┐                                                 │  │
│   │   │ create_agent  │ ──▶ LangChain agent with tools (uses LangGraph)│  │
│   │   │ Execution     │                                                 │  │
│   │   └───────┬───────┘                                                 │  │
│   │           │                                                         │  │
│   │           ▼                                                         │  │
│   │   ┌───────────────┐                                                 │  │
│   │   │ Tool          │ ──▶ Intercept tool calls for approval/logging  │  │
│   │   │ Interceptor   │                                                 │  │
│   │   └───────┬───────┘                                                 │  │
│   │           │                                                         │  │
│   │           ▼                                                         │  │
│   │   ┌───────────────┐                                                 │  │
│   │   │ Output Guard  │ ──▶ Sanitize response, redact PII              │  │
│   │   └───────────────┘                                                 │  │
│   │                                                                     │  │
│   └─────────────────────────────────────────────────────────────────────┘  │
│       │                                                                     │
│       ▼                                                                     │
│   Response (Streamed)                                                       │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Orchestrator Implementation

```python
# src/orchestrator/orchestrator.py

from typing import AsyncGenerator, Optional, Callable
from pydantic import BaseModel
from structlog import get_logger

from langchain.agents import create_tool_calling_agent, AgentExecutor
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.messages import HumanMessage, AIMessage

from .intent_classifier import IntentClassifier, Intent
from .context_builder import ContextBuilder
from .middleware import MiddlewareStack, InputGuardMiddleware, ContextMiddleware, OutputGuardMiddleware
from ..agents import get_agent_config_for_intent
from ..llm import get_langchain_llm
from ..guardrails import InputValidator, OutputValidator

logger = get_logger()


class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None
    context: Optional[dict] = None  # Current UI context (selected service, incident, etc.)


class ChatResponse(BaseModel):
    message: str
    agent_used: str
    tool_calls: list[dict] = []
    suggestions: list[dict] = []
    metadata: dict = {}


class AIOrchestrator:
    """
    Main AI orchestrator that coordinates:
    1. Intent classification
    2. Context assembly
    3. Agent creation using LangChain's create_agent
    4. Middleware-based execution pipeline
    5. Response streaming
    
    Uses LangChain's create_agent + middleware pattern for explicit control.
    """

    def __init__(
        self,
        intent_classifier: IntentClassifier,
        context_builder: ContextBuilder,
        input_validator: InputValidator,
        output_validator: OutputValidator,
    ):
        self.intent_classifier = intent_classifier
        self.context_builder = context_builder
        self.input_validator = input_validator
        self.output_validator = output_validator
        
        # Initialize middleware stack
        self.middleware = MiddlewareStack([
            InputGuardMiddleware(input_validator),
            ContextMiddleware(context_builder),
            OutputGuardMiddleware(output_validator),
        ])

    async def process_message(
        self,
        request: ChatRequest,
        user_context: dict,  # User info, org, permissions
    ) -> AsyncGenerator[str, None]:
        """
        Process a chat message and stream the response.
        Uses LangChain's create_agent with middleware for control.
        """
        log = logger.bind(
            session_id=request.session_id,
            user_id=user_context.get("user_id"),
        )
        
        # 1. Run input middleware (validation)
        validation_result = await self.middleware.run_input(request.message)
        if not validation_result.is_valid:
            yield f"I can't help with that request: {validation_result.reason}"
            return

        # 2. Classify intent
        intent = await self.intent_classifier.classify(
            message=request.message,
            context=request.context,
        )
        log.info("Intent classified", intent=intent.name, confidence=intent.confidence)

        # 3. Build context via middleware
        assembled_context = await self.context_builder.build(
            message=request.message,
            intent=intent,
            user_context=user_context,
            ui_context=request.context,
            session_id=request.session_id,
        )

        # 4. Get agent configuration for this intent
        agent_config = get_agent_config_for_intent(
            intent=intent,
            user_permissions=user_context.get("permissions", []),
        )

        # 5. Create LangChain agent using create_agent
        agent_executor = self._create_agent_executor(
            agent_config=agent_config,
            context=assembled_context,
        )

        # 6. Execute agent and stream response
        async for event in agent_executor.astream_events(
            {"input": request.message, "chat_history": assembled_context.chat_history},
            version="v2",
        ):
            if event["event"] == "on_chat_model_stream":
                chunk = event["data"]["chunk"].content
                if chunk:
                    # Run output middleware (sanitization)
                    validated_chunk = await self.middleware.run_output(chunk)
                    yield validated_chunk
            
            elif event["event"] == "on_tool_start":
                tool_name = event["name"]
                log.info("Tool started", tool=tool_name)
                yield f"\n🔧 Using {tool_name}...\n"
            
            elif event["event"] == "on_tool_end":
                tool_name = event["name"]
                log.info("Tool completed", tool=tool_name)

        log.info("Request completed", agent=agent_config.name)

    def _create_agent_executor(
        self,
        agent_config: "AgentConfig",
        context: "AssembledContext",
    ) -> AgentExecutor:
        """
        Create a LangChain agent executor using create_tool_calling_agent.
        """
        # Get LLM (configured for the org/model preferences)
        llm = get_langchain_llm(
            model=agent_config.model,
            temperature=agent_config.temperature,
        )

        # Build prompt with system message and context
        prompt = ChatPromptTemplate.from_messages([
            ("system", agent_config.system_prompt),
            ("system", self._format_context(context)),
            MessagesPlaceholder(variable_name="chat_history"),
            ("human", "{input}"),
            MessagesPlaceholder(variable_name="agent_scratchpad"),
        ])

        # Create the agent using LangChain's create_tool_calling_agent
        agent = create_tool_calling_agent(
            llm=llm,
            tools=agent_config.tools,
            prompt=prompt,
        )

        # Wrap in AgentExecutor with configuration
        return AgentExecutor(
            agent=agent,
            tools=agent_config.tools,
            verbose=True,
            max_iterations=agent_config.max_iterations,
            return_intermediate_steps=True,
            handle_parsing_errors=True,
        )

    def _format_context(self, context: "AssembledContext") -> str:
        """Format assembled context for the prompt."""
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


class IntentClassifier:
    """
    Classifies user intent to route to the appropriate agent.
    Uses a combination of keyword matching and LLM classification.
    """

    INTENTS = {
        "incident_investigation": [
            "why is", "what's wrong", "investigate", "root cause",
            "error", "failing", "down", "slow", "latency", "outage"
        ],
        "deployment_query": [
            "deploy", "release", "rollback", "pipeline", "ci/cd",
            "version", "canary", "promote"
        ],
        "cost_analysis": [
            "cost", "spend", "expensive", "budget", "optimize",
            "waste", "savings", "bill"
        ],
        "security_query": [
            "vulnerability", "cve", "security", "compliance",
            "audit", "secrets", "exposure"
        ],
        "infrastructure_query": [
            "kubernetes", "k8s", "pod", "container", "cluster",
            "node", "terraform", "infrastructure", "ec2", "rds"
        ],
        "code_generation": [
            "generate", "create", "write", "dockerfile", "manifest",
            "terraform", "yaml", "script"
        ],
        "general": []  # Default fallback
    }

    def __init__(self, llm: LLMGateway):
        self.llm = llm

    async def classify(
        self,
        message: str,
        context: Optional[dict] = None
    ) -> Intent:
        """
        Classify the intent of a user message.
        """
        message_lower = message.lower()

        # Quick keyword-based classification
        for intent, keywords in self.INTENTS.items():
            if any(keyword in message_lower for keyword in keywords):
                return Intent(name=intent, confidence=0.85)

        # Fall back to LLM classification for ambiguous cases
        return await self._llm_classify(message, context)

    async def _llm_classify(
        self,
        message: str,
        context: Optional[dict]
    ) -> Intent:
        """Use LLM for intent classification when keywords don't match."""
        
        prompt = f"""Classify the following user message into one of these intents:
- incident_investigation: Questions about errors, outages, performance issues
- deployment_query: Questions about deployments, releases, pipelines
- cost_analysis: Questions about cloud costs, optimization
- security_query: Questions about security, vulnerabilities, compliance
- infrastructure_query: Questions about infrastructure, Kubernetes, cloud resources
- code_generation: Requests to generate code, configs, manifests
- general: General questions that don't fit above categories

User message: {message}

Respond with just the intent name."""

        response = await self.llm.complete(
            prompt=prompt,
            model="gpt-3.5-turbo",  # Use fast model for classification
            max_tokens=50,
            temperature=0,
        )

        intent_name = response.strip().lower().replace(" ", "_")
        
        # Validate intent
        if intent_name not in self.INTENTS:
            intent_name = "general"

        return Intent(name=intent_name, confidence=0.75)
```

### Middleware Stack Implementation

```python
# src/orchestrator/middleware.py

from typing import Optional, Any
from dataclasses import dataclass
from abc import ABC, abstractmethod
from structlog import get_logger

logger = get_logger()


@dataclass
class MiddlewareResult:
    is_valid: bool
    data: Any = None
    reason: Optional[str] = None


class BaseMiddleware(ABC):
    """Base class for middleware components."""
    
    @abstractmethod
    async def process_input(self, data: Any) -> MiddlewareResult:
        """Process input before agent execution."""
        pass
    
    @abstractmethod
    async def process_output(self, data: Any) -> Any:
        """Process output after agent execution."""
        pass


class InputGuardMiddleware(BaseMiddleware):
    """Validates and sanitizes user input."""
    
    def __init__(self, validator: "InputValidator"):
        self.validator = validator
    
    async def process_input(self, message: str) -> MiddlewareResult:
        result = await self.validator.validate(message)
        return MiddlewareResult(
            is_valid=result.is_valid,
            data=message,
            reason=result.reason,
        )
    
    async def process_output(self, data: Any) -> Any:
        return data  # Pass through


class ContextMiddleware(BaseMiddleware):
    """Enriches requests with RAG context."""
    
    def __init__(self, context_builder: "ContextBuilder"):
        self.context_builder = context_builder
    
    async def process_input(self, data: Any) -> MiddlewareResult:
        return MiddlewareResult(is_valid=True, data=data)
    
    async def process_output(self, data: Any) -> Any:
        return data


class ToolInterceptorMiddleware(BaseMiddleware):
    """Intercepts tool calls for approval and logging."""
    
    def __init__(self, action_approver: "ActionApprover"):
        self.action_approver = action_approver
        self.tool_calls: list[dict] = []
    
    async def process_input(self, data: Any) -> MiddlewareResult:
        return MiddlewareResult(is_valid=True, data=data)
    
    async def intercept_tool_call(
        self,
        tool_name: str,
        arguments: dict,
        user_permissions: list[str],
    ) -> MiddlewareResult:
        """Check if tool call should proceed or needs approval."""
        approval = await self.action_approver.check(
            tool_name=tool_name,
            arguments=arguments,
            user_permissions=user_permissions,
        )
        
        self.tool_calls.append({
            "tool": tool_name,
            "arguments": arguments,
            "requires_approval": approval.requires_approval,
        })
        
        if approval.requires_approval:
            return MiddlewareResult(
                is_valid=False,
                reason=f"Action requires approval: {approval.reason}",
            )
        
        return MiddlewareResult(is_valid=True)
    
    async def process_output(self, data: Any) -> Any:
        return data


class OutputGuardMiddleware(BaseMiddleware):
    """Sanitizes and validates agent output."""
    
    def __init__(self, validator: "OutputValidator"):
        self.validator = validator
    
    async def process_input(self, data: Any) -> MiddlewareResult:
        return MiddlewareResult(is_valid=True, data=data)
    
    async def process_output(self, output: str) -> str:
        return await self.validator.validate(output)


class MiddlewareStack:
    """Manages a stack of middleware for agent execution."""
    
    def __init__(self, middlewares: list[BaseMiddleware]):
        self.middlewares = middlewares
    
    async def run_input(self, data: Any) -> MiddlewareResult:
        """Run all middleware input processors."""
        current_data = data
        
        for middleware in self.middlewares:
            result = await middleware.process_input(current_data)
            if not result.is_valid:
                return result
            current_data = result.data
        
        return MiddlewareResult(is_valid=True, data=current_data)
    
    async def run_output(self, data: Any) -> Any:
        """Run all middleware output processors (in reverse order)."""
        current_data = data
        
        for middleware in reversed(self.middlewares):
            current_data = await middleware.process_output(current_data)
        
        return current_data
```

### Context Builder

```python
# src/orchestrator/context_builder.py

from typing import Optional
from dataclasses import dataclass
from structlog import get_logger

from ..rag import Retriever
from ..db.repositories import ChatRepository

logger = get_logger()


@dataclass
class AssembledContext:
    """Context assembled for agent execution."""
    
    # User & Permissions
    user_id: str
    organization_id: str
    workspace_id: Optional[str]
    permissions: list[str]
    
    # Conversation History
    chat_history: list[dict]
    
    # Retrieved Context (RAG)
    relevant_documents: list[dict]
    similar_incidents: list[dict]
    relevant_runbooks: list[dict]
    
    # Current State
    selected_service: Optional[dict]
    selected_incident: Optional[dict]
    active_alerts: list[dict]
    recent_deployments: list[dict]
    
    # Raw data for tools
    raw_context: dict


class ContextBuilder:
    """
    Builds context for agent execution by:
    1. Loading chat history
    2. Fetching relevant documents (RAG)
    3. Getting current system state
    4. Assembling structured context
    """

    def __init__(
        self,
        retriever: Retriever,
        chat_repository: ChatRepository,
        backend_client: "BackendAPIClient",
    ):
        self.retriever = retriever
        self.chat_repo = chat_repository
        self.backend = backend_client

    async def build(
        self,
        message: str,
        intent: "Intent",
        user_context: dict,
        ui_context: Optional[dict],
        session_id: Optional[str],
    ) -> AssembledContext:
        """
        Build complete context for agent execution.
        """
        # 1. Get chat history
        chat_history = []
        if session_id:
            chat_history = await self.chat_repo.get_history(
                session_id=session_id,
                limit=10  # Last 10 messages
            )

        # 2. Retrieve relevant documents (RAG)
        relevant_docs = await self.retriever.retrieve(
            query=message,
            filters={
                "organization_id": user_context["organization_id"],
                "type": self._get_doc_types_for_intent(intent),
            },
            top_k=5,
        )

        # 3. Get similar past incidents (if incident-related)
        similar_incidents = []
        if intent.name == "incident_investigation":
            similar_incidents = await self.retriever.retrieve(
                query=message,
                filters={
                    "organization_id": user_context["organization_id"],
                    "type": "incident",
                },
                top_k=3,
            )

        # 4. Get relevant runbooks
        relevant_runbooks = await self.retriever.retrieve(
            query=message,
            filters={
                "organization_id": user_context["organization_id"],
                "type": "runbook",
            },
            top_k=3,
        )

        # 5. Get current state from backend
        selected_service = None
        selected_incident = None
        active_alerts = []
        recent_deployments = []

        if ui_context:
            # Fetch service details if one is selected
            if ui_context.get("service_id"):
                selected_service = await self.backend.get_service(
                    ui_context["service_id"]
                )
                # Also get recent deployments for this service
                recent_deployments = await self.backend.get_deployments(
                    service_id=ui_context["service_id"],
                    limit=5,
                )

            # Fetch incident details if viewing one
            if ui_context.get("incident_id"):
                selected_incident = await self.backend.get_incident(
                    ui_context["incident_id"]
                )

        # 6. Get active alerts
        active_alerts = await self.backend.get_alerts(
            organization_id=user_context["organization_id"],
            status="firing",
            limit=10,
        )

        return AssembledContext(
            user_id=user_context["user_id"],
            organization_id=user_context["organization_id"],
            workspace_id=user_context.get("workspace_id"),
            permissions=user_context.get("permissions", []),
            chat_history=chat_history,
            relevant_documents=relevant_docs,
            similar_incidents=similar_incidents,
            relevant_runbooks=relevant_runbooks,
            selected_service=selected_service,
            selected_incident=selected_incident,
            active_alerts=active_alerts,
            recent_deployments=recent_deployments,
            raw_context={
                "ui_context": ui_context,
                "user_context": user_context,
            }
        )

    def _get_doc_types_for_intent(self, intent: "Intent") -> list[str]:
        """Get document types relevant for the intent."""
        type_mapping = {
            "incident_investigation": ["incident", "runbook", "documentation"],
            "deployment_query": ["deployment", "pipeline", "documentation"],
            "cost_analysis": ["cost_report", "documentation"],
            "security_query": ["security_scan", "policy", "documentation"],
            "infrastructure_query": ["infrastructure", "terraform", "documentation"],
            "code_generation": ["template", "documentation"],
            "general": ["documentation"],
        }
        return type_mapping.get(intent.name, ["documentation"])
```

---

*Continued in 03-AI-ARCHITECTURE-PART2.md*
