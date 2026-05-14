"""Shared stub for adapters that need a partner contract.

Each partner adapter (immoscout24, homegate, iazi, etc.) imports
`stub_test` so a Test button returns an honest message without raising.
"""


def make_stub_test(provider_name: str):
    def test(config: dict) -> tuple[bool, str]:
        return (
            False,
            f"{provider_name} adapter not implemented — partner contract required. "
            "Credentials saved; wiring is one adapter file away.",
        )

    return test
