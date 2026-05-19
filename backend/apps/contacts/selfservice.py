"""DSG self-service contact portal — unauthenticated router.

Mounted in casanext/api.py at prefix "/cp" WITHOUT auth=django_auth.

A contact can:
  GET  /cp/contact-profile/<token>  — view their own stored data + consent flags
  POST /cp/contact-profile/<token>  — update email / phone / address and toggle
                                      newsletter_opt_in / gdpr_consent (with
                                      automatic timestamp on consent change)

Token is minted by the authenticated POST /api/contacts/{id}/dsg-token endpoint
via apps.public.tokens.mint(namespace="contact-profile", pk=contact.id).

Rate-limited per IP via apps.public.throttle.throttled().
"""

from __future__ import annotations

from django.http import HttpRequest
from django.utils import timezone
from ninja import Router, Schema
from ninja.errors import HttpError

from apps.public.throttle import throttled
from apps.public.tokens import resolve as resolve_token

router = Router(tags=["contact-portal"])

_NS = "contact-profile"


# ---------------------------------------------------------------------------
# Helper
# ---------------------------------------------------------------------------

def _resolve_contact(token: str):
    """Return the Contact or raise HttpError 404/422."""
    from apps.contacts.models import Contact  # local import keeps module clean

    try:
        pk = resolve_token(_NS, token)
    except ValueError as exc:
        raise HttpError(422, f"Invalid or expired token: {exc}") from exc

    try:
        return Contact.objects.select_related("agency").get(pk=pk)
    except Contact.DoesNotExist as exc:
        raise HttpError(404, "Contact not found.") from exc


def _contact_dict(c) -> dict:
    return {
        "id": c.id,
        "first_name": c.first_name,
        "last_name": c.last_name,
        "company_name": c.company_name,
        "email": c.email,
        "phone": c.phone,
        "mobile": c.mobile,
        "street": c.street,
        "city": c.city,
        "zip_code": c.zip_code,
        "country": c.country,
        "language": c.language,
        "gdpr_consent": c.gdpr_consent,
        "gdpr_consent_at": c.gdpr_consent_at.isoformat() if c.gdpr_consent_at else None,
        "newsletter_opt_in": c.newsletter_opt_in,
        "agency_name": c.agency.name if c.agency_id else "",
    }


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

class ContactProfileOut(Schema):
    id: int
    first_name: str
    last_name: str
    company_name: str
    email: str
    phone: str
    mobile: str
    street: str
    city: str
    zip_code: str
    country: str
    language: str
    gdpr_consent: bool
    gdpr_consent_at: str | None
    newsletter_opt_in: bool
    agency_name: str


class ContactProfileIn(Schema):
    email: str | None = None
    phone: str | None = None
    mobile: str | None = None
    street: str | None = None
    city: str | None = None
    zip_code: str | None = None
    country: str | None = None
    language: str | None = None
    newsletter_opt_in: bool | None = None
    gdpr_consent: bool | None = None


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@router.get("/contact-profile/{token}", response=ContactProfileOut, auth=None)
def get_contact_profile(request: HttpRequest, token: str):
    """Return the contact's own data for self-service review.

    No authentication — the token IS the credential.
    """
    if throttled(request, prefix="cp:get"):
        raise HttpError(429, "Too many requests. Please wait and try again.")

    c = _resolve_contact(token)
    return _contact_dict(c)


@router.post("/contact-profile/{token}", response=ContactProfileOut, auth=None)
def update_contact_profile(request: HttpRequest, token: str, payload: ContactProfileIn):
    """Allow the contact to update their own email/phone/address and consent flags.

    Consent changes are timestamped: when gdpr_consent is toggled to True the
    gdpr_consent_at field is set to now (DSG audit trail). Toggling to False
    preserves the last-given timestamp for the audit trail (only the flag changes).
    """
    if throttled(request, prefix="cp:post", max_requests=10):
        raise HttpError(429, "Too many requests. Please wait and try again.")

    c = _resolve_contact(token)

    updatable = ("email", "phone", "mobile", "street", "city", "zip_code", "country", "language")
    data = payload.dict(exclude_unset=True)

    for field in updatable:
        if field in data and data[field] is not None:
            value = data[field]
            if isinstance(value, str):
                value = value[:254] if field == "email" else value[:200]
            setattr(c, field, value)

    if "newsletter_opt_in" in data and data["newsletter_opt_in"] is not None:
        c.newsletter_opt_in = bool(data["newsletter_opt_in"])

    if "gdpr_consent" in data and data["gdpr_consent"] is not None:
        new_consent = bool(data["gdpr_consent"])
        if new_consent and not c.gdpr_consent:
            # Contact is newly granting consent — timestamp it (DSG audit).
            c.gdpr_consent_at = timezone.now()
        c.gdpr_consent = new_consent

    c.save()
    return _contact_dict(c)
