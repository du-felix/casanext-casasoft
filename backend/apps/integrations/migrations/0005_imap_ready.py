"""Flip the IMAP adapter from stub to ready (B4 — real adapter shipped).

IMAP is an open protocol — no partner contract needed — so once the adapter
file exists the provider is genuinely ready. Credentials saved against the
`imap` provider now drive a real fetch + archive scan.
"""

from django.db import migrations


def forwards(apps, schema_editor):
    P = apps.get_model("integrations", "IntegrationProvider")
    P.objects.filter(slug="imap").update(adapter_status="ready")


def backwards(apps, schema_editor):
    P = apps.get_model("integrations", "IntegrationProvider")
    P.objects.filter(slug="imap").update(adapter_status="stub")


class Migration(migrations.Migration):
    dependencies = [
        ("integrations", "0004_whisper_provider"),
    ]
    operations = [migrations.RunPython(forwards, backwards)]
