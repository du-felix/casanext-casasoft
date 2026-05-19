"""LinkedIn social publishing adapter — honest stub.

Publishing to LinkedIn requires:
  1. A LinkedIn Developer App (https://developer.linkedin.com)
  2. App review by LinkedIn (their Marketing Developer Platform gating)
  3. The agency's OAuth connection (member token with w_member_social or
     w_organization_social scope)

None of these can be bypassed without a real OAuth handshake, so this
adapter is intentionally a stub until the OAuth flow is wired.  The
adapter_status in the provider seed is "stub"; the UI gate
(<IntegrationGate provider="linkedin">) will show the honest "OAuth
connection required" state — never a fake success.

Status: 🔒  OAuth connection required — partner app review by LinkedIn.
"""


def test(config: dict) -> tuple[bool, str]:
    """Always returns False until OAuth is wired."""
    return (
        False,
        "LinkedIn adapter not implemented — OAuth connection required. "
        "A LinkedIn Developer App with w_organization_social scope must be "
        "approved by LinkedIn before any publish calls can succeed. "
        "Credentials saved; live publishing lights up once the OAuth flow is wired.",
    )


def publish(config: dict, post: dict) -> dict:
    """Honest stub — raises until OAuth is implemented."""
    raise NotImplementedError(
        "LinkedIn publishing requires OAuth — not yet wired. "
        "Connect a LinkedIn account in Settings → Integrations once the OAuth flow is available."
    )
