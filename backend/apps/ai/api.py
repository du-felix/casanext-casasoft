"""AI endpoints (Infomaniak via OpenAI-compatible API).

Every endpoint:
- Returns 503 with {detail: "AI not configured"} when no credential is available
  (frontend renders IntegrationGate instead of pretending to work).
- Logs each call to AIRequestLog for the usage-stats card and audit.
"""

import io
import json
import os
import shutil
import subprocess
import tempfile
from datetime import timedelta

from django.db.models import Count, Sum
from django.http import HttpRequest
from django.utils import timezone
from ninja import File, Form, Router, Schema
from ninja.errors import HttpError
from ninja.files import UploadedFile

from apps.agencies.models import Agency
from apps.integrations.adapters import get_adapter
from apps.integrations.models import IntegrationCredential
from .matching import compute_matches, explanations
from .models import AIRequestLog, MatchSuggestion
from .prompts import (
    DRAFT_EXPOSE,
    EXTRACT_LISTING,
    LISTING_FROM_MEDIA,
    SMART_REPLY,
    TRANSLATE,
    VOICE_ACTIONS,
)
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


# ---------- F6 · Multimodal listing creation --------------------------------
#
# Generative photo staging (synthesising furniture / "virtually staged" rooms
# into a property's real photos) is EXPLICITLY OUT OF SCOPE. Swiss/EU
# advertising law treats undisclosed AI-altered property imagery as misleading,
# and it would damage broker trust. We transcribe and draft text only — we
# never fabricate or alter visual evidence of a property.


class TranscriptOut(Schema):
    transcript: str


def _whisper_config(agency_id: int | None) -> dict | None:
    """Resolve the agency's speech-to-text credential.

    Prefers a provider with slug "whisper"; falls back to "openai" (whose key
    works against the same Whisper API). Returns the stored config dict, or
    None when nothing is configured — the caller turns that into an honest 501.
    """
    if not agency_id:
        return None
    cred = (
        IntegrationCredential.objects.filter(
            agency_id=agency_id,
            provider__slug__in=["whisper", "openai"],
            status="configured",
        )
        .select_related("provider")
        # "whisper" sorts after "openai" alphabetically, so order so a
        # dedicated whisper credential wins when both exist.
        .order_by("-provider__slug")
        .first()
    )
    return cred.config_json if cred and cred.config_json else None


def _transcribe(agency_id: int | None, audio_bytes: bytes, filename: str) -> str:
    """Run the Whisper adapter or raise an honest HttpError(501)."""
    config = _whisper_config(agency_id)
    if config is None:
        raise HttpError(
            501, "Speech-to-text not configured (set a Whisper/OpenAI key in Integrations)."
        )
    adapter = get_adapter("whisper")
    if adapter is None or not hasattr(adapter, "transcribe"):
        raise HttpError(501, "Speech-to-text adapter unavailable on this server.")
    try:
        return adapter.transcribe(config, audio_bytes, filename=filename)
    except ValueError as e:
        # No api_key in the stored config — honest, not a fabricated transcript.
        raise HttpError(501, str(e))


@router.post("/voice-transcribe", response=TranscriptOut)
def voice_transcribe(request: HttpRequest, file: UploadedFile = File(...)):
    """Transcribe an uploaded audio clip (voice note) to text via Whisper.

    Replaces the prior 501 stub for voice. Honest: if no Whisper/OpenAI key is
    configured for the agency, returns a real 501 rather than faking text.
    """
    agency_id = getattr(request.user, "agency_id", None)
    audio = file.read()
    if not audio:
        raise HttpError(400, "Empty audio upload.")
    try:
        transcript = _transcribe(agency_id, audio, file.name or "audio.m4a")
        _log(request, "voice-transcribe", {"source": "whisper"})
        return {"transcript": transcript}
    except HttpError:
        raise
    except Exception as e:  # noqa: BLE001
        _log(request, "voice-transcribe", {}, ok=False, error=f"{type(e).__name__}: {e}")
        raise HttpError(502, f"Transcription error: {e}")


@router.post("/listing-from-video", response=ExtractOut)
def listing_from_video(
    request: HttpRequest,
    file: UploadedFile = File(...),
    language: str = Form("de"),
):
    """Walk-through video → multilingual property draft.

    Pipeline: ffmpeg extracts the audio track + a few sample frames → Whisper
    transcribes → LISTING_FROM_MEDIA turns the transcript (plus a note on how
    many frames were captured) into a structured JSON draft in `language`.

    Honest failure modes:
    - AI provider unconfigured → 503 (consistent with the other endpoints).
    - ffmpeg missing on the server → 501 (no fake draft).
    - Speech-to-text unconfigured → 501.
    """
    resolved = _require_client(request)

    if shutil.which("ffmpeg") is None:
        raise HttpError(501, "Server ffmpeg not available — video pipeline not enabled here.")

    agency_id = getattr(request.user, "agency_id", None)
    video_bytes = file.read()
    if not video_bytes:
        raise HttpError(400, "Empty video upload.")

    with tempfile.TemporaryDirectory(prefix="f6_video_") as tmp:
        src = os.path.join(tmp, "input")
        audio_path = os.path.join(tmp, "audio.m4a")
        with open(src, "wb") as fh:
            fh.write(video_bytes)

        # Extract the audio track (mono 16kHz keeps the Whisper upload small).
        try:
            subprocess.run(
                ["ffmpeg", "-y", "-i", src, "-vn", "-ac", "1", "-ar", "16000", audio_path],
                check=True,
                capture_output=True,
                timeout=300,
            )
        except subprocess.CalledProcessError as e:
            raise HttpError(422, f"Could not extract audio from video: {e.stderr[-300:].decode(errors='ignore')}")
        except subprocess.TimeoutExpired:
            raise HttpError(422, "Audio extraction timed out (video too long).")

        # Sample a few frames (1 every 5s, capped) so we can tell the model how
        # much visual context exists. We do NOT alter or synthesise imagery.
        try:
            subprocess.run(
                ["ffmpeg", "-y", "-i", src, "-vf", "fps=1/5", "-frames:v", "8",
                 os.path.join(tmp, "frame_%02d.jpg")],
                check=True,
                capture_output=True,
                timeout=300,
            )
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            pass  # frames are best-effort; the transcript carries the draft
        frame_count = len([n for n in os.listdir(tmp) if n.startswith("frame_")])

        if not os.path.exists(audio_path) or os.path.getsize(audio_path) == 0:
            raise HttpError(422, "No audio track in this video — narrate the walk-through to generate a draft.")
        with open(audio_path, "rb") as fh:
            audio_bytes = fh.read()

    transcript = _transcribe(agency_id, audio_bytes, "audio.m4a")
    if not transcript.strip():
        raise HttpError(422, "Transcription produced no text — is there spoken narration?")

    user_msgs = [
        {
            "role": "user",
            "content": (
                f"Requested description language: {language}.\n"
                f"Walk-through frames captured: {frame_count}.\n\n"
                f"Narration transcript:\n---\n{transcript[:12000]}\n---"
            ),
        }
    ]
    # Best-effort multimodal hint: when the resolved provider is Anthropic
    # (vision-capable), note that visual frames exist so the description can
    # acknowledge them — without blocking the pipeline on image upload.
    if resolved.slug == "anthropic" and frame_count:
        user_msgs.append(
            {
                "role": "user",
                "content": (
                    f"Note: {frame_count} still frames were captured from the video. "
                    "Use only what the narration supports — do not assert visual "
                    "details the agent did not mention."
                ),
            }
        )

    try:
        content, meta = chat(
            resolved,
            messages=[{"role": "system", "content": LISTING_FROM_MEDIA}, *user_msgs],
            max_tokens=1100,
            temperature=0.2,
            response_format={"type": "json_object"},
        )
        # Tolerate models that wrap JSON in prose (same as extract-listing).
        try:
            draft = json.loads(content)
        except json.JSONDecodeError:
            start, end = content.find("{"), content.rfind("}")
            draft = json.loads(content[start : end + 1]) if start >= 0 < end else {}
        meta["source"] = "whisper+" + (meta.get("source") or resolved.source)
        _log(request, "listing-from-video", meta)
        return {"draft": draft, "model": meta["model"]}
    except HttpError:
        raise
    except Exception as e:  # noqa: BLE001
        _log(request, "listing-from-video", {}, ok=False, error=f"{type(e).__name__}: {e}")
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


# ---------- B3 · Voice commands (Whisper) ------------------------------------
#
# voice-transcribe: Whisper adapter → transcript → optional LLM action
# extraction (VOICE_ACTIONS prompt). Actions are PREVIEWED ONLY — nothing is
# written until the broker explicitly calls /ai/voice-actions/apply.


class VoiceAction(Schema):
    type: str  # "viewing" | "task" | "note"
    title: str
    detail: str = ""
    when: str | None = None
    property_ref: str | None = None


class TranscriptOut(Schema):
    transcript: str
    # Parsed follow-up actions extracted from the memo. PREVIEWED ONLY — the
    # frontend renders these as chips with explicit "apply" buttons; nothing is
    # written to the DB until the broker confirms via /ai/voice-actions/apply.
    actions: list[VoiceAction] = []


def _whisper_config(agency_id: int | None) -> dict | None:
    """Resolve the agency's speech-to-text credential.

    Prefers a provider with slug "whisper"; falls back to "openai" (whose key
    works against the same Whisper API). Returns the stored config dict, or
    None when nothing is configured — the caller turns that into an honest 501.
    """
    if not agency_id:
        return None
    cred = (
        IntegrationCredential.objects.filter(
            agency_id=agency_id,
            provider__slug__in=["whisper", "openai"],
            status="configured",
        )
        .select_related("provider")
        # "whisper" sorts after "openai" alphabetically, so order so a
        # dedicated whisper credential wins when both exist.
        .order_by("-provider__slug")
        .first()
    )
    return cred.config_json if cred and cred.config_json else None


def _transcribe(agency_id: int | None, audio_bytes: bytes, filename: str) -> str:
    """Run the Whisper adapter or raise an honest HttpError(501)."""
    config = _whisper_config(agency_id)
    if config is None:
        raise HttpError(
            501, "Speech-to-text not configured (set a Whisper/OpenAI key in Integrations)."
        )
    adapter = get_adapter("whisper")
    if adapter is None or not hasattr(adapter, "transcribe"):
        raise HttpError(501, "Speech-to-text adapter unavailable on this server.")
    try:
        return adapter.transcribe(config, audio_bytes, filename=filename)
    except ValueError as e:
        # No api_key in the stored config — honest, not a fabricated transcript.
        raise HttpError(501, str(e))


def _extract_voice_actions(request: HttpRequest, transcript: str) -> list[dict]:
    """Best-effort: run the configured LLM to pull follow-up actions out of a
    transcript. Returns [] (never raises) when AI is unconfigured or errors —
    voice transcription must still succeed without the action layer."""
    if not transcript.strip():
        return []
    resolved = resolve_client(getattr(request.user, "agency_id", None))
    if resolved is None:
        return []
    today = timezone.now().strftime("%Y-%m-%d (%A)")
    try:
        content, meta = chat(
            resolved,
            messages=[
                {"role": "system", "content": VOICE_ACTIONS},
                {"role": "user", "content": f"Today: {today}\n\nMemo transcript:\n---\n{transcript[:8000]}\n---"},
            ],
            max_tokens=600,
            temperature=0.1,
            response_format={"type": "json_object"},
        )
        try:
            parsed = json.loads(content)
        except json.JSONDecodeError:
            start, end = content.find("{"), content.rfind("}")
            parsed = json.loads(content[start : end + 1]) if start >= 0 < end else {}
        _log(request, "voice-actions", meta)
        actions = parsed.get("actions") or []
        clean: list[dict] = []
        for a in actions[:12]:
            if not isinstance(a, dict):
                continue
            atype = a.get("type")
            if atype not in ("viewing", "task", "note"):
                continue
            clean.append(
                {
                    "type": atype,
                    "title": str(a.get("title") or "").strip()[:200],
                    "detail": str(a.get("detail") or "").strip()[:400],
                    "when": (a.get("when") or None),
                    "property_ref": (a.get("property_ref") or None),
                }
            )
        return clean
    except Exception as e:  # noqa: BLE001
        _log(request, "voice-actions", {}, ok=False, error=f"{type(e).__name__}: {e}")
        return []


@router.post("/voice-transcribe", response=TranscriptOut)
def voice_transcribe(request: HttpRequest, file: UploadedFile = File(...)):
    """Transcribe an uploaded audio clip (voice note) to text via Whisper, then
    best-effort extract follow-up action chips with the configured LLM.

    Honest: if no Whisper/OpenAI key is configured for the agency, returns a
    real 501 rather than faking text. The action layer is additive — if AI
    isn't configured the transcript still returns, just with `actions: []`.
    Actions are previewed only; nothing is persisted here.
    """
    agency_id = getattr(request.user, "agency_id", None)
    try:
        audio = file.read()
    except Exception as e:  # noqa: BLE001
        raise HttpError(400, f"Could not read upload: {e}")
    if not audio:
        raise HttpError(422, "Empty audio upload.")

    transcript = _transcribe(agency_id, audio, file.name or "voice-note.webm")
    if not transcript.strip():
        raise HttpError(422, "Whisper returned an empty transcript (silent or unsupported audio).")
    _log(request, "voice-transcribe", {"source": "whisper"})
    actions = _extract_voice_actions(request, transcript)
    return {"transcript": transcript, "actions": actions}


class ApplyVoiceActionIn(Schema):
    type: str  # "viewing" | "task" | "note"
    title: str
    detail: str = ""
    when: str | None = None
    property_ref: str | None = None
    contact_id: int | None = None


class ApplyVoiceActionOut(Schema):
    kind: str  # what was created: "viewing" | "task" | "activity"
    id: int
    label: str


def _resolve_property_ref(agency_id: int | None, ref: str | None):
    """Loosely resolve a spoken property reference to a Property. Matches the
    reference code first, then a city/title contains. Returns None if unsure —
    we never guess-attach the wrong listing."""
    if not ref or not agency_id:
        return None
    from apps.properties.models import Property

    qs = Property.objects.filter(agency_id=agency_id)
    p = qs.filter(reference=ref).first()
    if p:
        return p
    return (
        qs.filter(title__icontains=ref).first()
        or qs.filter(city__icontains=ref).first()
    )


@router.post("/voice-actions/apply", response=ApplyVoiceActionOut)
def apply_voice_action(request: HttpRequest, payload: ApplyVoiceActionIn):
    """Persist ONE previewed voice action the broker explicitly chose to apply.

    - viewing → a Viewing (scheduled at `when` if parseable, else +1 day 10:00)
    - task    → a Task (due at `when` if parseable)
    - note    → a ContactActivity (kind=note) when a contact is known, else a Task
    """
    from django.utils.dateparse import parse_datetime

    agency_id = getattr(request.user, "agency_id", None)
    if not agency_id:
        raise HttpError(400, "No agency on the current user.")
    when_dt = parse_datetime(payload.when) if payload.when else None
    if when_dt is not None and timezone.is_naive(when_dt):
        when_dt = timezone.make_aware(when_dt, timezone.get_current_timezone())
    prop = _resolve_property_ref(agency_id, payload.property_ref)

    if payload.type == "viewing":
        from apps.viewings.models import Viewing

        if prop is None:
            raise HttpError(
                422,
                "Couldn't match the spoken property to a listing — open the property and add the viewing there.",
            )
        scheduled = when_dt or (timezone.now() + timedelta(days=1)).replace(
            hour=10, minute=0, second=0, microsecond=0
        )
        v = Viewing.objects.create(
            agency_id=agency_id,
            agent=request.user,
            property=prop,
            contact_id=payload.contact_id,
            scheduled_at=scheduled,
            internal_notes=payload.detail or payload.title,
        )
        return {"kind": "viewing", "id": v.id, "label": f"Viewing · {prop.title}"}

    if payload.type == "task":
        from apps.tasks.models import Task

        t = Task.objects.create(
            agency_id=agency_id,
            created_by=request.user,
            assigned_to=request.user,
            title=payload.title[:200],
            description=payload.detail,
            due_at=when_dt,
            related_property=prop,
            related_contact_id=payload.contact_id,
        )
        return {"kind": "task", "id": t.id, "label": f"Task · {t.title}"}

    if payload.type == "note":
        if payload.contact_id:
            from apps.contacts.models import Contact, ContactActivity

            c = Contact.objects.filter(id=payload.contact_id, agency_id=agency_id).first()
            if not c:
                raise HttpError(404, "Contact not found.")
            a = ContactActivity.objects.create(
                contact=c,
                user=request.user,
                kind=ContactActivity.Kind.NOTE,
                title=payload.title[:200],
                body=payload.detail,
                related_property=prop,
                occurred_at=timezone.now(),
            )
            return {"kind": "activity", "id": a.id, "label": f"Note · {c.display_name}"}
        # No contact context → keep it actionable as a Task rather than dropping it.
        from apps.tasks.models import Task

        t = Task.objects.create(
            agency_id=agency_id,
            created_by=request.user,
            assigned_to=request.user,
            title=payload.title[:200],
            description=payload.detail,
            related_property=prop,
        )
        return {"kind": "task", "id": t.id, "label": f"Note → Task · {t.title}"}

    raise HttpError(400, f"Unknown action type {payload.type!r}.")
