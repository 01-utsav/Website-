"""Main FastAPI entry point serving the portfolio UI, REST API, Utsav.os modules, and Typer CLI bridge."""

import logging
import time
from typing import Any, Dict, Literal, Optional

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from app.config import get_settings
from app.data_loader import get_project_by_id, get_projects, load_all_data
from app.schemas import (
    AutomationRunRequest,
    BreakRequest,
    CliRequest,
    CliResponse,
    ContactRequest,
    ContactResponse,
)
from app.services.contact import (
    ContactDeliveryError,
    ContactNotConfiguredError,
    submit_contact_message,
)
from app.services.system_lab import (
    get_database_explorer_schema,
    get_observability_snapshot,
    get_request_lifecycle_trace,
    record_request,
    run_automation_workflow,
)
from cli.main import AVAILABLE_COMMANDS, execute_command

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("portfolio")

settings = get_settings()
limiter = Limiter(key_func=get_remote_address)

app = FastAPI(
    title=settings.app_name,
    description="Backend-focused personal portfolio API and Utsav.os interactive system lab.",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)
def rate_limit_exception_handler(request: Request, exc: Exception) -> Response:
    if isinstance(exc, RateLimitExceeded):
        return _rate_limit_exceeded_handler(request, exc)
    return JSONResponse(status_code=429, content={"detail": "Rate limit exceeded."})


app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, rate_limit_exception_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)

app.mount("/static", StaticFiles(directory=str(settings.static_dir)), name="static")
templates = Jinja2Templates(directory=str(settings.templates_dir))


@app.middleware("http")
async def observability_and_security_headers(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    duration_ms = (time.perf_counter() - start) * 1000.0

    response.headers["X-Process-Time-Ms"] = f"{duration_ms:.2f}"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"

    if request.url.path.startswith("/api/"):
        record_request(request.method, request.url.path, response.status_code, duration_ms)
    return response


# ---------------------------------------------------------------------------
# HTML & static SEO routes
# ---------------------------------------------------------------------------

@app.get("/", response_class=HTMLResponse, include_in_schema=False)
async def index(request: Request):
    data = load_all_data()
    return templates.TemplateResponse(
        request=request,
        name="index.html",
        context={
            "site": data["site"],
            "profile": data["profile"],
            "contact_configured": settings.contact_provider.strip().lower() != "none",
            "contact_provider": settings.contact_provider.strip().lower(),
        },
    )


@app.get("/robots.txt", include_in_schema=False)
async def robots_txt():
    return FileResponse(settings.static_dir / "robots.txt", media_type="text/plain")


@app.get("/sitemap.xml", include_in_schema=False)
async def sitemap_xml():
    return FileResponse(settings.static_dir / "sitemap.xml", media_type="application/xml")


@app.get("/favicon.svg", include_in_schema=False)
async def favicon_svg():
    return FileResponse(settings.static_dir / "favicon.svg", media_type="image/svg+xml")


# ---------------------------------------------------------------------------
# Core portfolio API routes
# ---------------------------------------------------------------------------

@app.get("/api/health", tags=["System"])
async def health_check() -> Dict[str, Any]:
    return {
        "status": "ok",
        "service": "utsav-ghimire-portfolio",
        "contact_provider": settings.contact_provider.strip().lower(),
        "contact_configured": settings.contact_provider.strip().lower() != "none",
    }


@app.get("/api/portfolio", tags=["Portfolio"])
async def get_portfolio_bundle() -> Dict[str, Any]:
    data = load_all_data()
    return {
        **data,
        "runtime": {
            "contactConfigured": settings.contact_provider.strip().lower() != "none",
            "contactProvider": settings.contact_provider.strip().lower(),
        },
    }


@app.get("/api/projects", tags=["Projects"])
async def list_projects(
    category: Optional[str] = Query(default=None, max_length=60),
    technology: Optional[str] = Query(default=None, max_length=60),
    status: Optional[str] = Query(default=None, max_length=32),
    featured: Optional[bool] = Query(default=None),
) -> Dict[str, Any]:
    items = get_projects(category=category, technology=technology, status=status, featured=featured)
    return {
        "count": len(items),
        "filters": {
            "category": category,
            "technology": technology,
            "status": status,
            "featured": featured,
        },
        "items": items,
    }


@app.get("/api/projects/{project_id}", tags=["Projects"])
async def get_project(project_id: str) -> Dict[str, Any]:
    project = get_project_by_id(project_id)
    if not project:
        raise HTTPException(status_code=404, detail=f"Project '{project_id}' was not found.")
    return project


# ---------------------------------------------------------------------------
# Contact form endpoint
# ---------------------------------------------------------------------------

@app.post("/api/contact", response_model=ContactResponse, tags=["Contact"])
@limiter.limit(settings.contact_rate_limit)
async def create_contact_submission(request: Request, payload: ContactRequest):
    # Honeypot triggered: reject silently with 400 so bots do not get stored
    if payload.website.strip():
        raise HTTPException(status_code=400, detail="Spam check failed.")

    try:
        result = submit_contact_message(payload, settings)
        status_value: Literal["sent", "stored"] = (
            "stored" if result["status"] == "stored" else "sent"
        )
        return ContactResponse(
            status=status_value,
            provider=result["provider"],
            message=result["message"],
            reference_id=result["reference_id"],
        )
    except ContactNotConfiguredError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ContactDeliveryError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


# ---------------------------------------------------------------------------
# Utsav.os 6 core modules API
# ---------------------------------------------------------------------------

@app.get("/api/os/lifecycle", tags=["Utsav.os"])
async def os_request_lifecycle(path: str = Query(default="/api/projects", max_length=120)):
    if not path.startswith("/"):
        path = f"/{path}"
    return get_request_lifecycle_trace(path)


@app.get("/api/os/observability", tags=["Utsav.os"])
async def os_observability():
    return get_observability_snapshot()


@app.post("/api/os/break", tags=["Utsav.os"])
async def os_break_my_backend(payload: BreakRequest):
    scenario = payload.scenario
    if scenario == "validation_error":
        return JSONResponse(
            status_code=422,
            content={
                "error": "validation_error",
                "status": 422,
                "message": "Simulated Pydantic schema failure: 'email' must be a valid email address.",
                "field": "email",
                "handled_safely": True,
            },
        )
    if scenario == "not_found":
        return JSONResponse(
            status_code=404,
            content={
                "error": "not_found",
                "status": 404,
                "message": "Simulated missing resource: project 'unknown-service' does not exist.",
                "handled_safely": True,
            },
        )
    if scenario == "unauthorized":
        return JSONResponse(
            status_code=401,
            content={
                "error": "unauthorized",
                "status": 401,
                "message": "Simulated API key / RBAC check failure: missing credentials.",
                "handled_safely": True,
            },
        )
    if scenario == "rate_limit":
        return JSONResponse(
            status_code=429,
            headers={"Retry-After": "30"},
            content={
                "error": "rate_limit_exceeded",
                "status": 429,
                "message": "Simulated SlowAPI rate-limit response (Retry-After: 30s).",
                "handled_safely": True,
            },
        )
    return JSONResponse(
        status_code=504,
        content={
            "error": "upstream_timeout_guard",
            "status": 504,
            "message": "Simulated outbound HTTP timeout guard aborted call cleanly without hanging workers.",
            "handled_safely": True,
        },
    )


@app.get("/api/os/database", tags=["Utsav.os"])
async def os_database_explorer():
    return get_database_explorer_schema()


@app.post("/api/os/automation", tags=["Utsav.os"])
async def os_automation_lab(request: AutomationRunRequest):
    return run_automation_workflow(request.workflow, request.payload)


# ---------------------------------------------------------------------------
# Portfolio CLI (Python Typer) bridge
# ---------------------------------------------------------------------------

@app.post("/api/cli", response_model=CliResponse, tags=["CLI"])
async def run_portfolio_cli(payload: CliRequest):
    exit_code, output = execute_command(payload.command)
    return CliResponse(
        command=payload.command.strip(),
        exit_code=exit_code,
        output=output,
        available_commands=AVAILABLE_COMMANDS,
    )
