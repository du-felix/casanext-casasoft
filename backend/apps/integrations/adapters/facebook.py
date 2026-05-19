"""Facebook (Meta Graph API) social publishing adapter — honest stub.

Publishing to a Facebook Page requires:
  1. A Meta Developer App (https://developers.facebook.com)
  2. The agency connected as a Facebook Page admin
  3. OAuth connection with pages_manage_posts + pages_read_engagement scope
  4. App review by Meta for production access beyond the test account

All requirements gate on a real OAuth handshake and Meta app review.
This adapter is an honest stub until that flow is wired.

Status: 🔒  OAuth connection required — Meta app review.
"""


def test(config: dict) -> tuple[bool, str]:
    """Always returns False until OAuth is wired."""
    return (
        False,
        "Facebook adapter not implemented — OAuth connection required. "
        "A Meta Developer App with pages_manage_posts scope must be connected via OAuth. "
        "Credentials saved; live publishing lights up once the OAuth flow is wired.",
    )


def publish(config: dict, post: dict) -> dict:
    """Honest stub — raises until OAuth is implemented."""
    raise NotImplementedError(
        "Facebook publishing requires Meta OAuth — not yet wired. "
        "Connect a Facebook Page in Settings → Integrations once the OAuth flow is available."
    )
