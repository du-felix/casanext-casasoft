"""LinkedIn social-publishing adapter — honest stub.

Contract (same shape as the portal adapters):
- `test(config) -> (ok, message)`
- `publish(config, post) -> dict`  — create an organization share

LinkedIn has a real Marketing/Share API, but publishing on behalf of a
Company Page needs an approved LinkedIn app with the `w_organization_social`
product and a per-page OAuth grant (3-legged) — i.e. an app review plus the
customer authorizing their Page. Until that OAuth app is registered and the
member/organization token flow is wired, `publish()` returns the honest "not
implemented" message. The caption-drafting pipeline, hero-photo selection,
the credential UI and the IntegrationGate are all real.

`post` is a dict the API layer builds:
  {"caption": str, "image_url": str|None, "property_url": str|None,
   "property_id": int, "channel": "linkedin"}

When wired: POST /v2/posts (or /ugcPosts) with an
urn:li:organization:<id> author from `config`, upload the hero image via the
Assets API, attach it, and return {"external_id", "external_url"}.
"""

from ._stub import make_stub_test

test = make_stub_test("LinkedIn")


def publish(config: dict, post: dict) -> dict:
    raise NotImplementedError(
        "LinkedIn adapter not implemented — connect account (OAuth app review + "
        "Page authorization) required. Caption + hero-photo pipeline is real; "
        "wiring is this one file."
    )
