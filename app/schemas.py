"""Pydantic schemas for request/response validation."""

from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator


class ContactRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=254)
    subject: str = Field(..., min_length=2, max_length=140)
    message: str = Field(..., min_length=10, max_length=4000)
    # Honeypot spam field — must remain empty for legitimate users
    website: str = Field(default="", max_length=200)

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, value: str) -> str:
        cleaned = value.strip()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1] or " " in cleaned:
            raise ValueError("Please provide a valid email address.")
        return cleaned

    @field_validator("name", "subject", "message")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("This field cannot be blank.")
        return cleaned


class ContactResponse(BaseModel):
    status: Literal["sent", "stored"]
    provider: str
    message: str
    reference_id: str


class CliRequest(BaseModel):
    command: str = Field(..., min_length=1, max_length=120)


class CliResponse(BaseModel):
    command: str
    exit_code: int
    output: str
    available_commands: List[str]


class BreakRequest(BaseModel):
    scenario: Literal["validation_error", "not_found", "rate_limit", "unauthorized", "timeout_guard"]


class AutomationRunRequest(BaseModel):
    workflow: Literal["csv_summary", "rbac_matrix_check", "api_health_digest"]
    payload: Optional[Dict[str, Any]] = None
