"""Seed the Whisper (speech-to-text) provider for F6 voice / video listing.

Honest by default: no real adapter call until an agency stores a key. The F6
endpoints fall back to the existing OpenAI credential if this isn't configured.
"""

from django.db import migrations


def forwards(apps, schema_editor):
    P = apps.get_model("integrations", "IntegrationProvider")
    P.objects.update_or_create(
        slug="whisper",
        defaults={
            "name": "Whisper (speech-to-text)",
            "kind": "ai",
            "description": "Audio transcription for voice notes and walk-through video listings.",
            "requires_api_key": True,
            "config_schema": [
                {"key": "api_key", "label": "API key", "type": "password", "required": True},
                {"key": "model", "label": "Model", "type": "text", "required": False,
                 "placeholder": "whisper-1"},
            ],
            "adapter_status": "ready",
        },
    )


def backwards(apps, schema_editor):
    P = apps.get_model("integrations", "IntegrationProvider")
    P.objects.filter(slug="whisper").delete()


class Migration(migrations.Migration):
    dependencies = [("integrations", "0003_anthropic_ready")]
    operations = [migrations.RunPython(forwards, backwards)]
