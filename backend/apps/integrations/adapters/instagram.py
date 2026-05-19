"""Instagram (Meta Graph API) social publishing adapter — honest stub.

Publishing to Instagram requires:
  1. A Meta Developer App (https://developers.facebook.com)
  2. The agency connected as an Instagram Business/Creator account linked to
     a Facebook Page
  3. OAuth connection with instagram_content_publish scope via Meta's Graph API
  4. App review by Meta for production access (or use in Development mode for
     test accounts only)

All four requirements gate on a real OAuth handshake and Meta app review.
This adapter is an honest stub until that flow is wired.

Status: 🔒  OAuth connection required — Meta app review.
"""


def test(config: dict) -> tuple[bool, str]:
    """Always returns False until OAuth is wired."""
    return (
        False,
        "Instagram adapter not implemented — OAuth connection required. "
        "A Meta Developer App with instagram_content_publish scope must be "
        "connected via OAuth. "
        "Credentials saved; live publishing lights up once the OAuth flow is wired.",
    )


def publish(config: dict, post: dict) -> dict:
    """Honest stub — raises until OAuth is implemented."""
    raise NotImplementedError(
        "Instagram publishing requires Meta OAuth — not yet wired. "
        "Connect an Instagram Business account in Settings → Integrations once the OAuth flow is available."
    )
