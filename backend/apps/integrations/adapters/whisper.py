"""Whisper speech-to-text adapter (OpenAI Whisper API).

Same small contract as the other adapters:
- `test(config) -> (ok, message)`
- `transcribe(config, audio_bytes, filename="audio.m4a") -> str`

Config schema: {api_key: str, model: str?}.  Uses the `openai` SDK (already a
dependency) against the hosted Whisper transcription endpoint.  No api_key →
ValueError, which the caller turns into an honest 501-style message rather than
fabricating a transcript.
"""

import io

from openai import OpenAI

_DEFAULT_MODEL = "whisper-1"


def _client(config: dict) -> OpenAI:
    api_key = config.get("api_key")
    if not api_key:
        raise ValueError(
            "Speech-to-text not configured (set a Whisper/OpenAI key in Integrations)."
        )
    return OpenAI(api_key=api_key)


def test(config: dict) -> tuple[bool, str]:
    """Confirm the key constructs a client. We avoid spending an audio call
    just to ping — a missing/empty key is the only failure we can cheaply
    detect without uploading media."""
    try:
        _client(config)
        return True, "OK — Whisper credential present"
    except Exception as e:  # noqa: BLE001
        return False, f"{type(e).__name__}: {e}"


def transcribe(config: dict, audio_bytes: bytes, filename: str = "audio.m4a") -> str:
    """Transcribe raw audio bytes to text via the OpenAI Whisper API."""
    client = _client(config)
    model = config.get("model") or _DEFAULT_MODEL
    buf = io.BytesIO(audio_bytes)
    buf.name = filename  # the SDK uses the name to infer the upload mime/type
    resp = client.audio.transcriptions.create(model=model, file=buf)
    return (getattr(resp, "text", "") or "").strip()
