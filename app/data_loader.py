"""Centralized JSON data loader shared across FastAPI and Portfolio CLI."""

from functools import lru_cache
import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.config import get_settings


def _read_json(path: Path) -> Any:
    if not path.exists():
        raise FileNotFoundError(f"Data file not found: {path}")
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def load_all_data() -> Dict[str, Any]:
    data_dir = get_settings().data_dir
    return {
        "site": _read_json(data_dir / "site.json"),
        "profile": _read_json(data_dir / "profile.json"),
        "skills": _read_json(data_dir / "skills.json"),
        "projects": _read_json(data_dir / "projects.json"),
        "experience": _read_json(data_dir / "experience.json"),
        "education": _read_json(data_dir / "education.json"),
        "achievements": _read_json(data_dir / "achievements.json"),
        "services": _read_json(data_dir / "services.json"),
        "testimonials": _read_json(data_dir / "testimonials.json"),
    }


def clear_data_cache() -> None:
    """No-op kept for backwards compatibility; JSON data is read fresh."""
    return None


def get_projects(
    category: Optional[str] = None,
    technology: Optional[str] = None,
    status: Optional[str] = None,
    featured: Optional[bool] = None,
) -> List[Dict[str, Any]]:
    projects: List[Dict[str, Any]] = list(load_all_data()["projects"])
    if category and category.lower() != "all":
        cat_l = category.lower()
        projects = [p for p in projects if p.get("category", "").lower() == cat_l]
    if technology and technology.lower() != "all":
        tech_l = technology.lower()
        projects = [
            p
            for p in projects
            if any(t.lower() == tech_l for t in p.get("technologies", []))
        ]
    if status and status.lower() != "all":
        status_l = status.lower()
        projects = [p for p in projects if p.get("status", "").lower() == status_l]
    if featured is not None:
        projects = [p for p in projects if bool(p.get("featured")) is featured]
    return sorted(projects, key=lambda p: p.get("order", 999))


def get_project_by_id(project_id: str) -> Optional[Dict[str, Any]]:
    for project in load_all_data()["projects"]:
        if project.get("id") == project_id:
            return project
    return None
