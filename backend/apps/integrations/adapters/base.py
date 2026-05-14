"""Shared helpers for partner adapters.

Partner adapters are intentionally small: they're the *one place* an
implementer needs to touch when a partner contract is signed. Keep the
surface narrow.
"""


class AdapterNotImplemented(Exception):
    """Raised by stub adapters. Surfaced honestly by the API layer."""


def not_implemented(provider_name: str):
    raise AdapterNotImplemented(
        f"{provider_name} adapter not implemented — partner contract required."
    )
