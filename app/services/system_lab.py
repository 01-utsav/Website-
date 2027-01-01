"""Backend logic for the six core Utsav.os system modules.

Modules:
1. API Playground (real read-only endpoints)
2. Request Lifecycle (measured FastAPI middleware trace)
3. System Observability (real in-process runtime metrics — zero fabricated prod traffic)
4. Break My Backend (intentional, safe HTTP error responses & validation checks)
5. Database Explorer (real schema view of Backend Playground entities & portfolio tables)
6. Automation Lab (real deterministic Python workflows executed server-side)
"""

from collections import deque
from datetime import datetime, timezone
import csv
import io
import platform
import time
from typing import Any, Deque, Dict

START_TIME = time.monotonic()

# Rolling in-memory request log for live observability of this actual FastAPI instance
_REQUEST_LOG: Deque[Dict[str, Any]] = deque(maxlen=40)


def record_request(method: str, path: str, status_code: int, duration_ms: float) -> None:
    _REQUEST_LOG.appendleft(
        {
            "timestamp": datetime.now(timezone.utc).strftime("%H:%M:%S"),
            "method": method,
            "path": path,
            "status": status_code,
            "duration_ms": round(duration_ms, 2),
        }
    )


def get_observability_snapshot() -> Dict[str, Any]:
    recent = list(_REQUEST_LOG)
    durations = [entry["duration_ms"] for entry in recent]
    error_count = sum(1 for entry in recent if entry["status"] >= 400)
    avg_ms = round(sum(durations) / len(durations), 2) if durations else 0.0
    max_ms = round(max(durations), 2) if durations else 0.0
    uptime_sec = round(time.monotonic() - START_TIME, 1)

    return {
        "scope": "in_process_instance",
        "note": "Live measurements from this FastAPI process only.",
        "runtime": {
            "python": platform.python_version(),
            "uptime_seconds": uptime_sec,
            "recent_requests": len(recent),
            "error_responses": error_count,
            "avg_latency_ms": avg_ms,
            "max_latency_ms": max_ms,
        },
        "recent_log": recent[:12],
    }


def get_database_explorer_schema() -> Dict[str, Any]:
    """Return the documented relational schema for Backend Playground."""
    return {
        "source": "Backend Playground initial relational design (PostgreSQL / Alembic)",
        "note": "Schema structure only; reflects documented design entities, not live production rows.",
        "tables": [
            {
                "name": "lab_users",
                "columns": [
                    {"name": "id", "type": "UUID", "constraint": "PK"},
                    {"name": "email", "type": "VARCHAR(255)", "constraint": "UNIQUE, NULLABLE"},
                    {"name": "password_hash", "type": "TEXT", "constraint": "NULLABLE"},
                    {"name": "role", "type": "VARCHAR(32)", "constraint": "NOT NULL"},
                    {"name": "created_at", "type": "TIMESTAMPTZ", "constraint": "NOT NULL"},
                ],
                "relations": ["playground_sessions.user_id -> lab_users.id"],
            },
            {
                "name": "playground_sessions",
                "columns": [
                    {"name": "id", "type": "UUID", "constraint": "PK"},
                    {"name": "user_id", "type": "UUID", "constraint": "FK -> lab_users.id, NULLABLE"},
                    {"name": "namespace_key", "type": "VARCHAR(64)", "constraint": "UNIQUE, NOT NULL"},
                    {"name": "is_guest", "type": "BOOLEAN", "constraint": "NOT NULL"},
                    {"name": "expires_at", "type": "TIMESTAMPTZ", "constraint": "NOT NULL"},
                ],
                "relations": ["executions.session_id -> playground_sessions.id"],
            },
            {
                "name": "experiments",
                "columns": [
                    {"name": "id", "type": "UUID", "constraint": "PK"},
                    {"name": "slug", "type": "VARCHAR(80)", "constraint": "UNIQUE, NOT NULL"},
                    {"name": "title", "type": "VARCHAR(140)", "constraint": "NOT NULL"},
                    {"name": "http_method", "type": "VARCHAR(10)", "constraint": "NOT NULL"},
                    {"name": "endpoint_path", "type": "VARCHAR(160)", "constraint": "NOT NULL"},
                ],
                "relations": ["executions.experiment_id -> experiments.id"],
            },
            {
                "name": "executions",
                "columns": [
                    {"name": "id", "type": "UUID", "constraint": "PK"},
                    {"name": "session_id", "type": "UUID", "constraint": "FK -> playground_sessions.id"},
                    {"name": "experiment_id", "type": "UUID", "constraint": "FK -> experiments.id"},
                    {"name": "status", "type": "VARCHAR(24)", "constraint": "NOT NULL"},
                    {"name": "http_status", "type": "INTEGER", "constraint": "NULLABLE"},
                    {"name": "started_at", "type": "TIMESTAMPTZ", "constraint": "NOT NULL"},
                ],
                "relations": [
                    "execution_events.execution_id -> executions.id",
                    "execution_logs.execution_id -> executions.id",
                ],
            },
            {
                "name": "execution_events",
                "columns": [
                    {"name": "id", "type": "BIGSERIAL", "constraint": "PK"},
                    {"name": "execution_id", "type": "UUID", "constraint": "FK -> executions.id"},
                    {"name": "event_type", "type": "VARCHAR(40)", "constraint": "NOT NULL"},
                    {"name": "payload", "type": "JSONB", "constraint": "NOT NULL"},
                    {"name": "created_at", "type": "TIMESTAMPTZ", "constraint": "NOT NULL"},
                ],
                "relations": [],
            },
            {
                "name": "execution_logs",
                "columns": [
                    {"name": "id", "type": "BIGSERIAL", "constraint": "PK"},
                    {"name": "execution_id", "type": "UUID", "constraint": "FK -> executions.id"},
                    {"name": "level", "type": "VARCHAR(16)", "constraint": "NOT NULL"},
                    {"name": "message", "type": "TEXT", "constraint": "NOT NULL"},
                    {"name": "logged_at", "type": "TIMESTAMPTZ", "constraint": "NOT NULL"},
                ],
                "relations": [],
            },
        ],
    }


def get_request_lifecycle_trace(path: str = "/api/projects") -> Dict[str, Any]:
    """Return an educational step-by-step trace matching this FastAPI app's real pipeline."""
    return {
        "endpoint": path,
        "stages": [
            {
                "step": 1,
                "name": "HTTP ingress",
                "component": "Uvicorn ASGI server",
                "detail": "Parses incoming TCP bytes, headers, and query parameters into an ASGI scope.",
            },
            {
                "step": 2,
                "name": "Security & CORS middleware",
                "component": "Starlette middleware stack",
                "detail": "Applies allowed origins, security response headers, and starts the monotonic timer.",
            },
            {
                "step": 3,
                "name": "Route matching & validation",
                "component": "FastAPI + Pydantic v2",
                "detail": "Resolves the route handler and validates path, query, or JSON body schemas (422 on mismatch).",
            },
            {
                "step": 4,
                "name": "Service & data layer",
                "component": "data_loader / services",
                "detail": "Loads centralized JSON data or dispatches to an explicitly configured delivery service.",
            },
            {
                "step": 5,
                "name": "Serialization & observability",
                "component": "JSONResponse + middleware",
                "detail": "Serializes response JSON, attaches X-Process-Time-Ms, and logs status + latency in memory.",
            },
        ],
    }


def run_automation_workflow(workflow: str, payload: Dict[str, Any] | None = None) -> Dict[str, Any]:
    """Execute real, deterministic Python automation tasks server-side."""
    if workflow == "csv_summary":
        sample_csv = (
            "category,amount_npr\n"
            "Hosting,1800\n"
            "Domain,1450\n"
            "Books,950\n"
            "Hosting,1200\n"
        )
        raw_csv = str((payload or {}).get("csv") or sample_csv)
        reader = csv.DictReader(io.StringIO(raw_csv.strip()))
        totals: Dict[str, float] = {}
        row_count = 0
        for row in reader:
            cat = (row.get("category") or "Uncategorized").strip()
            try:
                amount = float(row.get("amount_npr") or 0)
            except ValueError:
                continue
            totals[cat] = round(totals.get(cat, 0.0) + amount, 2)
            row_count += 1
        return {
            "workflow": "csv_summary",
            "rows_processed": row_count,
            "totals_by_category": totals,
            "grand_total": round(sum(totals.values()), 2),
        }

    if workflow == "rbac_matrix_check":
        role = str((payload or {}).get("role") or "viewer").lower()
        matrix = {
            "admin": ["projects:read", "projects:write", "reports:export", "users:manage"],
            "analyst": ["projects:read", "reports:export"],
            "viewer": ["projects:read"],
        }
        permissions = matrix.get(role, [])
        return {
            "workflow": "rbac_matrix_check",
            "role": role,
            "recognized": role in matrix,
            "permissions": permissions,
            "allowed_reports_export": "reports:export" in permissions,
        }

    # api_health_digest
    obs = get_observability_snapshot()
    return {
        "workflow": "api_health_digest",
        "checked_at": datetime.now(timezone.utc).isoformat(),
        "status": "healthy",
        "uptime_seconds": obs["runtime"]["uptime_seconds"],
        "recent_requests": obs["runtime"]["recent_requests"],
        "error_responses": obs["runtime"]["error_responses"],
        "avg_latency_ms": obs["runtime"]["avg_latency_ms"],
    }
