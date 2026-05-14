"""Per-provider adapter modules.

Each module exposes:
- `def test(config: dict) -> tuple[bool, str]` — returns (ok, message)
- (later) `def publish(...)`, `def fetch(...)`, etc. — provider-specific.

The default behavior for un-implemented partners is `NotImplementedError`,
which `api.test_provider` surfaces honestly as
"Adapter not implemented — partner contract required".
"""

from importlib import import_module


def get_adapter(slug: str):
    try:
        return import_module(f"apps.integrations.adapters.{slug.replace('-', '_')}")
    except ModuleNotFoundError:
        return None
