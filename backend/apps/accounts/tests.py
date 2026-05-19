"""Integration smoke tests for the reconciled 3-track build.

Exercises representative endpoints across all three tracks (CASAONE parity,
AI/Phase-F, calm-spark A–D automation) plus migration integrity. These run on
a fresh migrated test DB seeded by the deterministic seed_data command, so a
green run means: migrations apply, seed works, routers mount, auth works, and
the reconciled features respond with sane payloads. No live AI calls (CI has
no provider network) — only deterministic paths are asserted.
"""

from __future__ import annotations

import json
from io import StringIO

from django.core.management import call_command
from django.test import Client, TestCase


class MigrationIntegrityTests(TestCase):
    def test_no_missing_migrations(self):
        """makemigrations --check must report nothing pending (models == graph)."""
        out = StringIO()
        try:
            call_command(
                "makemigrations", "--check", "--dry-run", stdout=out, stderr=out
            )
        except SystemExit as exc:  # --check exits non-zero if changes are pending
            self.fail(f"Pending migrations detected:\n{out.getvalue()}\n{exc}")


class ReconciledApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        # Deterministic seed (Faker.seed(42)) → identical data every run.
        call_command("seed_data", "--reset", stdout=StringIO(), stderr=StringIO())

    def setUp(self):
        self.c = Client()
        r = self.c.post(
            "/api/auth/login",
            data=json.dumps({"email": "agent@casanext.dev", "password": "agent123"}),
            content_type="application/json",
        )
        self.assertEqual(r.status_code, 200, f"login failed: {r.content!r}")

    def _get(self, path):
        r = self.c.get(path)
        self.assertEqual(r.status_code, 200, f"{path} → {r.status_code}: {r.content[:200]!r}")
        return r.json()

    # ---- auth ----
    def test_auth_me(self):
        me = self._get("/api/auth/me")
        self.assertEqual(me["email"], "agent@casanext.dev")
        self.assertIsNotNone(me["agency_id"])

    # ---- CASAONE parity track ----
    def test_parity_track(self):
        for path in (
            "/api/mandates/",
            "/api/projects/",
            "/api/tenancies/",
            "/api/website/config",
            "/api/leadgen/dashboard",
            "/api/developer/keys",
        ):
            self._get(path)

    # ---- AI / Phase-F track ----
    def test_ai_phase_f_track(self):
        self._get("/api/agent/queue")
        summary = self._get("/api/intelligence/outcomes/summary")
        self.assertIn("counts", summary)
        self._get("/api/acquisition/prospects")

    # ---- public (unauthenticated) ----
    def test_public_health(self):
        self.assertEqual(Client().get("/api/public/health").status_code, 200)

    # ---- calm-spark A–D automation ----
    def test_documents_list(self):
        self._get("/api/documents/")

    def test_buyer_profile_endpoint(self):
        contacts = self._get("/api/contacts/?limit=1")
        items = contacts.get("items", contacts) if isinstance(contacts, dict) else contacts
        self.assertTrue(items, "seed produced no contacts")
        cid = items[0]["id"]
        # Honest empty/“connect AI” state is acceptable — must not 500.
        r = self.c.get(f"/api/contacts/{cid}/buyer-profile")
        self.assertEqual(r.status_code, 200, r.content[:200])

    def test_autoresponder_roundtrip(self):
        rules = self._get("/api/communications/autoresponder-rules")
        self.assertIsInstance(rules, list)
        self.assertTrue(rules, "expected seeded/derivable autoresponder intents")
        intent = rules[0]["intent"]
        r = self.c.put(
            "/api/communications/autoresponder-rules",
            data=json.dumps(
                {
                    "intent": intent,
                    "enabled": True,
                    "auto_send": False,
                    "template_id": None,
                    "tone": "warm",
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(r.status_code, 200, r.content[:200])
        self.assertEqual(r.json()["tone"], "warm")
        after = {x["intent"]: x for x in self._get("/api/communications/autoresponder-rules")}
        self.assertTrue(after[intent]["enabled"])
        self.assertEqual(after[intent]["tone"], "warm")

    def test_c1_smart_listing_public(self):
        """C1: public persona Smart-Listing (unauth) — SmartListingCache +
        honest no-AI fallback narrative (tests are hermetic → no provider)."""
        pub = Client()
        props = self._get("/api/properties/?limit=50")
        items = props.get("items", props) if isinstance(props, dict) else props
        active = next((p for p in items if p.get("status") == "active"), items[0])
        r = pub.get(
            f"/api/public/listing/alpine-immobilien/{active['id']}?persona=investor"
        )
        self.assertEqual(r.status_code, 200, r.content[:200])
        d = r.json()
        self.assertEqual(d["persona"], "investor")
        self.assertFalse(d["ai_configured"])  # hermetic test → honest fallback
        self.assertGreaterEqual(d["view_count"], 1)
        self.assertIn("summary", d["narrative"])
        self.assertIn("sections", d["narrative"])

    def test_email_adapter_status_honest(self):
        # No email integration in test → must report not configured, not error.
        st = self._get("/api/communications/email-adapter-status")
        self.assertIn("configured", st)
        self.assertFalse(st["configured"])
