# Generated for G1 — Data Gateway: external_id field for REM/ERP deduplication.

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("properties", "0002_property_matterport_url_property_poi_json_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="property",
            name="external_id",
            field=models.CharField(
                blank=True,
                db_index=True,
                default="",
                help_text="Identifier from an external REM/ERP system; used for deduplication on import.",
                max_length=120,
            ),
            preserve_default=False,
        ),
    ]
