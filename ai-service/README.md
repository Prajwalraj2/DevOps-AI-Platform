# AI Service - DevOps AI Platform

AI-powered assistant for DevOps operations using LangChain agents with middleware.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         AI SERVICE                               │
│                       (Python/FastAPI)                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│   API Layer (FastAPI)                                            │
│       │                                                          │
│       ▼                                                          │
│   Orchestrator                                                   │
│       │                                                          │
│       ├── Intent Classifier                                      │
│       ├── Context Builder                                        │
│       └── Agent Executor                                         │
│               │                                                  │
│               ▼                                                  │
│   ┌─────────────────────────────────────────────────────────┐   │
│   │           create_agent + Middleware Stack                │   │
│   │                                                          │   │
│   │   InputGuard → Context → Agent Loop → OutputGuard       │   │
│   │                             ↓                            │   │
│   │                    LLM ←→ Tool Execution                 │   │
│   └─────────────────────────────────────────────────────────┘   │
│                                                                  │
│   Specialized Agent Configs:                                     │
│   • Incident Investigator                                        │
│   • Deployment Advisor                                           │
│   • Cost Optimizer                                               │
│   • Security Analyst                                             │
│   • General Assistant                                            │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## Tech Stack

- **Framework**: FastAPI
- **Agent Framework**: LangChain v1 `create_agent` + Middleware
- **LLM Providers**: OpenAI, Anthropic
- **Runtime**: LangGraph (under the hood)

## Setup

### Prerequisites

- Python 3.12+
- [uv](https://docs.astral.sh/uv/) package manager

### Installation

```bash
# Install dependencies
uv sync

# Copy environment file
cp .env.example .env

# Edit .env with your API keys
```

### Running

```bash
# Development mode (with auto-reload)
uv run uvicorn src.main:app --reload --port 8000

# Or using the main module
uv run python -m src.main
```

### API Docs

- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## Project Structure

```
ai-service/
├── src/
│   ├── main.py              # FastAPI app entry
│   ├── config.py            # Settings management
│   │
│   ├── api/                 # API Layer
│   │   ├── routes/          # Endpoint handlers
│   │   ├── middleware/      # Request middleware
│   │   └── schemas/         # Pydantic schemas
│   │
│   ├── orchestrator/        # AI Orchestrator
│   │   ├── orchestrator.py  # Main coordinator
│   │   ├── intent.py        # Intent classification
│   │   └── context.py       # Context building
│   │
│   ├── agents/              # Agent Configurations
│   │   ├── configs/         # Per-agent configs
│   │   └── middleware/      # Agent middleware
│   │
│   ├── tools/               # LangChain Tools
│   │   ├── metrics.py       # Query metrics
│   │   ├── logs.py          # Search logs
│   │   └── kubernetes.py    # K8s operations
│   │
│   ├── llm/                 # LLM Gateway
│   │   ├── gateway.py       # Multi-provider router
│   │   └── providers/       # Provider implementations
│   │
│   ├── prompts/             # Prompt Templates
│   │   └── templates/       # Text templates
│   │
│   ├── guardrails/          # Safety & Validation
│   │   ├── input.py         # Input validation
│   │   └── output.py        # Output sanitization
│   │
│   └── utils/               # Utilities
│       └── logger.py        # Structured logging
│
├── tests/                   # Tests
├── pyproject.toml          # Dependencies
└── .env.example            # Environment template
```

## Development

```bash
# Install dev dependencies
uv sync --all-extras

# Run tests
uv run pytest

# Type checking
uv run mypy src

# Linting
uv run ruff check src
```
