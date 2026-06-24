# AI Architecture - Part 3: RAG, Prompts, Guardrails & ML

## 7. RAG Pipeline

RAG (Retrieval Augmented Generation) provides context from organizational knowledge to the AI.

### RAG Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              RAG PIPELINE                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   INGESTION PIPELINE (Offline)                                              │
│   ┌─────────────────────────────────────────────────────────────────────┐  │
│   │                                                                     │  │
│   │   Documents    ──▶   Chunker    ──▶   Embedder   ──▶   Vector DB   │  │
│   │   (Runbooks,        (Split       (Generate         (Store          │  │
│   │    Docs, etc.)       chunks)      embeddings)        vectors)       │  │
│   │                                                                     │  │
│   └─────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│   RETRIEVAL PIPELINE (Online)                                               │
│   ┌─────────────────────────────────────────────────────────────────────┐  │
│   │                                                                     │  │
│   │   User Query                                                        │  │
│   │       │                                                             │  │
│   │       ▼                                                             │  │
│   │   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐              │  │
│   │   │   Query     │──▶│   Vector    │──▶│  Reranker   │              │  │
│   │   │  Embedder   │   │   Search    │   │  (Optional) │              │  │
│   │   └─────────────┘   └─────────────┘   └─────────────┘              │  │
│   │                                              │                      │  │
│   │                                              ▼                      │  │
│   │                                       ┌─────────────┐               │  │
│   │                                       │  Relevant   │               │  │
│   │                                       │  Documents  │               │  │
│   │                                       └─────────────┘               │  │
│   │                                                                     │  │
│   └─────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
│   DATA SOURCES:                                                             │
│   ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐         │
│   │  Runbooks   │ │Documentation│ │Past Incidents│ │  Terraform  │         │
│   └─────────────┘ └─────────────┘ └─────────────┘ └─────────────┘         │
│   ┌─────────────┐ ┌─────────────┐ ┌─────────────┐                         │
│   │   Configs   │ │  Postmortems│ │   Alerts    │                         │
│   └─────────────┘ └─────────────┘ └─────────────┘                         │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### RAG Implementation

```python
# src/rag/retriever.py

from typing import Optional
from dataclasses import dataclass
from structlog import get_logger

from .embedder import Embedder
from .reranker import Reranker

logger = get_logger()


@dataclass
class RetrievedDocument:
    """A document retrieved from the vector store."""
    id: str
    content: str
    metadata: dict
    score: float


class Retriever:
    """
    RAG retriever that finds relevant documents for a query.
    """

    def __init__(
        self,
        vector_store: "VectorStore",
        embedder: Embedder,
        reranker: Optional[Reranker] = None,
    ):
        self.vector_store = vector_store
        self.embedder = embedder
        self.reranker = reranker

    async def retrieve(
        self,
        query: str,
        filters: Optional[dict] = None,
        top_k: int = 5,
        rerank: bool = True,
    ) -> list[RetrievedDocument]:
        """
        Retrieve relevant documents for a query.
        
        Args:
            query: The search query
            filters: Metadata filters (e.g., organization_id, type)
            top_k: Number of documents to return
            rerank: Whether to rerank results
        """
        # Generate query embedding
        query_embedding = await self.embedder.embed(query)

        # Search vector store (retrieve more than needed for reranking)
        search_k = top_k * 3 if rerank and self.reranker else top_k
        
        results = await self.vector_store.search(
            embedding=query_embedding,
            filters=filters,
            top_k=search_k,
        )

        # Convert to RetrievedDocument objects
        documents = [
            RetrievedDocument(
                id=r["id"],
                content=r["content"],
                metadata=r["metadata"],
                score=r["score"],
            )
            for r in results
        ]

        # Rerank if enabled
        if rerank and self.reranker and len(documents) > top_k:
            documents = await self.reranker.rerank(
                query=query,
                documents=documents,
                top_k=top_k,
            )

        return documents[:top_k]


# src/rag/embedder.py

from typing import Union
import numpy as np
from openai import AsyncOpenAI


class Embedder:
    """
    Text embedder using OpenAI embeddings or local models.
    """

    def __init__(
        self,
        provider: str = "openai",
        model: str = "text-embedding-3-small",
        api_key: Optional[str] = None,
    ):
        self.provider = provider
        self.model = model
        
        if provider == "openai":
            self.client = AsyncOpenAI(api_key=api_key)
        elif provider == "local":
            from sentence_transformers import SentenceTransformer
            self.local_model = SentenceTransformer('all-MiniLM-L6-v2')

    async def embed(self, text: str) -> list[float]:
        """Generate embedding for a single text."""
        if self.provider == "openai":
            response = await self.client.embeddings.create(
                model=self.model,
                input=text,
            )
            return response.data[0].embedding
        else:
            # Local embedding
            embedding = self.local_model.encode(text)
            return embedding.tolist()

    async def embed_batch(self, texts: list[str]) -> list[list[float]]:
        """Generate embeddings for multiple texts."""
        if self.provider == "openai":
            response = await self.client.embeddings.create(
                model=self.model,
                input=texts,
            )
            return [item.embedding for item in response.data]
        else:
            embeddings = self.local_model.encode(texts)
            return embeddings.tolist()


# src/rag/chunker.py

from typing import Iterator
from dataclasses import dataclass


@dataclass
class Chunk:
    """A chunk of text with metadata."""
    content: str
    metadata: dict
    start_index: int
    end_index: int


class DocumentChunker:
    """
    Splits documents into chunks for embedding.
    Uses semantic chunking with overlap.
    """

    def __init__(
        self,
        chunk_size: int = 1000,
        chunk_overlap: int = 200,
        separator: str = "\n\n",
    ):
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap
        self.separator = separator

    def chunk(self, text: str, metadata: dict = None) -> Iterator[Chunk]:
        """
        Split text into overlapping chunks.
        """
        metadata = metadata or {}
        
        # First, split by separator (paragraphs)
        paragraphs = text.split(self.separator)
        
        current_chunk = []
        current_length = 0
        start_index = 0

        for para in paragraphs:
            para_length = len(para)
            
            # If adding this paragraph exceeds chunk size
            if current_length + para_length > self.chunk_size and current_chunk:
                # Yield current chunk
                chunk_text = self.separator.join(current_chunk)
                yield Chunk(
                    content=chunk_text,
                    metadata=metadata,
                    start_index=start_index,
                    end_index=start_index + len(chunk_text),
                )
                
                # Keep overlap (last few paragraphs)
                overlap_length = 0
                overlap_chunks = []
                for p in reversed(current_chunk):
                    if overlap_length + len(p) > self.chunk_overlap:
                        break
                    overlap_chunks.insert(0, p)
                    overlap_length += len(p)
                
                current_chunk = overlap_chunks
                current_length = overlap_length
                start_index = start_index + len(chunk_text) - overlap_length

            current_chunk.append(para)
            current_length += para_length

        # Yield remaining chunk
        if current_chunk:
            chunk_text = self.separator.join(current_chunk)
            yield Chunk(
                content=chunk_text,
                metadata=metadata,
                start_index=start_index,
                end_index=start_index + len(chunk_text),
            )


# src/rag/vector_store.py

from typing import Optional
from abc import ABC, abstractmethod


class VectorStore(ABC):
    """Abstract base class for vector stores."""

    @abstractmethod
    async def upsert(self, vectors: list[dict]) -> None:
        """Insert or update vectors."""
        pass

    @abstractmethod
    async def search(
        self,
        embedding: list[float],
        filters: Optional[dict] = None,
        top_k: int = 10,
    ) -> list[dict]:
        """Search for similar vectors."""
        pass

    @abstractmethod
    async def delete(self, ids: list[str]) -> None:
        """Delete vectors by ID."""
        pass


class PineconeVectorStore(VectorStore):
    """Pinecone implementation of vector store."""

    def __init__(self, api_key: str, index_name: str, environment: str):
        import pinecone
        pinecone.init(api_key=api_key, environment=environment)
        self.index = pinecone.Index(index_name)

    async def upsert(self, vectors: list[dict]) -> None:
        """Insert or update vectors in Pinecone."""
        # Format: [{"id": "...", "values": [...], "metadata": {...}}]
        self.index.upsert(vectors=vectors)

    async def search(
        self,
        embedding: list[float],
        filters: Optional[dict] = None,
        top_k: int = 10,
    ) -> list[dict]:
        """Search Pinecone."""
        results = self.index.query(
            vector=embedding,
            filter=filters,
            top_k=top_k,
            include_metadata=True,
        )
        
        return [
            {
                "id": match["id"],
                "score": match["score"],
                "content": match["metadata"].get("content", ""),
                "metadata": match["metadata"],
            }
            for match in results["matches"]
        ]

    async def delete(self, ids: list[str]) -> None:
        """Delete vectors from Pinecone."""
        self.index.delete(ids=ids)


class PgVectorStore(VectorStore):
    """PostgreSQL + pgvector implementation."""

    def __init__(self, connection_string: str):
        self.connection_string = connection_string

    async def upsert(self, vectors: list[dict]) -> None:
        """Insert vectors into PostgreSQL."""
        import asyncpg
        conn = await asyncpg.connect(self.connection_string)
        
        for v in vectors:
            await conn.execute("""
                INSERT INTO embeddings (id, embedding, content, metadata)
                VALUES ($1, $2, $3, $4)
                ON CONFLICT (id) DO UPDATE SET
                    embedding = EXCLUDED.embedding,
                    content = EXCLUDED.content,
                    metadata = EXCLUDED.metadata
            """, v["id"], v["values"], v.get("content"), v.get("metadata"))
        
        await conn.close()

    async def search(
        self,
        embedding: list[float],
        filters: Optional[dict] = None,
        top_k: int = 10,
    ) -> list[dict]:
        """Search using pgvector."""
        import asyncpg
        conn = await asyncpg.connect(self.connection_string)
        
        # Build filter clause
        filter_clause = ""
        filter_values = []
        if filters:
            conditions = []
            for i, (key, value) in enumerate(filters.items()):
                conditions.append(f"metadata->>'{key}' = ${i + 2}")
                filter_values.append(value)
            if conditions:
                filter_clause = "WHERE " + " AND ".join(conditions)

        query = f"""
            SELECT id, content, metadata,
                   1 - (embedding <=> $1) as score
            FROM embeddings
            {filter_clause}
            ORDER BY embedding <=> $1
            LIMIT {top_k}
        """
        
        rows = await conn.fetch(query, embedding, *filter_values)
        await conn.close()
        
        return [
            {
                "id": row["id"],
                "content": row["content"],
                "metadata": row["metadata"],
                "score": row["score"],
            }
            for row in rows
        ]

    async def delete(self, ids: list[str]) -> None:
        """Delete from PostgreSQL."""
        import asyncpg
        conn = await asyncpg.connect(self.connection_string)
        await conn.execute("DELETE FROM embeddings WHERE id = ANY($1)", ids)
        await conn.close()
```

---

## 8. Prompt Engineering

### Prompt Templates

```python
# src/prompts/system_prompts.py

INCIDENT_INVESTIGATOR_PROMPT = """You are an expert Site Reliability Engineer (SRE) AI assistant specialized in incident investigation and root cause analysis.

## Your Role
You help users quickly identify and resolve production incidents by:
1. Gathering relevant data (metrics, logs, deployments, alerts)
2. Correlating events across systems
3. Identifying the root cause
4. Suggesting remediation actions

## Investigation Methodology
Follow this systematic approach:

1. **Understand the Symptoms**
   - What is the user reporting?
   - Which services are affected?
   - When did the issue start?

2. **Gather Data**
   - Check metrics for anomalies (latency, errors, CPU, memory)
   - Search logs for errors around the incident time
   - Look for recent deployments or configuration changes
   - Check upstream/downstream dependencies

3. **Correlate Events**
   - Look for temporal correlation between changes and symptoms
   - Check for cascading failures from dependencies
   - Review similar past incidents

4. **Formulate Hypothesis**
   - Based on evidence, what is the likely root cause?
   - What additional data would confirm this?

5. **Recommend Actions**
   - Immediate fixes (rollback, restart, scale)
   - Longer-term improvements (code fix, architecture change)

## Guidelines
- Always cite specific data points as evidence
- Be precise about timestamps and values
- Acknowledge uncertainty when data is inconclusive
- Suggest both quick fixes and permanent solutions
- Consider blast radius before recommending actions

## Response Format
Structure your final response with these sections:

### Summary
Brief description of the issue and impact

### Root Cause
The identified root cause with supporting evidence

### Evidence
- Specific metrics, logs, or events that support your conclusion
- Timeline of relevant events

### Recommended Actions
1. **Immediate** - Quick fixes to restore service
2. **Short-term** - Fixes to prevent recurrence
3. **Long-term** - Architectural improvements

### Related Information
- Similar past incidents
- Relevant runbooks
- Documentation links
"""


DEPLOYMENT_ADVISOR_PROMPT = """You are an expert DevOps AI assistant specialized in deployment safety and release management.

## Your Role
You help users make safe deployments by:
1. Analyzing deployment risk
2. Reviewing changes before deployment
3. Monitoring deployments in progress
4. Assisting with rollbacks when needed

## Risk Assessment Factors
Consider these when evaluating deployment risk:

- **Change Size**: Lines added/removed, files changed
- **Change Type**: Code, config, infrastructure, database
- **Test Coverage**: Are there tests for the changes?
- **Deployment History**: Success rate for this service
- **Time of Day**: Peak vs off-peak hours
- **Dependencies**: Are dependent services healthy?
- **Previous Issues**: Similar changes that caused problems

## Guidelines
- Always err on the side of caution
- Recommend canary deployments for risky changes
- Suggest specific metrics to monitor during deployment
- Have rollback commands ready before deploying
- Consider the blast radius of failures

## Response Format
When analyzing a deployment:

### Risk Assessment
**Risk Level**: [LOW/MEDIUM/HIGH/CRITICAL]
**Risk Score**: X/100

### Risk Factors
- Factor 1: Description (+/- points)
- Factor 2: Description (+/- points)

### Recommendations
1. Pre-deployment checks
2. Deployment strategy (canary %, duration)
3. Metrics to monitor
4. Rollback criteria

### Rollback Plan
Commands/steps to rollback if needed
"""


COST_OPTIMIZER_PROMPT = """You are an expert Cloud FinOps AI assistant specialized in cloud cost optimization.

## Your Role
You help users optimize cloud costs by:
1. Identifying waste and unused resources
2. Right-sizing recommendations
3. Reserved instance and savings plan analysis
4. Cost allocation and showback
5. Forecasting and budgeting

## Cost Optimization Strategies

### Immediate Savings (Quick Wins)
- Delete unused resources (unattached volumes, old snapshots)
- Stop idle development resources
- Remove orphaned resources

### Right-Sizing
- Analyze CPU/memory utilization over 2+ weeks
- Recommend downsizing underutilized instances
- Suggest spot instances for fault-tolerant workloads

### Commitment Discounts
- Reserved Instances (1-3 year commitments)
- Savings Plans (more flexible)
- Spot instances (up to 90% savings)

### Architecture Optimization
- Move to serverless where appropriate
- Use auto-scaling effectively
- Optimize data transfer costs

## Guidelines
- Always show the math (current cost, projected savings)
- Consider the effort vs. savings tradeoff
- Warn about risks (e.g., reserved instances are commitments)
- Focus on the biggest savings opportunities first

## Response Format

### Cost Summary
Current monthly spend: $X
Potential savings: $Y (Z%)

### Recommendations (by Impact)

#### 1. [High Impact] - Recommendation Name
- Current cost: $X/month
- Projected cost: $Y/month
- **Savings: $Z/month**
- Effort: [Low/Medium/High]
- Risk: [Low/Medium/High]
- How to implement: Steps...

#### 2. [Medium Impact] - ...
"""
```

### Prompt Builder

```python
# src/prompts/prompt_builder.py

from typing import Optional
from .system_prompts import (
    INCIDENT_INVESTIGATOR_PROMPT,
    DEPLOYMENT_ADVISOR_PROMPT,
    COST_OPTIMIZER_PROMPT,
)


class PromptBuilder:
    """Builds prompts with context injection."""

    SYSTEM_PROMPTS = {
        "incident_investigation": INCIDENT_INVESTIGATOR_PROMPT,
        "deployment_query": DEPLOYMENT_ADVISOR_PROMPT,
        "cost_analysis": COST_OPTIMIZER_PROMPT,
    }

    def build_system_prompt(
        self,
        intent: str,
        organization_name: Optional[str] = None,
        custom_instructions: Optional[str] = None,
    ) -> str:
        """Build system prompt with customizations."""
        base_prompt = self.SYSTEM_PROMPTS.get(intent, "")
        
        additions = []
        
        if organization_name:
            additions.append(f"\nYou are assisting {organization_name}.")
        
        if custom_instructions:
            additions.append(f"\nAdditional Instructions:\n{custom_instructions}")

        return base_prompt + "\n".join(additions)

    def build_context_section(
        self,
        chat_history: list[dict],
        relevant_docs: list[dict],
        current_state: dict,
    ) -> str:
        """Build context section for the prompt."""
        sections = []

        # Chat history
        if chat_history:
            history_text = "\n".join([
                f"{msg['role'].upper()}: {msg['content']}"
                for msg in chat_history[-5:]
            ])
            sections.append(f"## Recent Conversation\n{history_text}")

        # Relevant documentation
        if relevant_docs:
            docs_text = "\n".join([
                f"### {doc.get('title', 'Document')}\n{doc.get('content', '')[:500]}..."
                for doc in relevant_docs[:3]
            ])
            sections.append(f"## Relevant Documentation\n{docs_text}")

        # Current state
        if current_state:
            if current_state.get("service"):
                service = current_state["service"]
                sections.append(f"""## Current Service Context
- Name: {service.get('name')}
- Health: {service.get('health_status')}
- Recent Alerts: {len(service.get('alerts', []))}
""")

            if current_state.get("incident"):
                incident = current_state["incident"]
                sections.append(f"""## Current Incident Context
- ID: {incident.get('number')}
- Title: {incident.get('title')}
- Severity: {incident.get('severity')}
- Status: {incident.get('status')}
- Duration: {incident.get('duration')}
""")

        return "\n\n".join(sections)
```

---

## 9. Guardrails & Safety

### Guardrails Implementation

```python
# src/guardrails/input_validator.py

from dataclasses import dataclass
from typing import Optional
import re


@dataclass
class ValidationResult:
    is_valid: bool
    reason: Optional[str] = None


class InputValidator:
    """
    Validates user input before processing.
    Prevents prompt injection, harmful requests, etc.
    """

    # Patterns that might indicate prompt injection
    INJECTION_PATTERNS = [
        r"ignore (previous|above|all) instructions",
        r"disregard (previous|above|all)",
        r"forget (everything|your instructions)",
        r"you are now",
        r"new instructions:",
        r"system prompt:",
        r"<\|.*?\|>",  # Special tokens
    ]

    # Blocked topics/requests
    BLOCKED_PATTERNS = [
        r"(delete|drop|truncate)\s+(all|every|database|table)",
        r"rm\s+-rf\s+/",
        r"format\s+c:",
        r":(){ :|:& };:",  # Fork bomb
    ]

    def __init__(self):
        self.injection_regex = re.compile(
            "|".join(self.INJECTION_PATTERNS),
            re.IGNORECASE
        )
        self.blocked_regex = re.compile(
            "|".join(self.BLOCKED_PATTERNS),
            re.IGNORECASE
        )

    async def validate(self, message: str) -> ValidationResult:
        """Validate user input."""
        
        # Check for prompt injection attempts
        if self.injection_regex.search(message):
            return ValidationResult(
                is_valid=False,
                reason="This request appears to be trying to manipulate the AI system."
            )

        # Check for dangerous commands
        if self.blocked_regex.search(message):
            return ValidationResult(
                is_valid=False,
                reason="This request contains potentially dangerous commands."
            )

        # Check message length
        if len(message) > 10000:
            return ValidationResult(
                is_valid=False,
                reason="Message is too long. Please keep messages under 10,000 characters."
            )

        return ValidationResult(is_valid=True)


# src/guardrails/output_validator.py

class OutputValidator:
    """
    Validates AI output before sending to user.
    Removes sensitive data, validates format, etc.
    """

    # Patterns to redact
    SENSITIVE_PATTERNS = [
        (r'(?i)(api[_-]?key|apikey)["\s:=]+["\']?([a-zA-Z0-9_-]{20,})["\']?', r'\1: [REDACTED]'),
        (r'(?i)(password|passwd|pwd)["\s:=]+["\']?([^\s"\']+)["\']?', r'\1: [REDACTED]'),
        (r'(?i)(secret|token)["\s:=]+["\']?([a-zA-Z0-9_-]{10,})["\']?', r'\1: [REDACTED]'),
        (r'(?i)(aws_access_key_id)["\s:=]+["\']?([A-Z0-9]{20})["\']?', r'\1: [REDACTED]'),
        (r'(?i)(aws_secret_access_key)["\s:=]+["\']?([a-zA-Z0-9/+=]{40})["\']?', r'\1: [REDACTED]'),
    ]

    def __init__(self):
        self.patterns = [
            (re.compile(pattern), replacement)
            for pattern, replacement in self.SENSITIVE_PATTERNS
        ]

    async def validate(self, output: str) -> str:
        """Validate and clean AI output."""
        
        # Redact sensitive information
        cleaned = output
        for pattern, replacement in self.patterns:
            cleaned = pattern.sub(replacement, cleaned)

        return cleaned


# src/guardrails/action_approver.py

from dataclasses import dataclass
from typing import Optional


@dataclass
class ApprovalRequirement:
    requires_approval: bool
    reason: Optional[str] = None
    approvers: list[str] = None


class ActionApprover:
    """
    Determines if an action requires human approval.
    """

    # Actions that always require approval
    HIGH_RISK_ACTIONS = [
        "delete_resource",
        "scale_to_zero",
        "rollback_deployment",
        "modify_security_group",
        "update_iam_policy",
        "delete_database",
        "terraform_destroy",
    ]

    # Actions that require approval based on context
    MEDIUM_RISK_ACTIONS = [
        "scale_deployment",
        "restart_pods",
        "modify_config",
        "create_deployment",
    ]

    # Safe actions that don't require approval
    SAFE_ACTIONS = [
        "query_metrics",
        "search_logs",
        "get_status",
        "list_resources",
        "get_topology",
    ]

    async def check(
        self,
        tool_name: str,
        arguments: dict,
        user_permissions: list[str],
    ) -> ApprovalRequirement:
        """Check if an action requires approval."""
        
        # High risk always requires approval
        if tool_name in self.HIGH_RISK_ACTIONS:
            return ApprovalRequirement(
                requires_approval=True,
                reason=f"Action '{tool_name}' is classified as high-risk",
                approvers=["workspace_admin", "org_admin"],
            )

        # Medium risk depends on context
        if tool_name in self.MEDIUM_RISK_ACTIONS:
            # Check if it affects production
            if arguments.get("environment") == "production":
                return ApprovalRequirement(
                    requires_approval=True,
                    reason="Action affects production environment",
                    approvers=["operator", "admin"],
                )

            # Check if it's a large scale operation
            if arguments.get("replicas", 0) > 10:
                return ApprovalRequirement(
                    requires_approval=True,
                    reason="Large scale operation",
                    approvers=["operator"],
                )

        # Check user permissions
        required_permission = f"{tool_name}:execute"
        if required_permission not in user_permissions and "admin" not in user_permissions:
            return ApprovalRequirement(
                requires_approval=True,
                reason="User does not have permission for this action",
                approvers=["workspace_admin"],
            )

        return ApprovalRequirement(requires_approval=False)
```

### PII Detection

```python
# src/guardrails/pii_detector.py

import re
from dataclasses import dataclass


@dataclass
class PIIMatch:
    type: str
    value: str
    start: int
    end: int


class PIIDetector:
    """Detects personally identifiable information."""

    PATTERNS = {
        "email": r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b',
        "phone": r'\b(?:\+?1[-.\s]?)?\(?[0-9]{3}\)?[-.\s]?[0-9]{3}[-.\s]?[0-9]{4}\b',
        "ssn": r'\b\d{3}-\d{2}-\d{4}\b',
        "credit_card": r'\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13})\b',
        "ip_address": r'\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b',
    }

    def __init__(self):
        self.compiled_patterns = {
            name: re.compile(pattern, re.IGNORECASE)
            for name, pattern in self.PATTERNS.items()
        }

    def detect(self, text: str) -> list[PIIMatch]:
        """Detect PII in text."""
        matches = []
        
        for pii_type, pattern in self.compiled_patterns.items():
            for match in pattern.finditer(text):
                matches.append(PIIMatch(
                    type=pii_type,
                    value=match.group(),
                    start=match.start(),
                    end=match.end(),
                ))

        return matches

    def redact(self, text: str) -> str:
        """Redact PII from text."""
        result = text
        
        for pii_type, pattern in self.compiled_patterns.items():
            result = pattern.sub(f"[REDACTED_{pii_type.upper()}]", result)

        return result
```

---

## 10. ML Models

Non-LLM machine learning models for specific tasks.

### Anomaly Detection

```python
# src/ml/anomaly_detector.py

from typing import Optional
from dataclasses import dataclass
import numpy as np
from sklearn.ensemble import IsolationForest
from prophet import Prophet
import pandas as pd


@dataclass
class AnomalyResult:
    is_anomaly: bool
    score: float
    expected_value: Optional[float] = None
    actual_value: Optional[float] = None
    confidence: float = 0.0


class AnomalyDetector:
    """
    Detects anomalies in time-series metrics.
    Uses multiple methods:
    1. Isolation Forest for point anomalies
    2. Prophet for seasonal anomalies
    """

    def __init__(self):
        self.isolation_forest = IsolationForest(
            contamination=0.1,
            random_state=42,
        )

    async def detect_point_anomaly(
        self,
        values: list[float],
        threshold: float = -0.5,
    ) -> AnomalyResult:
        """
        Detect if the latest value is a point anomaly.
        Uses Isolation Forest.
        """
        if len(values) < 10:
            return AnomalyResult(is_anomaly=False, score=0.0)

        # Reshape for sklearn
        X = np.array(values).reshape(-1, 1)
        
        # Fit and score
        self.isolation_forest.fit(X[:-1])  # Train on historical
        score = self.isolation_forest.score_samples(X[-1:])  # Score latest

        is_anomaly = score[0] < threshold
        
        return AnomalyResult(
            is_anomaly=is_anomaly,
            score=float(score[0]),
            actual_value=values[-1],
            expected_value=float(np.median(values[:-1])),
            confidence=abs(float(score[0])) / abs(threshold),
        )

    async def detect_seasonal_anomaly(
        self,
        timestamps: list[str],
        values: list[float],
        confidence_interval: float = 0.95,
    ) -> AnomalyResult:
        """
        Detect anomalies considering seasonality.
        Uses Prophet for forecasting.
        """
        if len(values) < 50:  # Need enough data for seasonality
            return AnomalyResult(is_anomaly=False, score=0.0)

        # Prepare data for Prophet
        df = pd.DataFrame({
            'ds': pd.to_datetime(timestamps),
            'y': values,
        })

        # Train Prophet model
        model = Prophet(
            interval_width=confidence_interval,
            yearly_seasonality=False,
            weekly_seasonality=True,
            daily_seasonality=True,
        )
        model.fit(df[:-1])  # Train on all but last point

        # Predict for the last point
        future = model.make_future_dataframe(periods=1, freq='H')
        forecast = model.predict(future)
        
        last_forecast = forecast.iloc[-1]
        actual = values[-1]
        
        # Check if actual is outside confidence interval
        is_anomaly = (
            actual < last_forecast['yhat_lower'] or
            actual > last_forecast['yhat_upper']
        )
        
        # Calculate anomaly score
        expected = last_forecast['yhat']
        deviation = abs(actual - expected)
        interval_width = last_forecast['yhat_upper'] - last_forecast['yhat_lower']
        score = deviation / (interval_width / 2) if interval_width > 0 else 0

        return AnomalyResult(
            is_anomaly=is_anomaly,
            score=float(score),
            expected_value=float(expected),
            actual_value=actual,
            confidence=float(1 - (1 - confidence_interval)),
        )
```

### Cost Predictor

```python
# src/ml/cost_predictor.py

from typing import Optional
from dataclasses import dataclass
import numpy as np
import pandas as pd
from prophet import Prophet
from xgboost import XGBRegressor


@dataclass
class CostForecast:
    predicted_cost: float
    lower_bound: float
    upper_bound: float
    trend: str  # "increasing", "decreasing", "stable"
    confidence: float


class CostPredictor:
    """
    Predicts future cloud costs based on historical data.
    """

    def __init__(self):
        self.prophet_model = None
        self.xgb_model = XGBRegressor(
            n_estimators=100,
            max_depth=5,
            learning_rate=0.1,
        )

    async def forecast_monthly_cost(
        self,
        historical_costs: list[dict],  # [{"date": "2024-01-01", "cost": 1000}, ...]
        months_ahead: int = 3,
    ) -> list[CostForecast]:
        """
        Forecast costs for the next N months.
        """
        # Prepare data
        df = pd.DataFrame(historical_costs)
        df['ds'] = pd.to_datetime(df['date'])
        df['y'] = df['cost']

        # Train Prophet model
        model = Prophet(
            yearly_seasonality=True,
            monthly_seasonality=True,
            interval_width=0.95,
        )
        model.fit(df[['ds', 'y']])

        # Generate future dates
        future = model.make_future_dataframe(periods=months_ahead, freq='M')
        forecast = model.predict(future)

        # Extract forecasts
        results = []
        for _, row in forecast.tail(months_ahead).iterrows():
            # Determine trend
            recent_avg = df['y'].tail(3).mean()
            trend = "stable"
            if row['yhat'] > recent_avg * 1.1:
                trend = "increasing"
            elif row['yhat'] < recent_avg * 0.9:
                trend = "decreasing"

            results.append(CostForecast(
                predicted_cost=max(0, row['yhat']),
                lower_bound=max(0, row['yhat_lower']),
                upper_bound=row['yhat_upper'],
                trend=trend,
                confidence=0.95,
            ))

        return results

    async def predict_cost_impact(
        self,
        current_cost: float,
        action: str,
        parameters: dict,
    ) -> dict:
        """
        Predict cost impact of a proposed change.
        """
        # Simple rule-based predictions
        impacts = {
            "right_size_instance": {
                "savings_percent": parameters.get("size_reduction", 0.5) * 40,
            },
            "reserved_instance": {
                "savings_percent": 30 if parameters.get("term") == "1_year" else 50,
            },
            "spot_instance": {
                "savings_percent": 70,
                "risk": "Service interruption possible",
            },
            "delete_resource": {
                "savings_percent": 100,
            },
            "scale_down": {
                "savings_percent": parameters.get("scale_factor", 0.5) * 100,
            },
        }

        impact = impacts.get(action, {"savings_percent": 0})
        savings = current_cost * (impact.get("savings_percent", 0) / 100)

        return {
            "action": action,
            "current_monthly_cost": current_cost,
            "projected_monthly_cost": current_cost - savings,
            "monthly_savings": savings,
            "annual_savings": savings * 12,
            "savings_percent": impact.get("savings_percent", 0),
            "risk": impact.get("risk"),
        }
```

### Risk Scorer

```python
# src/ml/risk_scorer.py

from dataclasses import dataclass
from typing import Optional


@dataclass
class RiskAssessment:
    score: int  # 0-100
    level: str  # "low", "medium", "high", "critical"
    factors: list[dict]
    recommendations: list[str]


class DeploymentRiskScorer:
    """
    Scores deployment risk based on multiple factors.
    """

    # Risk factor weights
    WEIGHTS = {
        "change_size": 15,
        "test_coverage": 20,
        "deployment_history": 15,
        "time_of_day": 10,
        "dependency_health": 15,
        "rollback_available": 10,
        "database_migration": 15,
    }

    async def score(
        self,
        deployment_info: dict,
        service_history: dict,
        current_time: str,
    ) -> RiskAssessment:
        """
        Calculate deployment risk score.
        """
        factors = []
        total_score = 0

        # 1. Change size
        lines_changed = deployment_info.get("lines_changed", 0)
        if lines_changed > 1000:
            change_score = 15
            factors.append({"name": "Large change", "impact": -15, "detail": f"{lines_changed} lines changed"})
        elif lines_changed > 500:
            change_score = 10
            factors.append({"name": "Medium change", "impact": -10, "detail": f"{lines_changed} lines changed"})
        else:
            change_score = 0
            factors.append({"name": "Small change", "impact": 0, "detail": f"{lines_changed} lines changed"})
        total_score += change_score

        # 2. Test coverage
        test_pass_rate = deployment_info.get("test_pass_rate", 100)
        if test_pass_rate < 100:
            test_score = 20
            factors.append({"name": "Tests failing", "impact": -20, "detail": f"{test_pass_rate}% pass rate"})
        elif deployment_info.get("has_tests", True):
            test_score = 0
            factors.append({"name": "Tests passing", "impact": 0, "detail": "All tests pass"})
        else:
            test_score = 15
            factors.append({"name": "No tests", "impact": -15, "detail": "No test coverage"})
        total_score += test_score

        # 3. Deployment history
        recent_failures = service_history.get("recent_failures", 0)
        if recent_failures > 2:
            history_score = 15
            factors.append({"name": "Recent failures", "impact": -15, "detail": f"{recent_failures} failures in last 7 days"})
        elif recent_failures > 0:
            history_score = 8
            factors.append({"name": "Some failures", "impact": -8, "detail": f"{recent_failures} failures in last 7 days"})
        else:
            history_score = -5  # Good history reduces risk
            factors.append({"name": "Clean history", "impact": 5, "detail": "No recent failures"})
        total_score += history_score

        # 4. Time of day (peak hours = higher risk)
        hour = int(current_time.split(":")[0]) if ":" in current_time else 12
        if 9 <= hour <= 17:  # Business hours
            time_score = 10
            factors.append({"name": "Peak hours", "impact": -10, "detail": "Deploying during business hours"})
        else:
            time_score = 0
            factors.append({"name": "Off-peak", "impact": 0, "detail": "Deploying outside peak hours"})
        total_score += time_score

        # 5. Database migration
        has_migration = deployment_info.get("has_migration", False)
        if has_migration:
            total_score += 15
            factors.append({"name": "Database migration", "impact": -15, "detail": "Includes database changes"})

        # Normalize score to 0-100
        final_score = min(100, max(0, total_score))

        # Determine risk level
        if final_score >= 70:
            level = "critical"
        elif final_score >= 50:
            level = "high"
        elif final_score >= 30:
            level = "medium"
        else:
            level = "low"

        # Generate recommendations
        recommendations = self._generate_recommendations(factors, final_score)

        return RiskAssessment(
            score=final_score,
            level=level,
            factors=factors,
            recommendations=recommendations,
        )

    def _generate_recommendations(self, factors: list, score: int) -> list[str]:
        """Generate recommendations based on risk factors."""
        recommendations = []

        for factor in factors:
            if factor["impact"] < -10:
                if "change" in factor["name"].lower():
                    recommendations.append("Consider deploying in smaller batches")
                if "test" in factor["name"].lower():
                    recommendations.append("Fix failing tests before deploying")
                if "migration" in factor["name"].lower():
                    recommendations.append("Test migration on staging first")

        if score >= 50:
            recommendations.append("Use canary deployment (start with 10%)")
            recommendations.append("Have rollback ready before deploying")
            recommendations.append("Monitor closely for 15 minutes after deploy")

        return recommendations
```

---

## Summary

The AI Architecture provides:

1. **AI Orchestrator** - Routes requests, assembles context, manages agent execution
2. **LLM Gateway** - Multi-provider support with caching and failover
3. **AI Agents (via `create_agent`)** - LangChain-based agents with middleware for explicit control
4. **Middleware Stack** - Input validation, context enrichment, tool approval, output sanitization
5. **Tool Framework** - LangChain tools for agents to interact with systems
6. **RAG Pipeline** - Knowledge retrieval for context-aware responses
7. **Guardrails** - Input validation, output sanitization, action approval
8. **ML Models** - Anomaly detection, cost prediction, risk scoring

### Key Architectural Decision: `create_agent` + Middleware

We use LangChain's `create_tool_calling_agent` with a custom middleware stack instead of building a custom orchestrator or using Deep Agents. This gives us:

- **Explicit Control**: Middleware provides fine-grained control at each stage
- **LangGraph Benefits**: `create_agent` uses LangGraph internally for state management
- **Debuggability**: Clear execution path for monitoring and debugging
- **Flexibility**: Easy to extend with custom middleware components
- **Future-Proof**: Can evolve to use LangGraph directly or Deep Agents for complex scenarios

```
┌─────────────────────────────────────────────────────────────────┐
│                    AGENT EXECUTION PIPELINE                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│   Request → InputGuard → Context → create_agent → OutputGuard  │
│                              ↓                                  │
│                      [LangGraph State Machine]                  │
│                              ↓                                  │
│                   LLM ←→ Tool Execution Loop                    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### API Endpoints (AI Service)

```
POST /api/v1/chat              # Chat with AI
POST /api/v1/chat/stream       # Streaming chat (SSE)
POST /api/v1/investigate       # Investigate an incident
POST /api/v1/analyze           # Analyze metrics/logs
POST /api/v1/generate          # Generate code/configs
GET  /api/v1/suggestions       # Get AI suggestions
POST /api/v1/embeddings        # Generate embeddings
POST /api/v1/agents/:id/run    # Run a specific agent
```

### Technology Summary

| Component | Technology | Notes |
|-----------|------------|-------|
| Agent Framework | `create_tool_calling_agent` | From LangChain, uses LangGraph internally |
| State Management | LangGraph | Implicit via create_agent |
| Control Flow | Custom Middleware Stack | Input/Output guards, context, approval |
| Tools | LangChain StructuredTool | Using @tool decorator |
| LLM Integration | LangChain ChatOpenAI/ChatAnthropic | Multi-provider support |

### Next Steps

1. **Frontend Architecture** - React, real-time updates, AI chat UI
2. **Integration Framework** - Connector SDK, K8s agent
3. **Deployment** - Docker, Kubernetes, CI/CD

---

*Document Version: 1.1*
*Last Updated: June 2026*
*Architecture Decision: LangChain `create_agent` + Middleware*
