"""Smoke tests for the parity push.

The project shipped with no tests (a long-open Quality gap). This is a small
end-to-end smoke covering the C0 public surface + the A1/A4 PDF pipeline so CI
catches integration regressions. Runs under Django's own test runner
(`manage.py test apps.public`) — no extra dependency required. Django adds
'testserver' to ALLOWED_HOSTS automatically during tests.
"""

from django.test import Client, TestCase

from apps.agencies.models import Agency
from apps.mandates.models import Mandate
from apps.properties.models import Property
from apps.public.tokens import mint, resolve


class PublicSurfaceTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.agency = Agency.objects.create(name="Smoke AG", slug="smoke-ag", accent_color="#7c3aed")
        cls.prop = Property.objects.create(
            agency=cls.agency,
            reference="AI-SMOKE-1",
            title="Lakeview Loft",
            city="Zurich",
            zip_code="8001",
            property_type="loft",
            status="active",
            is_published=True,
            price=1_250_000,
        )

    def setUp(self):
        self.c = Client()

    def test_health_ok(self):
        r = self.c.get("/api/public/health")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.json()["ok"])

    def test_public_agency_scoped(self):
        r = self.c.get(f"/api/public/agency/{self.agency.slug}")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["name"], "Smoke AG")
        self.assertEqual(r.json()["active_listings"], 1)

    def test_public_listing(self):
        r = self.c.get(f"/api/public/listing/{self.agency.slug}/{self.prop.id}")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["title"], "Lakeview Loft")

    def test_unknown_agency_404(self):
        self.assertEqual(self.c.get("/api/public/agency/nope").status_code, 404)

    def test_token_round_trip(self):
        tok = mint("owner-report", {"t": 1, "m": 2})
        self.assertEqual(resolve("owner-report", tok), {"t": 1, "m": 2})
        self.assertIsNone(resolve("owner-report", "garbage"))

    def test_owner_report_bad_token_404(self):
        bad = mint("owner-report", {"t": 0, "m": 0})
        self.assertEqual(self.c.get(f"/api/public/owner-report/{bad}").status_code, 404)


class PdfPipelineTests(TestCase):
    def test_expose_and_owner_report_render_pdf(self):
        agency = Agency.objects.create(name="PDF AG", slug="pdf-ag")
        prop = Property.objects.create(
            agency=agency,
            reference="AI-SMOKE-2",
            title="Garden House",
            city="Bern",
            zip_code="3000",
            property_type="house",
            status="active",
            is_published=True,
            price=900_000,
        )
        from apps.documents.expose import render_expose_pdf

        pdf, used_ai = render_expose_pdf(prop)
        self.assertTrue(pdf[:4] == b"%PDF")
        self.assertFalse(used_ai)  # no AI provider configured in tests → honest fallback

        from apps.mandates.report import render_owner_report_pdf

        mandate = Mandate.objects.create(agency=agency, property=prop)
        self.assertTrue(render_owner_report_pdf(mandate)[:4] == b"%PDF")
