"""Flip Anthropic adapter from stub to ready (real adapter shipped)."""

from django.db import migrations


def forwards(apps, schema_editor):
    P = apps.get_model("integrations", "IntegrationProvider")
    P.objects.filter(slug="anthropic").update(
        adapter_status="ready",
        config_schema=[
            {"key": "api_key", "label": "API key", "type": "password", "required": True},
            {"key": "model", "label": "Model", "type": "text", "required": False, "placeholder": "claude-haiku-4-5-20251001"},
        ],
    )


def backwards(apps, schema_editor):
    P = apps.get_model("integrations", "IntegrationProvider")
    P.objects.filter(slug="anthropic").update(adapter_status="stub")


class Migration(migrations.Migration):
    dependencies = [("integrations", "0002_seed_providers")]
    operations = [migrations.RunPython(forwards, backwards)]
