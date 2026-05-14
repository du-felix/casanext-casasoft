"""Anthropic adapter — Claude (Opus / Sonnet / Haiku).

Same contract as `infomaniak.py`:
- `test(config) -> (ok, message)`
- `chat(config, messages, max_tokens, temperature, response_format) -> (content, meta)`

Models default to `claude-haiku-4-5-20251001` (cheap + fast) unless the config sets one.
"""

import anthropic


def _client(config: dict) -> anthropic.Anthropic:
    api_key = config.get("api_key")
    if not api_key:
        raise ValueError("api_key is required")
    return anthropic.Anthropic(api_key=api_key)


def test(config: dict) -> tuple[bool, str]:
    try:
        client = _client(config)
        model = config.get("model") or "claude-haiku-4-5-20251001"
        resp = client.messages.create(
            model=model,
            max_tokens=1,
            messages=[{"role": "user", "content": "ping"}],
        )
        return True, f"OK — responded with {resp.model}"
    except Exception as e:  # noqa: BLE001
        return False, f"{type(e).__name__}: {e}"


def chat(
    config: dict,
    messages: list[dict],
    *,
    max_tokens: int = 512,
    temperature: float = 0.4,
    response_format: dict | None = None,
) -> tuple[str, dict]:
    """OpenAI-style chat → Anthropic Messages API.

    response_format={"type": "json_object"} is honored by appending a "Return
    strict JSON" instruction to the system prompt — Anthropic doesn't have a
    native JSON-mode but the models follow this reliably.
    """
    import time

    client = _client(config)
    model = config.get("model") or "claude-haiku-4-5-20251001"

    system = "\n".join(m["content"] for m in messages if m["role"] == "system")
    user_msgs = [{"role": m["role"], "content": m["content"]} for m in messages if m["role"] != "system"]

    if response_format and response_format.get("type") == "json_object":
        json_hint = "\n\nReturn ONLY valid JSON. No markdown fences, no prose around it."
        system = (system + json_hint) if system else json_hint

    started = time.monotonic()
    resp = client.messages.create(
        model=model,
        system=system or anthropic.NOT_GIVEN,
        messages=user_msgs,
        max_tokens=max_tokens,
        temperature=temperature,
    )
    latency_ms = int((time.monotonic() - started) * 1000)

    # Concatenate all text blocks (Claude can return mixed-content arrays).
    content = "".join(
        getattr(block, "text", "") for block in resp.content if getattr(block, "type", "") == "text"
    )

    return content, {
        "model": resp.model,
        "prompt_tokens": resp.usage.input_tokens if resp.usage else 0,
        "completion_tokens": resp.usage.output_tokens if resp.usage else 0,
        "latency_ms": latency_ms,
        "source": "agency",
    }
