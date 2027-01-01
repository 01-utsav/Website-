"""Contact submission service.

Honesty rule: Never fake a successful submission when no delivery provider is configured.
Supports:
- webhook: POST JSON payload to settings.contact_webhook_url
- resend:  POST via Resend HTTP API using settings.resend_api_key
- smtp:    Send email via SMTP server using settings.smtp_*
- sqlite:  Persist message to a local SQLite database file (useful for self-hosted deployments)
- none:    Returns ContactNotConfiguredError (HTTP 503) with clear setup instructions
"""

from datetime import datetime, timezone
import logging
from pathlib import Path
import smtplib
import sqlite3
from email.message import EmailMessage
from typing import Dict
from uuid import uuid4

import httpx

from app.config import BASE_DIR, Settings
from app.schemas import ContactRequest

logger = logging.getLogger(__name__)


class ContactNotConfiguredError(RuntimeError):
    """Raised when no contact delivery provider is configured."""


class ContactDeliveryError(RuntimeError):
    """Raised when a configured delivery provider fails."""


def _init_sqlite_inbox(db_path: Path) -> None:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(db_path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS contact_messages (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                subject TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.commit()


def _deliver_sqlite(payload: ContactRequest, ref_id: str, settings: Settings) -> Dict[str, str]:
    db_path = BASE_DIR / "data" / "contact_inbox.db"
    if settings.database_url.startswith("sqlite:///"):
        raw = settings.database_url.removeprefix("sqlite:///")
        db_path = Path(raw)
    _init_sqlite_inbox(db_path)
    created_at = datetime.now(timezone.utc).isoformat()
    with sqlite3.connect(db_path) as conn:
        conn.execute(
            """
            INSERT INTO contact_messages (id, name, email, subject, message, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (ref_id, payload.name, payload.email, payload.subject, payload.message, created_at),
        )
        conn.commit()
    return {
        "status": "stored",
        "provider": "sqlite",
        "message": "Message recorded in the configured local inbox.",
        "reference_id": ref_id,
    }


def _deliver_webhook(payload: ContactRequest, ref_id: str, settings: Settings) -> Dict[str, str]:
    if not settings.contact_webhook_url:
        raise ContactNotConfiguredError("CONTACT_WEBHOOK_URL is not configured.")
    body = {
        "reference_id": ref_id,
        "name": payload.name,
        "email": payload.email,
        "subject": payload.subject,
        "message": payload.message,
        "submitted_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        response = httpx.post(settings.contact_webhook_url, json=body, timeout=10.0)
        response.raise_for_status()
    except httpx.HTTPError as exc:
        logger.exception("Webhook contact delivery failed")
        raise ContactDeliveryError("Unable to deliver message to the configured webhook.") from exc
    return {
        "status": "sent",
        "provider": "webhook",
        "message": "Message delivered successfully.",
        "reference_id": ref_id,
    }


def _deliver_resend(payload: ContactRequest, ref_id: str, settings: Settings) -> Dict[str, str]:
    if not settings.resend_api_key or not settings.contact_recipient_email:
        raise ContactNotConfiguredError(
            "RESEND_API_KEY and CONTACT_RECIPIENT_EMAIL must both be configured."
        )
    try:
        response = httpx.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {settings.resend_api_key}",
                "Content-Type": "application/json",
            },
            json={
                "from": settings.resend_from_email,
                "to": [settings.contact_recipient_email],
                "reply_to": payload.email,
                "subject": f"[Portfolio] {payload.subject}",
                "text": (
                    f"Reference: {ref_id}\n"
                    f"From: {payload.name} <{payload.email}>\n\n"
                    f"{payload.message}"
                ),
            },
            timeout=10.0,
        )
        response.raise_for_status()
    except httpx.HTTPError as exc:
        logger.exception("Resend contact delivery failed")
        raise ContactDeliveryError("Unable to deliver message via Resend.") from exc
    return {
        "status": "sent",
        "provider": "resend",
        "message": "Message delivered via email.",
        "reference_id": ref_id,
    }


def _deliver_smtp(payload: ContactRequest, ref_id: str, settings: Settings) -> Dict[str, str]:
    if not settings.smtp_host or not settings.contact_recipient_email:
        raise ContactNotConfiguredError(
            "SMTP_HOST and CONTACT_RECIPIENT_EMAIL must both be configured."
        )
    msg = EmailMessage()
    msg["Subject"] = f"[Portfolio] {payload.subject}"
    msg["From"] = settings.smtp_username or settings.resend_from_email
    msg["To"] = settings.contact_recipient_email
    msg["Reply-To"] = payload.email
    msg.set_content(
        f"Reference: {ref_id}\n"
        f"From: {payload.name} <{payload.email}>\n\n"
        f"{payload.message}"
    )
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
            if settings.smtp_use_tls:
                smtp.starttls()
            if settings.smtp_username and settings.smtp_password:
                smtp.login(settings.smtp_username, settings.smtp_password)
            smtp.send_message(msg)
    except OSError as exc:
        logger.exception("SMTP contact delivery failed")
        raise ContactDeliveryError("Unable to deliver message via SMTP.") from exc
    return {
        "status": "sent",
        "provider": "smtp",
        "message": "Message delivered via email.",
        "reference_id": ref_id,
    }


def submit_contact_message(payload: ContactRequest, settings: Settings) -> Dict[str, str]:
    ref_id = f"MSG-{uuid4().hex[:8].upper()}"
    provider = settings.contact_provider.strip().lower()

    if provider == "webhook":
        return _deliver_webhook(payload, ref_id, settings)
    if provider == "resend":
        return _deliver_resend(payload, ref_id, settings)
    if provider == "smtp":
        return _deliver_smtp(payload, ref_id, settings)
    if provider == "sqlite":
        return _deliver_sqlite(payload, ref_id, settings)

    raise ContactNotConfiguredError(
        "Contact delivery is not configured on this deployment. "
        "Set CONTACT_PROVIDER to webhook, resend, smtp, or sqlite in .env."
    )
