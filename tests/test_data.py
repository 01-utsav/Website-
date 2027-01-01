"""Integrity checks for centralized JSON portfolio data."""

from app.data_loader import load_all_data

REQUIRED_PROJECT_KEYS = {
    "id",
    "name",
    "category",
    "description",
    "detailedDescription",
    "problem",
    "solution",
    "features",
    "technologies",
    "role",
    "status",
    "githubUrl",
    "liveUrl",
    "image",
    "gallery",
    "featured",
}


def test_all_nine_projects_present_and_valid():
    data = load_all_data()
    projects = data["projects"]
    assert len(projects) == 9

    ids = set()
    for p in projects:
        assert REQUIRED_PROJECT_KEYS.issubset(p.keys()), f"Missing keys in {p.get('id')}"
        assert p["id"] not in ids
        ids.add(p["id"])
        assert isinstance(p["features"], list)
        assert isinstance(p["technologies"], list)
        assert isinstance(p["gallery"], list)

    featured_ids = [p["id"] for p in projects if p["featured"]]
    assert featured_ids == ["careerlink-nepal", "backend-playground", "utsav-os"]


def test_no_fabricated_testimonials_or_enabled_services_by_default():
    data = load_all_data()
    assert data["testimonials"]["enabled"] is False
    assert data["testimonials"]["items"] == []
    assert data["services"]["enabled"] is False


def test_no_fake_skill_percentages():
    data = load_all_data()
    for cat in data["skills"]["categories"]:
        for item in cat["items"]:
            assert "percentage" not in item
            assert "percent" not in item
