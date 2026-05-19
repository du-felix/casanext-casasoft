"""Zapier connector adapter stub.

Zapier integration for Casanext works via the Open Integration API (v1):
the agency creates API keys + webhooks in Settings → Developer, then uses
those in a Zapier "Webhooks by Zapier" zap (POST trigger) or the Casanext
v1 REST API as the action source.

A native Zapier App (with trigger/action steps in the Zapier UI) requires
a Zapier developer account + app review:
  https://platform.zapier.com/build/getting-started

Until a native app is reviewed, agencies can connect via:
  - Trigger: Casanext webhook → "Webhooks by Zapier" (catch hook)
  - Action: Zapier → Casanext v1 API (POST/PATCH contacts/leads/properties)

This stub is for a future native Zapier app that would auto-configure the
webhook and expose steps directly in the Zapier UI.
"""


def test(config: dict) -> tuple[bool, str]:
    """Native Zapier app requires developer account + app review."""
    return (
        False,
        "Native Zapier app not implemented — Zapier developer account and app "
        "review required. In the meantime, use 'Webhooks by Zapier' with the "
        "Casanext webhook URL from Settings → Developer. Credentials saved; "
        "native app wiring is one adapter file away.",
    )


def sync(config: dict, since=None) -> tuple[bool, str]:
    """Native Zapier sync not implemented — use webhooks + v1 API directly."""
    return False, (
        "Zapier native sync not implemented. Use the Open Integration API "
        "(Settings → Developer) with 'Webhooks by Zapier' for trigger-based "
        "automation."
    )
