"""A3 + A5 — auto-responder, generative campaigns & open/click tracking.

One migration covering every communications model change:
- Message.campaign FK, Message.clicked_at, Message.tracking_id (unique)
- Campaign content/targeting/metrics fields (subject/body/audience/goal/
  language/related_property/recipient_filter/sent_at/clicked_count)
- EmailMessage.auto_drafted
- new AutoResponderRule model

`tracking_id` is a unique field with a callable default, so it's added in
three steps (nullable → backfill unique tokens for existing rows → unique
+ default) to stay non-interactive and not collide on existing data.
"""

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models

import apps.communications.models


def backfill_tracking_ids(apps_registry, schema_editor):
    Message = apps_registry.get_model("communications", "Message")
    import secrets

    for pk in Message.objects.filter(tracking_id__isnull=True).values_list(
        "id", flat=True
    ):
        Message.objects.filter(id=pk).update(tracking_id=secrets.token_urlsafe(18))


def noop(apps_registry, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("communications", "0003_emailmessage"),
        ("properties", "0001_initial"),
        ("agencies", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        # ----- Message: campaign / clicked_at / tracking_id ------------------
        migrations.AddField(
            model_name="message",
            name="clicked_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="message",
            name="campaign",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="messages",
                to="communications.campaign",
            ),
        ),
        # tracking_id: 3-step add to satisfy uniqueness on existing rows.
        migrations.AddField(
            model_name="message",
            name="tracking_id",
            field=models.CharField(db_index=True, max_length=48, null=True),
        ),
        migrations.RunPython(backfill_tracking_ids, noop),
        migrations.AlterField(
            model_name="message",
            name="tracking_id",
            field=models.CharField(
                db_index=True,
                default=apps.communications.models._gen_tracking_id,
                max_length=48,
                unique=True,
            ),
        ),
        migrations.AddIndex(
            model_name="message",
            index=models.Index(
                fields=["campaign"], name="communicati_campaig_798e57_idx"
            ),
        ),
        # ----- Campaign: content + targeting + metrics -----------------------
        migrations.AddField(
            model_name="campaign",
            name="subject",
            field=models.CharField(blank=True, max_length=200),
        ),
        migrations.AddField(
            model_name="campaign",
            name="body",
            field=models.TextField(blank=True),
        ),
        migrations.AddField(
            model_name="campaign",
            name="audience",
            field=models.CharField(blank=True, max_length=300),
        ),
        migrations.AddField(
            model_name="campaign",
            name="goal",
            field=models.CharField(blank=True, max_length=300),
        ),
        migrations.AddField(
            model_name="campaign",
            name="language",
            field=models.CharField(default="de", max_length=8),
        ),
        migrations.AddField(
            model_name="campaign",
            name="related_property",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                to="properties.property",
            ),
        ),
        migrations.AddField(
            model_name="campaign",
            name="recipient_filter",
            field=models.JSONField(blank=True, default=dict),
        ),
        migrations.AddField(
            model_name="campaign",
            name="sent_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="campaign",
            name="clicked_count",
            field=models.PositiveIntegerField(default=0),
        ),
        migrations.AlterField(
            model_name="campaign",
            name="template",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                to="communications.messagetemplate",
            ),
        ),
        # ----- EmailMessage: auto_drafted ------------------------------------
        migrations.AddField(
            model_name="emailmessage",
            name="auto_drafted",
            field=models.BooleanField(default=False),
        ),
        # ----- AutoResponderRule ---------------------------------------------
        migrations.CreateModel(
            name="AutoResponderRule",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "intent",
                    models.CharField(
                        choices=[
                            ("viewing", "Viewing request"),
                            ("price", "Price question"),
                            ("general", "General"),
                            ("urgent", "Urgent"),
                            ("spam", "Spam"),
                        ],
                        max_length=15,
                    ),
                ),
                ("enabled", models.BooleanField(default=False)),
                ("auto_send", models.BooleanField(default=False)),
                ("tone", models.CharField(default="professional", max_length=40)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "agency",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="autoresponder_rules",
                        to="agencies.agency",
                    ),
                ),
                (
                    "template",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        to="communications.messagetemplate",
                    ),
                ),
            ],
            options={"ordering": ["intent"]},
        ),
        migrations.AddConstraint(
            model_name="autoresponderrule",
            constraint=models.UniqueConstraint(
                fields=["agency", "intent"],
                name="uniq_autoresponder_agency_intent",
            ),
        ),
    ]
