# Utsav Ghimire — Personal Portfolio & Utsav.os

A backend-focused personal portfolio built with **Python**, **FastAPI**, **HTML/CSS/Vanilla JavaScript**, and an independently installable **Python Typer CLI**.

All content lives in centralized JSON files under `data/`, shared by the web UI, REST API, and CLI so there is a single source of truth and zero hardcoded profile or project links scattered across templates.

## Project structure

```text
app/
  config.py              # Environment-driven settings (pydantic-settings)
  data_loader.py         # Shared JSON loader & project filtering
  main.py                # FastAPI app, security headers, REST API, Utsav.os, CLI bridge
  schemas.py             # Pydantic v2 request/response schemas
  services/
    contact.py           # Real contact delivery (webhook, resend, smtp, sqlite, or honest 503)
    system_lab.py        # Logic for the 6 Utsav.os core modules
  templates/index.html   # Semantic HTML5 shell with SEO & Open Graph metadata
cli/
  main.py                # Python Typer CLI (help, about, projects, skills, experience, contact)
  pyproject.toml         # Standalone package config (`utsav-cli`)
data/
  site.json              # Site settings, section toggles, placeholder index
  profile.json           # Identity, bio, contact & social links
  skills.json            # Categorized technologies (no fake percentages)
  projects.json          # All 9 projects with full structured schema
  experience.json        # Chronological work experience
  education.json         # Academic background
  achievements.json      # Verified achievements (completed vs ongoing)
  services.json          # Disabled by default until owner enables
  testimonials.json      # Empty & hidden by default until verified quotes are added
static/
  css/styles.css         # Warm archival light/dark design system with subtle amethyst accent
  js/app.js              # Vanilla JS frontend (filters, drawer, theme, Utsav.os, CLI, contact)
  favicon.svg
  robots.txt
  sitemap.xml
tests/
  test_api.py            # FastAPI integration tests
  test_cli.py            # Typer CLI tests
  test_data.py           # Centralized data integrity tests
```

## Running locally

1. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. Copy environment configuration:
   ```bash
   copy .env.example .env
   ```
3. Start the FastAPI server:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
4. Open `http://localhost:8000` (OpenAPI docs at `http://localhost:8000/api/docs`).

## Running the Python Typer CLI

Use directly from the repository:
```bash
python -m cli.main help
python -m cli.main projects --featured
```

Or install it standalone:
```bash
pip install -e ./cli
utsav-cli about
```

## Running tests

```bash
pytest -v
```

## Updating content

- **Personal info & social links:** edit `data/profile.json`. Missing URLs are hidden automatically instead of creating broken links.
- **Add a new project:** append an entry to `data/projects.json` matching the existing object keys (`id`, `name`, `category`, `description`, `detailedDescription`, `problem`, `solution`, `features`, `technologies`, `role`, `status`, `statusLabel`, `githubUrl`, `liveUrl`, `image`, `gallery`, `featured`, `order`).
- **Enable Services or Testimonials:** edit `data/services.json` or `data/testimonials.json` and set `"enabled": true`.
- **Contact form delivery:** set `CONTACT_PROVIDER` in `.env` to `webhook`, `resend`, `smtp`, or `sqlite` along with its corresponding credentials. When set to `none` (default), `POST /api/contact` returns HTTP `503` instead of faking success.

## Deployment notes

- Run behind a production ASGI/WSGI setup (e.g. `uvicorn app.main:app --host 0.0.0.0 --port $PORT`) on platforms such as Render, Railway, Fly.io, or a Linux VPS with Nginx/Caddy.
- Set `ENVIRONMENT=production`, `CORS_ORIGINS` to your production domain, and configure your chosen `CONTACT_PROVIDER` as environment secrets (never commit `.env`).
- Replace `https://[ADD_CANONICAL_DOMAIN]` in `data/site.json`, `static/robots.txt`, and `static/sitemap.xml` once your custom domain is live.

## Remaining placeholders to fill

See `data/site.json` (`placeholders` list):
- `[ADD_CANONICAL_DOMAIN]` in `data/site.json`, `static/robots.txt`, `static/sitemap.xml`
- `[ADD_EMAIL]`, `[ADD_GITHUB_URL]`, `[ADD_LINKEDIN_URL]`, `[ADD_PROFILE_PHOTO]` in `data/profile.json`
- `[ADD_COMPANY_NAME]`, `[CONFIRM_EMPLOYMENT_START_DATE]` in `data/experience.json`
- `[ADD_REPOSITORY_URL]`, `[ADD_URL]`, `[VERIFY_URL]`, `[ADD_PROJECT_SCREENSHOTS]`, `[FILL IN]` in `data/projects.json`
- `[ADD_TESTIMONIALS]` in `data/testimonials.json`
