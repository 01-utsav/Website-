"""Portfolio CLI — Python Typer implementation sharing centralized portfolio data.

Commands:
- help
- about
- projects
- skills
- experience
- contact
"""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any, Dict, List, Tuple

import typer

logger = logging.getLogger("portfolio_cli")

AVAILABLE_COMMANDS: List[str] = [
    "help",
    "about",
    "projects",
    "skills",
    "experience",
    "contact",
]

cli_app = typer.Typer(
    name="utsav-cli",
    help="Inspect Utsav Ghimire's backend engineering portfolio from the terminal.",
    add_completion=False,
)


def _find_data_dir() -> Path:
    candidates = [
        Path(__file__).resolve().parent.parent / "data",
        Path.cwd() / "data",
    ]
    for path in candidates:
        if (path / "profile.json").exists():
            return path
    raise FileNotFoundError("Could not locate centralized portfolio data directory.")


def _load_json(filename: str) -> Any:
    path = _find_data_dir() / filename
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def _format_help() -> str:
    return "\n".join(
        [
            "utsav-cli — available commands",
            "  help        List available commands",
            "  about       Background, specialization, and education",
            "  projects    All portfolio projects with status",
            "  skills      Categorized technical skills",
            "  experience  Work history and verified responsibilities",
            "  contact     Public contact channels and placeholders",
        ]
    )


def _format_about() -> str:
    profile: Dict[str, Any] = _load_json("profile.json")
    education: List[Dict[str, Any]] = _load_json("education.json")
    lines = [
        f"{profile['name']} — {profile['title']} ({profile['specialization']})",
        f"Industry: {profile['industry']} · {profile['employmentType']}",
        "",
        profile["bio"],
        "",
        "Education:",
    ]
    for entry in education:
        lines.append(f"  - {entry['degree']}, {entry['institution']} ({entry['period']})")
    return "\n".join(lines)


def _format_projects(featured_only: bool = False) -> str:
    projects: List[Dict[str, Any]] = _load_json("projects.json")
    if featured_only:
        projects = [p for p in projects if p.get("featured")]
    lines = ["Projects:"]
    for p in sorted(projects, key=lambda x: x.get("order", 999)):
        status = p.get("statusLabel", p.get("status", ""))
        live = f" · {p['liveUrl']}" if p.get("liveUrl") else ""
        lines.append(f"  [{status}] {p['name']} — {p['category']}{live}")
        lines.append(f"      {p['description']}")
    return "\n".join(lines)


def _format_skills() -> str:
    skills_data: Dict[str, Any] = _load_json("skills.json")
    lines = ["Technical skills:"]
    for cat in skills_data.get("categories", []):
        items = ", ".join(item["name"] for item in cat.get("items", []))
        lines.append(f"  {cat['name']}: {items}")
    return "\n".join(lines)


def _format_experience() -> str:
    exp: List[Dict[str, Any]] = _load_json("experience.json")
    lines = ["Experience:"]
    for role in exp:
        company = role.get("company") or role.get("industry")
        lines.append(f"  {role['role']} — {company} ({role['period']})")
        for resp in role.get("responsibilities", [])[:4]:
            lines.append(f"    - {resp}")
    return "\n".join(lines)


def _format_contact() -> str:
    profile: Dict[str, Any] = _load_json("profile.json")
    lines = ["Contact & links:"]
    email = profile.get("contact", {}).get("email")
    lines.append(f"  Email: {email if email else 'Not configured yet (use contact form once configured)'}")
    for link in profile.get("socialLinks", []):
        url = link.get("url")
        lines.append(f"  {link['label']}: {url if url else 'Pending configuration'}")
    return "\n".join(lines)


def execute_command(raw_command: str) -> Tuple[int, str]:
    """Programmatic entry point used by both FastAPI `/api/cli` and tests."""
    cleaned = raw_command.strip()
    if not cleaned:
        return 0, _format_help()

    parts = cleaned.split()
    cmd = parts[0].lower()
    args = [a.lower() for a in parts[1:]]
    logger.info("Executing CLI command: %s", cmd)

    if cmd == "help":
        return 0, _format_help()
    if cmd == "about":
        return 0, _format_about()
    if cmd == "projects":
        return 0, _format_projects(featured_only=("--featured" in args))
    if cmd == "skills":
        return 0, _format_skills()
    if cmd == "experience":
        return 0, _format_experience()
    if cmd == "contact":
        return 0, _format_contact()

    return (
        2,
        f"Unknown command '{cmd}'. Type 'help' to see available commands: {', '.join(AVAILABLE_COMMANDS)}.",
    )


@cli_app.command("help")
def cmd_help() -> None:
    """List available commands."""
    typer.echo(_format_help())


@cli_app.command("about")
def cmd_about() -> None:
    """Display background, specialization, and education."""
    typer.echo(_format_about())


@cli_app.command("projects")
def cmd_projects(featured: bool = typer.Option(False, "--featured", help="Show featured projects only")) -> None:
    """Display portfolio projects."""
    typer.echo(_format_projects(featured_only=featured))


@cli_app.command("skills")
def cmd_skills() -> None:
    """Display categorized technical skills."""
    typer.echo(_format_skills())


@cli_app.command("experience")
def cmd_experience() -> None:
    """Display professional experience."""
    typer.echo(_format_experience())


@cli_app.command("contact")
def cmd_contact() -> None:
    """Display public contact channels."""
    typer.echo(_format_contact())


if __name__ == "__main__":
    cli_app()
