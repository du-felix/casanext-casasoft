"""Infomaniak AI Tools adapter — the only AI provider with a real test().

We use the OpenAI-compatible API hosted by Infomaniak in Switzerland.
Config schema: {api_key: str, product_id: str, model: str}.
"""

from openai import OpenAI


def _client(config: dict) -> OpenAI:
    api_key = config.get("api_key")
    product_id = config.get("product_id")
    if not api_key or not product_id:
        raise ValueError("api_key and product_id are required")
    return OpenAI(
        api_key=api_key,
        base_url=f"https://api.infomaniak.com/2/ai/{product_id}/openai/v1",
    )


def test(config: dict) -> tuple[bool, str]:
    """Issue a 1-token completion to confirm the key works."""
    try:
        client = _client(config)
        model = config.get("model") or "mixtral"
        resp = client.chat.completions.create(
            model=model,
            messages=[{"role": "user", "content": "ping"}],
            max_tokens=1,
        )
        if resp.choices:
            return True, f"OK — responded with model {resp.model}"
        return False, "No response choices returned"
    except Exception as e:  # noqa: BLE001
        return False, f"{type(e).__name__}: {e}"


def get_client(config: dict) -> OpenAI:
    return _client(config)


def _normalize(messages: list[dict]) -> list[dict]:
    """Collapse all `system` turns into one leading system message.

    Infomaniak's vLLM backend (e.g. Apertus) rejects more than one `system`
    message with "Invalid message role". The Anthropic adapter already folds
    system turns; we do the same here so any caller (the buyer concierge sends
    rules + RAG context as two system turns) works unchanged across providers.
    """
    msgs = list(messages)
    system_parts = [m["content"] for m in msgs if m.get("role") == "system"]
    rest = [m for m in msgs if m.get("role") != "system"]
    out: list[dict] = []
    if system_parts:
        out.append({"role": "system", "content": "\n\n".join(system_parts)})
    out.extend(rest)
    return out


def chat(
    config: dict,
    messages: list[dict],
    *,
    max_tokens: int = 512,
    temperature: float = 0.4,
    response_format: dict | None = None,
) -> tuple[str, dict]:
    """OpenAI-compat chat completion. Same return shape as the Anthropic adapter."""
    import time

    client = _client(config)
    model = config.get("model") or "mixtral"
    kwargs: dict = {
        "model": model,
        "messages": _normalize(messages),
        "max_tokens": max_tokens,
        "temperature": temperature,
    }
    if response_format:
        # Infomaniak's /2 endpoint no longer accepts response_format
        # {"type": "json_object"} (returns 400 validation_failed) — it now
        # requires the OpenAI "json_schema" form. Callers across the codebase
        # ask for plain JSON via {"type": "json_object"}; translate it to a
        # permissive json_schema so every JSON-mode AI feature keeps working.
        rf = response_format
        if isinstance(rf, dict) and rf.get("type") == "json_object":
            rf = {
                "type": "json_schema",
                "json_schema": {"name": "response", "schema": {"type": "object"}},
            }
        kwargs["response_format"] = rf

    started = time.monotonic()
    resp = client.chat.completions.create(**kwargs)
    latency_ms = int((time.monotonic() - started) * 1000)
    content = resp.choices[0].message.content or "" if resp.choices else ""
    usage = getattr(resp, "usage", None)
    return content, {
        "model": resp.model,
        "prompt_tokens": getattr(usage, "prompt_tokens", 0) if usage else 0,
        "completion_tokens": getattr(usage, "completion_tokens", 0) if usage else 0,
        "latency_ms": latency_ms,
        "source": "agency",
    }
