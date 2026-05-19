"""Swiss compliance automation API — GwG/KYC, Lex Koller, DSG consent.

Tenant scoping: every query is filtered by request.user.agency_id
(superusers see all). Nothing here is legal advice; the Lex Koller rule
engine is deterministic and the AI layer only explains its output.
"""

from __future__ import annotations

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router, Schema

from apps.contacts.models import Contact

from . import lexkoller
from .models import ConsentRecord, KycCheck

router = Router(tags=["compliance"])


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #
def _agency_id(request: HttpRequest) -> int | None:
    return getattr(request.user, "agency_id", None)


def _get_contact(request: HttpRequest, contact_id: int) -> Contact:
    qs = Contact.objects.all()
    if not request.user.is_superuser and _agency_id(request):
        qs = qs.filter(agency_id=_agency_id(request))
    return get_object_or_404(qs, pk=contact_id)


def _kyc_dict(k: KycCheck) -> dict:
    return {
        "id": k.id,
        "contact_id": k.contact_id,
        "status": k.status,
        "risk_level": k.risk_level,
        "pep_flag": k.pep_flag,
        "notes": k.notes,
        "checked_at": k.checked_at.isoformat() if k.checked_at else None,
        "created_at": k.created_at.isoformat(),
    }


def _consent_dict(c: ConsentRecord) -> dict:
    return {
        "id": c.id,
        "contact_id": c.contact_id,
        "kind": c.kind,
        "granted": c.granted,
        "source": c.source,
        "created_at": c.created_at.isoformat(),
    }


# --------------------------------------------------------------------------- #
# Schemas
# --------------------------------------------------------------------------- #
class KycIn(Schema):
    contact_id: int


class LexKollerIn(Schema):
    nationality: str
    residency_permit: str = ""
    property_type: str = ""
    intended_use: str = ""


class ConsentIn(Schema):
    contact_id: int
    kind: str
    granted: bool
    source: str = ""


# --------------------------------------------------------------------------- #
# KYC / GwG
# --------------------------------------------------------------------------- #
@router.post("/kyc")
def run_kyc(request: HttpRequest, payload: KycIn):
    """Create or refresh the KYC check for a contact.

    Screens the contact name against public sanctions lists via the
    honest sanctions adapter stub (never fabricates a hit).
    """
    contact = _get_contact(request, payload.contact_id)
    agency_id = _agency_id(request)

    # Sanctions screening via the integrations adapter (honest stub).
    from apps.integrations.adapters import get_adapter

    adapter = get_adapter("sanctions")
    if adapter is not None and hasattr(adapter, "screen"):
        result = adapter.screen(contact.display_name)
    else:  # pragma: no cover - adapter always present
        result = {"hit": False, "source": "sanctions adapter unavailable"}

    hit = bool(result.get("hit"))
    source = result.get("source", "")

    if hit:
        status = KycCheck.Status.FLAGGED
        risk = KycCheck.RiskLevel.HIGH
        notes = f"Sanctions screening HIT against {source}. Manual review required."
    else:
        status = KycCheck.Status.CLEARED
        risk = KycCheck.RiskLevel.LOW
        notes = (
            f"No sanctions hit. Screened against: {source}. "
            "Note: screening is an honest stub until the public SECO/EU "
            "dataset is wired — treat as preliminary."
        )

    check = (
        KycCheck.objects.filter(agency_id=agency_id, contact=contact)
        .order_by("-created_at")
        .first()
    )
    if check is None:
        check = KycCheck(agency_id=agency_id, contact=contact)

    check.status = status
    check.risk_level = risk
    check.notes = notes
    check.checked_at = timezone.now()
    check.save()

    return {
        "kyc": _kyc_dict(check),
        "screening": {"hit": hit, "source": source},
    }


# --------------------------------------------------------------------------- #
# Lex Koller
# --------------------------------------------------------------------------- #
@router.post("/lexkoller")
def run_lexkoller(request: HttpRequest, payload: LexKollerIn):
    """Deterministic Lex Koller pre-screen + optional plain-language note.

    The rule engine decides. The AI layer ONLY explains the rule output in
    plain language and is explicitly told not to give legal advice.
    """
    result = lexkoller.assess(
        nationality=payload.nationality,
        residency_permit=payload.residency_permit,
        property_type=payload.property_type,
        intended_use=payload.intended_use,
    )

    explanation = ""
    try:
        from apps.ai.services import chat, resolve_client

        resolved = resolve_client(_agency_id(request))
        if resolved is not None:
            system = (
                "You assist Swiss real-estate brokers. You will be given the "
                "OUTPUT of a deterministic Lex Koller pre-screening rule. Your "
                "ONLY job is to explain that result in plain language so a "
                "broker understands the next step. You MUST NOT give legal "
                "advice, MUST NOT change or second-guess the rule's verdict, "
                "and MUST end by stating that a licensed professional / the "
                "cantonal authority makes the binding decision. Keep it to "
                "2-4 short sentences."
            )
            user = (
                f"Inputs: nationality={payload.nationality!r}, "
                f"residency_permit={payload.residency_permit!r}, "
                f"property_type={payload.property_type!r}, "
                f"intended_use={payload.intended_use!r}.\n"
                f"Rule result: risk={result['risk']!r}, "
                f"rule={result['rule']!r}, permits={result['permits']!r}.\n"
                "Explain this to the broker."
            )
            content, _meta = chat(
                resolved,
                messages=[
                    {"role": "system", "content": system},
                    {"role": "user", "content": user},
                ],
                max_tokens=300,
            )
            explanation = content.strip()
    except Exception:  # noqa: BLE001
        # AI is a nice-to-have; the deterministic result still stands.
        explanation = ""

    return {
        "risk": result["risk"],
        "rule": result["rule"],
        "permits": result["permits"],
        "explanation": explanation,
        "disclaimer": (
            "Automated pre-screening only — not legal advice. The cantonal "
            "Lex Koller authority / a licensed professional makes the "
            "binding decision."
        ),
    }


# --------------------------------------------------------------------------- #
# DSG consent ledger (append-only)
# --------------------------------------------------------------------------- #
@router.post("/consent")
def add_consent(request: HttpRequest, payload: ConsentIn):
    """Append a consent record (DSG). Never updates/deletes existing rows."""
    contact = _get_contact(request, payload.contact_id)
    record = ConsentRecord.objects.create(
        contact=contact,
        kind=payload.kind,
        granted=payload.granted,
        source=payload.source,
    )
    return _consent_dict(record)


# --------------------------------------------------------------------------- #
# Per-contact compliance summary
# --------------------------------------------------------------------------- #
@router.get("/contact/{contact_id}")
def contact_summary(request: HttpRequest, contact_id: int):
    contact = _get_contact(request, contact_id)
    agency_id = _agency_id(request)

    kyc_qs = KycCheck.objects.filter(contact=contact)
    if not request.user.is_superuser and agency_id:
        kyc_qs = kyc_qs.filter(agency_id=agency_id)
    latest_kyc = kyc_qs.order_by("-created_at").first()

    consents = ConsentRecord.objects.filter(contact=contact).order_by("-created_at")

    return {
        "contact_id": contact.id,
        "contact_name": contact.display_name,
        "kyc": _kyc_dict(latest_kyc) if latest_kyc else None,
        "kyc_history": [_kyc_dict(k) for k in kyc_qs.order_by("-created_at")],
        "consents": [_consent_dict(c) for c in consents],
    }


# --------------------------------------------------------------------------- #
# Mandate completeness checklist (defensive — mandates app may not exist yet)
# --------------------------------------------------------------------------- #
@router.get("/mandate-checklist/{mandate_id}")
def mandate_checklist(request: HttpRequest, mandate_id: int):
    """Mandate-completeness checklist.

    The mandates module may not be built yet — degrade gracefully instead
    of 500-ing.
    """
    try:
        from apps.mandates.models import Mandate
    except Exception:  # noqa: BLE001
        Mandate = None

    if Mandate is None:
        return {
            "available": False,
            "note": "mandates module not present yet",
        }

    qs = Mandate.objects.all()  # pragma: no cover - mandates app absent in F4
    if not request.user.is_superuser and _agency_id(request):
        qs = qs.filter(agency_id=_agency_id(request))
    mandate = get_object_or_404(qs, pk=mandate_id)

    checks = {
        "has_owner_contact": bool(getattr(mandate, "owner_id", None)),
        "has_property": bool(getattr(mandate, "property_id", None)),
        "has_signed_date": bool(getattr(mandate, "signed_at", None)),
        "has_commission": bool(getattr(mandate, "commission_rate", None)),
    }
    return {
        "available": True,
        "mandate_id": mandate.id,
        "checks": checks,
        "complete": all(checks.values()),
    }
