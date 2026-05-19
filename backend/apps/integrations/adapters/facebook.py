"""Facebook social-publishing adapter — honest stub.

Contract (same shape as the portal adapters):
- `test(config) -> (ok, message)`
- `publish(config, post) -> dict`  — create a Page photo post

Posting to a Facebook Page uses the Graph API with a Page access token
obtained via a Facebook App that has the `pages_manage_posts` permission
(App Review) and the customer granting access to their Page — i.e. an app
review plus the customer connecting their Page. Until that OAuth app is
registered and the Page-token flow is wired, `publish()` returns the honest
"not implemented" message. The caption-drafting pipeline, hero-photo
selection, the credential UI and the IntegrationGate are all real.

`post` is a dict the API layer builds:
  {"caption": str, "image_url": str|None, "property_url": str|None,
   "property_id": int, "channel": "facebook"}

When wired: POST /{page-id}/photos with `url`=image_url + `caption`
(or /{page-id}/feed with `message`+`link` when no photo); return
{"external_id", "external_url"}.
"""

from ._stub import make_stub_test

test = make_stub_test("Facebook")


def publish(config: dict, post: dict) -> dict:
    raise NotImplementedError(
        "Facebook adapter not implemented — connect account (Facebook App "
        "review + Page authorization) required. Caption + hero-photo pipeline "
        "is real; wiring is this one file."
    )
