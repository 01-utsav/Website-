"""Integration tests for FastAPI portfolio, Utsav.os, CLI, and contact endpoints."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_index_renders_html_with_security_headers():
    res = client.get("/")
    assert res.status_code == 200
    assert "Utsav Ghimire" in res.text
    assert res.headers.get("X-Content-Type-Options") == "nosniff"
    assert res.headers.get("X-Frame-Options") == "DENY"
    assert "X-Process-Time-Ms" in res.headers


def test_seo_static_routes():
    assert client.get("/robots.txt").status_code == 200
    assert client.get("/sitemap.xml").status_code == 200
    assert client.get("/favicon.svg").status_code == 200


def test_health_and_portfolio_bundle():
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    bundle = client.get("/api/portfolio")
    assert bundle.status_code == 200
    body = bundle.json()
    assert body["profile"]["name"] == "Utsav Ghimire"
    assert len(body["projects"]) == 9


def test_project_filtering_and_detail():
    featured = client.get("/api/projects?featured=true")
    assert featured.status_code == 200
    assert featured.json()["count"] == 3

    by_tech = client.get("/api/projects?technology=FastAPI")
    assert by_tech.status_code == 200
    assert by_tech.json()["count"] >= 2

    detail = client.get("/api/projects/backend-playground")
    assert detail.status_code == 200
    assert detail.json()["name"] == "Backend Playground"

    missing = client.get("/api/projects/does-not-exist")
    assert missing.status_code == 404


def test_utsav_os_modules():
    assert client.get("/api/os/lifecycle?path=/api/projects").status_code == 200
    obs = client.get("/api/os/observability")
    assert obs.status_code == 200
    assert obs.json()["scope"] == "in_process_instance"

    db = client.get("/api/os/database")
    assert db.status_code == 200
    table_names = [t["name"] for t in db.json()["tables"]]
    assert "playground_sessions" in table_names
    assert "execution_events" in table_names

    brk = client.post("/api/os/break", json={"scenario": "rate_limit"})
    assert brk.status_code == 429
    assert brk.json()["handled_safely"] is True

    auto_csv = client.post("/api/os/automation", json={"workflow": "csv_summary"})
    assert auto_csv.status_code == 200
    assert auto_csv.json()["rows_processed"] == 4

    auto_rbac = client.post(
        "/api/os/automation",
        json={"workflow": "rbac_matrix_check", "payload": {"role": "analyst"}},
    )
    assert auto_rbac.status_code == 200
    assert auto_rbac.json()["allowed_reports_export"] is True


def test_cli_api_endpoint():
    res = client.post("/api/cli", json={"command": "skills"})
    assert res.status_code == 200
    body = res.json()
    assert body["exit_code"] == 0
    assert "FastAPI" in body["output"]
    assert "PostgreSQL" in body["output"]


def test_contact_honest_unconfigured_and_validation():
    invalid = client.post(
        "/api/contact",
        json={"name": "A", "email": "not-an-email", "subject": "Hi", "message": "Short"},
    )
    assert invalid.status_code == 422

    honeypot = client.post(
        "/api/contact",
        json={
            "name": "Bot User",
            "email": "bot@example.com",
            "subject": "Spam",
            "message": "This is a spam message payload.",
            "website": "http://spam.example",
        },
    )
    assert honeypot.status_code == 400

    # When CONTACT_PROVIDER=none (default), backend must NOT fake success
    unconfigured = client.post(
        "/api/contact",
        json={
            "name": "Jane Doe",
            "email": "jane@example.com",
            "subject": "Project inquiry",
            "message": "Hello Utsav, reaching out about a backend API project.",
            "website": "",
        },
    )
    assert unconfigured.status_code == 503
