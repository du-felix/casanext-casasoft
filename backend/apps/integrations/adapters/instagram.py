"""Instagram social-publishing adapter — honest stub.

Contract (same shape as the portal adapters):
- `test(config) -> (ok, message)`
- `publish(config, post) -> dict`  — create an image post

Instagram publishing goes through the Instagram Graph API, which requires a
Facebook App with the `instagram_content_publish` permission (App Review), a
connected Instagram **Business/Creator** account, and a Page access token —
i.e. an app review plus the customer connecting their account. Until that
OAuth app is registered and the token flow is wired, `publish()` returns the
honest "not implemented" message. The caption-drafting pipeline, hero-photo
selection, the credential UI and the IntegrationGate are all real.

`post` is a dict the API layer builds:
  {"caption": str, "image_url": str|None, "property_url": str|None,
   "property_id": int, "channel": "instagram"}

When wired: POST /{ig-user-id}/media with `image_url` + `caption`, then
POST /{ig-user-id}/media_publish with the returned creation id; return
{"external_id", "external_url"}. Note: Instagram requires a public image URL
(no upload) and a non-empty image — gate on the hero photo accordingly.
"""

from ._stub import make_stub_test

test = make_stub_test("Instagram")


def publish(config: dict, post: dict) -> dict:
    raise NotImplementedError(
        "Instagram adapter not implemented — connect account (Facebook App "
        "review + Business account link) required. Caption + hero-photo "
        "pipeline is real; wiring is this one file."
    )
