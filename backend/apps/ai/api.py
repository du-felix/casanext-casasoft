"""AI endpoints (Infomaniak via OpenAI-compatible API).

Every endpoint:
- Returns 503 with {detail: "AI not configured"} when no credential is available
  (frontend renders IntegrationGate instead of pretending to work).
- Logs each call to AIRequestLog for the usage-stats card and audit.
"""

import io
import json
from datetime import timedelta

from django.db.models import Count, Sum
from django.http import HttpRequest
from django.utils import timezone
from ninja import File, Router, Schema
from ninja.errors import HttpError
from ninja.files import UploadedFile

from apps.agencies.models import Agency
from apps.integrations.models import IntegrationCredential
from .matching import compute_matches, explanations
from .models import AIRequestLog, MatchSuggestion
from .prompts import DRAFT_EXPOSE, EXTRACT_LISTING, SMART_REPLY, TRANSLATE
from .services import chat, resolve_client

router = Router(tags=["ai"])


# ---------- Schemas ----------------------------------------------------------


class SmartReplyIn(Schema):
    thread_text: str
    tone: str | None = "professional"
    language: str | None = None  # auto-detect when missing


class SmartReplyOut(Schema):
    reply: str
    model: str


class TranslateIn(Schema):
    text: str
    target_languages: list[str] = ["de", "fr", "it", "en"]


class TranslateOut(Schema):
    translations: dict
    model: str


class ExtractIn(Schema):
    text: str


class ExtractOut(Schema):
    draft: dict
    model: str


class DraftExposeIn(Schema):
    property_id: int | None = None
    summary: str  # short pre-prompt of the property's facts
    language: str = "en"
    tone: str = "confident"


class DraftExposeOut(Schema):
    text: str
    model: str


class UsageOut(Schema):
    total_calls: int
    prompt_tokens: int
    completion_tokens: int
    by_endpoint: dict
    hours_saved_est: float
    configured: bool


# ---------- Helpers ----------------------------------------------------------


def _require_client(request: HttpRequest):
    resolved = resolve_client(getattr(request.user, "agency_id", None))
    if resolved is None:
        raise HttpError(503, "AI not configured. Add Infomaniak credentials in Settings → Integrations.")
    return resolved


def _log(request: HttpRequest, endpoint: str, meta: dict, *, ok: bool = True, error: str = ""):
    AIRequestLog.objects.create(
        agency_id=getattr(request.user, "agency_id", None),
        user=request.user if getattr(request.user, "is_authenticated", False) else None,
        endpoint=endpoint,
        model=meta.get("model", ""),
        source=meta.get("source", ""),
        prompt_tokens=meta.get("prompt_tokens", 0),
        completion_tokens=meta.get("completion_tokens", 0),
        latency_ms=meta.get("latency_ms", 0),
        ok=ok,
        error=error[:380],
    )


# ---------- Endpoints --------------------------------------------------------


@router.post("/smart-reply", response=SmartReplyOut)
def smart_reply(request: HttpRequest, payload: SmartReplyIn):
    resolved = _require_client(request)
    lang_hint = f" Reply in {payload.language}." if payload.language else ""
    tone_hint = f" Tone: {payload.tone}." if payload.tone else ""
    user_msg = (
        f"Incoming message:\n---\n{payload.thread_text}\n---\n"
        f"Draft a reply.{tone_hint}{lang_hint}"
    )
    try:
        content, meta = chat(
            resolved,
            messages=[
                {"role": "system", "content": SMART_REPLY},
                {"role": "user", "content": user_msg},
            ],
            max_tokens=400,
        )
        _log(request, "smart-reply", meta)
        return {"reply": content.strip(), "model": meta["model"]}
    except Exception as e:  # noqa: BLE001
        _log(request, "smart-reply", {}, ok=False, error=f"{type(e).__name__}: {e}")
        raise HttpError(502, f"AI provider error: {e}")


@router.post("/translate", response=TranslateOut)
def translate(request: HttpRequest, payload: TranslateIn):
    resolved = _require_client(request)
    LANG_NAMES = {"de": "German", "fr": "French", "it": "Italian", "en": "English"}
    out: dict = {}
    model_used = ""
    total_meta = {"prompt_tokens": 0, "completion_tokens": 0, "latency_ms": 0, "model": "", "source": ""}
    try:
        for lang in payload.target_languages:
            target = LANG_NAMES.get(lang, lang)
            content, meta = chat(
                resolved,
                messages=[
                    {"role": "system", "content": TRANSLATE},
                    {"role": "user", "content": f"Translate to {target}:\n\n{payload.text}"},
                ],
                max_tokens=900,
                temperature=0.2,
            )
            out[lang] = content.strip()
            model_used = meta["model"]
            total_meta["prompt_tokens"] += meta["prompt_tokens"]
            total_meta["completion_tokens"] += meta["completion_tokens"]
            total_meta["latency_ms"] += meta["latency_ms"]
            total_meta["model"] = meta["model"]
            total_meta["source"] = meta["source"]
        _log(request, "translate", total_meta)
        return {"translations": out, "model": model_used}
    except Exception as e:  # noqa: BLE001
        _log(request, "translate", total_meta, ok=False, error=f"{type(e).__name__}: {e}")
        raise HttpError(502, f"AI provider error: {e}")


@router.post("/extract-listing", response=ExtractOut)
def extract_listing(request: HttpRequest, payload: ExtractIn):
    resolved = _require_client(request)
    try:
        content, meta = chat(
            resolved,
            messages=[
                {"role": "system", "content": EXTRACT_LISTING},
                {"role": "user", "content": payload.text[:12000]},
            ],
            max_tokens=900,
            temperature=0.1,
            response_format={"type": "json_object"},
        )
        # Tolerate models that wrap JSON in prose.
        try:
            draft = json.loads(content)
        except json.JSONDecodeError:
            start, end = content.find("{"), content.rfind("}")
            draft = json.loads(content[start : end + 1]) if start >= 0 < end else {}
        _log(request, "extract-listing", meta)
        return {"draft": draft, "model": meta["model"]}
    except HttpError:
        raise
    except Exception as e:  # noqa: BLE001
        _log(request, "extract-listing", {}, ok=False, error=f"{type(e).__name__}: {e}")
        raise HttpError(502, f"AI provider error: {e}")


@router.post("/extract-listing-pdf", response=ExtractOut)
def extract_listing_pdf(request: HttpRequest, file: UploadedFile = File(...)):
    """Accept a PDF upload, extract text with pypdf, then run extract-listing."""
    from pypdf import PdfReader

    resolved = _require_client(request)
    try:
        reader = PdfReader(io.BytesIO(file.read()))
        text = "\n".join((page.extract_text() or "") for page in reader.pages)
    except Exception as e:  # noqa: BLE001
        raise HttpError(400, f"Could not read PDF: {e}")
    if not text.strip():
        raise HttpError(422, "No extractable text in this PDF. Scanned-image PDFs need OCR (not in this pass).")

    try:
        content, meta = chat(
            resolved,
            messages=[
                {"role": "system", "content": EXTRACT_LISTING},
                {"role": "user", "content": text[:12000]},
            ],
            max_tokens=900,
            temperature=0.1,
            response_format={"type": "json_object"},
        )
        try:
            draft = json.loads(content)
        except json.JSONDecodeError:
            start, end = content.find("{"), content.rfind("}")
            draft = json.loads(content[start : end + 1]) if start >= 0 < end else {}
        _log(request, "extract-listing", meta)
        return {"draft": draft, "model": meta["model"]}
    except HttpError:
        raise
    except Exception as e:  # noqa: BLE001
        _log(request, "extract-listing", {}, ok=False, error=f"{type(e).__name__}: {e}")
        raise HttpError(502, f"AI provider error: {e}")


@router.post("/draft-expose", response=DraftExposeOut)
def draft_expose(request: HttpRequest, payload: DraftExposeIn):
    resolved = _require_client(request)
    user_msg = (
        f"Property facts:\n{payload.summary}\n\n"
        f"Write the exposé text in {payload.language}. Tone: {payload.tone}."
    )
    try:
        content, meta = chat(
            resolved,
            messages=[
                {"role": "system", "content": DRAFT_EXPOSE},
                {"role": "user", "content": user_msg},
            ],
            max_tokens=600,
        )
        _log(request, "draft-expose", meta)
        return {"text": content.strip(), "model": meta["model"]}
    except Exception as e:  # noqa: BLE001
        _log(request, "draft-expose", {}, ok=False, error=f"{type(e).__name__}: {e}")
        raise HttpError(502, f"AI provider error: {e}")


class MatchIn(Schema):
    property_id: int
    rerank_with_ai: bool = True


class MatchRow(Schema):
    contact_id: int
    contact_name: str
    contact_email: str
    search_profile_id: int | None
    search_profile_title: str
    score: int
    rationale: str


class MatchOut(Schema):
    property_id: int
    property_title: str
    matches: list[MatchRow]
    ai_rationales: bool  # whether LLM rationales were generated this run


@router.post("/match-buyer", response=MatchOut)
def match_buyer(request: HttpRequest, payload: MatchIn):
    """Score this property against every active search profile in the agency.

    Deterministic — works without AI credentials. When the Infomaniak credential
    is configured, also asks the LLM for a one-sentence rationale per top match.
    """
    from apps.properties.models import Property

    prop = Property.objects.filter(id=payload.property_id, agency_id=request.user.agency_id).first()
    if not prop:
        raise HttpError(404, "Property not found")

    pairs = compute_matches(prop, min_score=50, limit=30)

    # Optional LLM rerank: keep the deterministic score, but ask the model for
    # a one-sentence rationale per match. Silently skipped when AI isn't configured.
    resolved = resolve_client(request.user.agency_id) if payload.rerank_with_ai else None
    used_ai = False
    rationales: dict[int, str] = {}
    if resolved and pairs:
        ai_summary = f"Property: {prop.title} · {prop.city} · {prop.rooms or '?'} rooms · CHF {prop.price or '?'}"
        for sp, _score in pairs[:10]:
            user_msg = (
                f"{ai_summary}\n\nBuyer wishlist '{sp.title}' for {sp.contact.display_name}:\n"
                f"types={sp.property_types}, cities={sp.cities}, rooms {sp.min_rooms}-{sp.max_rooms}, "
                f"budget {sp.min_price}-{sp.max_price}, notes={sp.notes[:200]}.\n"
                f"In ONE sentence (≤20 words), why is this a fit?"
            )
            try:
                content, meta = chat(
                    resolved,
                    messages=[
                        {"role": "system", "content": "You write one-sentence match rationales for Swiss brokers. Be concrete and concise."},
                        {"role": "user", "content": user_msg},
                    ],
                    max_tokens=60,
                    temperature=0.4,
                )
                rationales[sp.id] = content.strip().strip('"')
                used_ai = True
                _log(request, "match-buyer", meta)
            except Exception:  # noqa: BLE001
                rationales[sp.id] = ""

    # Persist + serialize
    rows: list[dict] = []
    for sp, score in pairs:
        rationale = rationales.get(sp.id) or " · ".join(explanations(prop, sp)) or "Hard-filter match"
        ms, _ = MatchSuggestion.objects.update_or_create(
            property=prop,
            contact=sp.contact,
            search_profile=sp,
            defaults={"score": score, "rationale": rationale},
        )
        rows.append(
            {
                "contact_id": sp.contact_id,
                "contact_name": sp.contact.display_name,
                "contact_email": sp.contact.email or "",
                "search_profile_id": sp.id,
                "search_profile_title": sp.title,
                "score": score,
                "rationale": ms.rationale,
            }
        )

    return {
        "property_id": prop.id,
        "property_title": prop.title,
        "matches": rows,
        "ai_rationales": used_ai,
    }


@router.get("/matches/{property_id}", response=MatchOut)
def list_matches(request: HttpRequest, property_id: int):
    """Read previously computed matches for a property."""
    from apps.properties.models import Property

    prop = Property.objects.filter(id=property_id, agency_id=request.user.agency_id).first()
    if not prop:
        raise HttpError(404, "Property not found")
    rows = []
    for ms in (
        MatchSuggestion.objects.filter(property=prop, dismissed=False)
        .select_related("contact", "search_profile")
        .order_by("-score")[:30]
    ):
        rows.append(
            {
                "contact_id": ms.contact_id,
                "contact_name": ms.contact.display_name,
                "contact_email": ms.contact.email or "",
                "search_profile_id": ms.search_profile_id,
                "search_profile_title": ms.search_profile.title if ms.search_profile else "",
                "score": ms.score,
                "rationale": ms.rationale,
            }
        )
    return {"property_id": prop.id, "property_title": prop.title, "matches": rows, "ai_rationales": False}


class ProviderOption(Schema):
    slug: str
    name: str
    configured: bool
    adapter_ready: bool


class ProvidersOut(Schema):
    active_slug: str
    active_source: str  # "agency-preference" | "agency-auto" | "platform" | "none"
    options: list[ProviderOption]


@router.get("/providers", response=ProvidersOut)
def list_providers(request: HttpRequest):
    """Which AI providers does this agency have? Which is currently in use?"""
    from apps.integrations.models import IntegrationProvider

    agency_id = getattr(request.user, "agency_id", None)
    resolved = resolve_client(agency_id)
    active_slug = resolved.slug if resolved else ""
    active_source = (
        "none"
        if not resolved
        else "platform"
        if resolved.source == "platform"
        else "agency-preference"
        if agency_id and Agency.objects.filter(id=agency_id, ai_provider_slug=active_slug).exists()
        else "agency-auto"
    )

    options: list[dict] = []
    configured_slugs = set(
        IntegrationCredential.objects.filter(
            agency_id=agency_id, provider__kind="ai", status="configured"
        ).values_list("provider__slug", flat=True)
    ) if agency_id else set()

    for p in IntegrationProvider.objects.filter(kind="ai"):
        options.append(
            {
                "slug": p.slug,
                "name": p.name,
                "configured": p.slug in configured_slugs,
                "adapter_ready": p.adapter_status == "ready",
            }
        )

    return {"active_slug": active_slug, "active_source": active_source, "options": options}


@router.get("/usage-stats", response=UsageOut)
def usage_stats(request: HttpRequest):
    """Aggregates of the last 7 days for the AIHub KPI cards."""
    agency_id = getattr(request.user, "agency_id", None)
    since = timezone.now() - timedelta(days=7)
    qs = AIRequestLog.objects.filter(agency_id=agency_id, created_at__gte=since, ok=True)
    by_endpoint = {
        row["endpoint"]: row["n"] for row in qs.values("endpoint").annotate(n=Count("id"))
    }
    totals = qs.aggregate(p=Sum("prompt_tokens"), c=Sum("completion_tokens"), n=Count("id"))
    # Rough "hours saved" estimate — 90 seconds per AI-assisted task.
    hours_saved = round(((totals["n"] or 0) * 90) / 3600.0, 1)
    return {
        "total_calls": totals["n"] or 0,
        "prompt_tokens": totals["p"] or 0,
        "completion_tokens": totals["c"] or 0,
        "by_endpoint": by_endpoint,
        "hours_saved_est": hours_saved,
        "configured": resolve_client(agency_id) is not None,
    }
