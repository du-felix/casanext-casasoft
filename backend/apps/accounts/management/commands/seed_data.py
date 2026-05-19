"""Seed the database with realistic mock data for the Casanext CRM."""

import random
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone
from faker import Faker

from apps.agencies.models import Agency, Branch
from apps.communications.models import Campaign, EmailMessage, Message, MessageTemplate
from apps.contacts.models import Contact, ContactActivity, SearchProfile
from apps.documents.models import Document
from apps.leads.models import Lead
from apps.projects.models import Project
from apps.properties.models import PortalPublication, Property, PropertyMedia
from apps.tasks.models import Task
from apps.viewings.models import Viewing

User = get_user_model()

SWISS_CITIES = [
    ("Zürich", "8001", "Zürich"),
    ("Genève", "1201", "Genève"),
    ("Basel", "4001", "Basel-Stadt"),
    ("Bern", "3001", "Bern"),
    ("Lausanne", "1003", "Vaud"),
    ("Luzern", "6003", "Luzern"),
    ("Winterthur", "8400", "Zürich"),
    ("St. Gallen", "9000", "St. Gallen"),
    ("Lugano", "6900", "Ticino"),
    ("Biel/Bienne", "2502", "Bern"),
    ("Thun", "3600", "Bern"),
    ("Köniz", "3098", "Bern"),
    ("La Chaux-de-Fonds", "2300", "Neuchâtel"),
    ("Fribourg", "1700", "Fribourg"),
    ("Schaffhausen", "8200", "Schaffhausen"),
    ("Chur", "7000", "Graubünden"),
    ("Sion", "1950", "Valais"),
    ("Vevey", "1800", "Vaud"),
    ("Zug", "6300", "Zug"),
    ("Uster", "8610", "Zürich"),
]

UNSPLASH_PROPERTY_IMAGES = [
    "https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=1200",
    "https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=1200",
    "https://images.unsplash.com/photo-1572120360610-d971b9d7767c?w=1200",
    "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=1200",
    "https://images.unsplash.com/photo-1605114713644-c14a8be459be?w=1200",
    "https://images.unsplash.com/photo-1518780664697-55e3ad937233?w=1200",
    "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1200",
    "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200",
    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200",
    "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1200",
    "https://images.unsplash.com/photo-1600573472556-e636c2acda88?w=1200",
    "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=1200",
    "https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=1200",
    "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1200",
    "https://images.unsplash.com/photo-1613977257363-707ba9348227?w=1200",
    "https://images.unsplash.com/photo-1554995207-c18c203602cb?w=1200",
    "https://images.unsplash.com/photo-1583608205776-bfd35f0d9f83?w=1200",
    "https://images.unsplash.com/photo-1622015663084-307d19eabbbf?w=1200",
    "https://images.unsplash.com/photo-1582268611958-ebfd161ef9cf?w=1200",
    "https://images.unsplash.com/photo-1502005229762-cf1b2da7c5d6?w=1200",
]

UNSPLASH_AVATAR_IMAGES = [
    "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200",
    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200",
    "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=200",
    "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200",
    "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200",
    "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=200",
    "https://images.unsplash.com/photo-1564564321837-a57b7070ac4f?w=200",
    "https://images.unsplash.com/photo-1599566150163-29194dcaad36?w=200",
]

PROPERTY_FEATURES = [
    "balcony",
    "terrace",
    "garden",
    "garage",
    "elevator",
    "basement",
    "furnished",
    "pets_allowed",
    "wheelchair_accessible",
]

STREET_NAMES = [
    "Bahnhofstrasse",
    "Seestrasse",
    "Hauptstrasse",
    "Rue du Rhône",
    "Avenue de la Gare",
    "Limmatquai",
    "Marktgasse",
    "Rue de Lausanne",
    "Storchengasse",
    "Niederdorfstrasse",
    "Untere Bahnhofstrasse",
    "Via Nassa",
    "Spitalgasse",
    "Freie Strasse",
]


class Command(BaseCommand):
    help = "Populate the database with realistic mock data."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Wipe existing data first")
        parser.add_argument("--properties", type=int, default=60)
        parser.add_argument("--contacts", type=int, default=120)

    def handle(self, *args, **opts):
        fake = Faker(["de_CH", "fr_CH", "en_US"])
        Faker.seed(42)
        random.seed(42)

        if opts["reset"]:
            self.stdout.write("Wiping existing data…")
            Property.objects.all().delete()
            Project.objects.all().delete()
            Contact.objects.all().delete()
            Lead.objects.all().delete()
            Viewing.objects.all().delete()
            Task.objects.all().delete()
            Document.objects.all().delete()
            Message.objects.all().delete()
            EmailMessage.objects.all().delete()
            Campaign.objects.all().delete()
            MessageTemplate.objects.all().delete()
            Agency.objects.all().delete()
            User.objects.exclude(is_superuser=True).delete()

        # ----- Agency -----
        agency, _ = Agency.objects.get_or_create(
            slug="alpine-immobilien",
            defaults={
                "name": "Alpine Immobilien AG",
                "legal_name": "Alpine Immobilien AG",
                "email": "info@alpine-immo.ch",
                "phone": "+41 44 200 30 40",
                "website": "https://alpine-immo.ch",
                "street": "Bahnhofstrasse 21",
                "city": "Zürich",
                "zip_code": "8001",
                "country": "CH",
                "logo_url": "https://api.dicebear.com/9.x/initials/svg?seed=Alpine&backgroundColor=0F172A",
                "brand_color": "#0F172A",
                "accent_color": "#3B82F6",
                "vat_number": "CHE-101.234.567 MWST",
                "sia_number": "SVIT-44892",
                "default_currency": "CHF",
                "default_locale": "de-CH",
                "languages": ["de", "fr", "it", "en"],
            },
        )

        Branch.objects.get_or_create(
            agency=agency,
            name="Zürich Headquarters",
            defaults={
                "street": "Bahnhofstrasse 21",
                "city": "Zürich",
                "zip_code": "8001",
                "country": "CH",
                "phone": "+41 44 200 30 40",
                "email": "zurich@alpine-immo.ch",
                "is_headquarters": True,
            },
        )
        Branch.objects.get_or_create(
            agency=agency,
            name="Geneva Office",
            defaults={
                "street": "Rue du Rhône 65",
                "city": "Genève",
                "zip_code": "1204",
                "country": "CH",
                "phone": "+41 22 311 12 13",
                "email": "geneva@alpine-immo.ch",
            },
        )
        Branch.objects.get_or_create(
            agency=agency,
            name="Lugano Office",
            defaults={
                "street": "Via Nassa 5",
                "city": "Lugano",
                "zip_code": "6900",
                "country": "CH",
                "phone": "+41 91 921 22 33",
                "email": "lugano@alpine-immo.ch",
            },
        )

        # ----- Users -----
        admin = User.objects.filter(email="admin@casanext.dev").first()
        if not admin:
            admin = User.objects.create_superuser(
                username="admin",
                email="admin@casanext.dev",
                password="admin123",
                first_name="Admin",
                last_name="Casanext",
            )
        admin.agency = agency
        admin.role = User.Role.ADMIN
        admin.save()

        agent_users: list[User] = []
        agent_profiles = [
            ("agent", "Sophie", "Müller", "Senior Broker", User.Role.BROKER),
            ("liam", "Liam", "Bernasconi", "Real Estate Agent", User.Role.AGENT),
            ("noemi", "Noémi", "Schmid", "Real Estate Agent", User.Role.AGENT),
            ("luca", "Luca", "Rossi", "Real Estate Agent", User.Role.AGENT),
            ("anna", "Anna", "Weber", "Marketing Assistant", User.Role.ASSISTANT),
        ]
        for username, first, last, title, role in agent_profiles:
            email = f"{username}@casanext.dev"
            user, created = User.objects.get_or_create(
                email=email,
                defaults={
                    "username": username,
                    "first_name": first,
                    "last_name": last,
                    "job_title": title,
                    "role": role,
                    "agency": agency,
                    "phone": fake.phone_number(),
                    "avatar_url": random.choice(UNSPLASH_AVATAR_IMAGES),
                    "locale": "de",
                    "timezone": "Europe/Zurich",
                },
            )
            if created:
                user.set_password(f"{username}123")
                user.save()
            agent_users.append(user)

        self.stdout.write(self.style.SUCCESS(f"✓ Agency + {len(agent_users) + 1} users ready"))

        # ----- Contacts -----
        contacts: list[Contact] = []
        kinds_weights = [
            (Contact.Kind.BUYER, 0.35),
            (Contact.Kind.SELLER, 0.18),
            (Contact.Kind.TENANT, 0.20),
            (Contact.Kind.LANDLORD, 0.08),
            (Contact.Kind.PROSPECT, 0.15),
            (Contact.Kind.SUPPLIER, 0.04),
        ]
        for _ in range(opts["contacts"]):
            kind = random.choices([k for k, _ in kinds_weights], [w for _, w in kinds_weights])[0]
            city, zip_code, _region = random.choice(SWISS_CITIES)
            is_company = kind == Contact.Kind.SUPPLIER or random.random() < 0.06
            contact = Contact.objects.create(
                agency=agency,
                kind=kind,
                status=Contact.Status.ACTIVE,
                salutation=random.choice(["mr", "mrs", "ms", "company" if is_company else "mr"]),
                first_name="" if is_company else fake.first_name(),
                last_name="" if is_company else fake.last_name(),
                company_name=fake.company() if is_company else "",
                email=fake.email(),
                phone=f"+41 {random.randint(20, 90)} {random.randint(100, 999)} {random.randint(10, 99)} {random.randint(10, 99)}",
                mobile=f"+41 7{random.randint(6, 9)} {random.randint(100, 999)} {random.randint(10, 99)} {random.randint(10, 99)}",
                street=f"{random.choice(STREET_NAMES)} {random.randint(1, 200)}",
                city=city,
                zip_code=zip_code,
                country="CH",
                language=random.choice(["de", "fr", "it", "en"]),
                source=random.choice(
                    ["website", "homegate", "immoscout24", "referral", "walk_in", "event", "social"]
                ),
                tags=random.sample(["vip", "long-term", "investor", "expat", "family", "first-time"], k=random.randint(0, 2)),
                notes=fake.paragraph(nb_sentences=2),
                owner=random.choice(agent_users),
                gdpr_consent=True,
                gdpr_consent_at=timezone.now() - timedelta(days=random.randint(1, 365)),
                newsletter_opt_in=random.random() < 0.6,
            )
            contacts.append(contact)

        self.stdout.write(self.style.SUCCESS(f"✓ {len(contacts)} contacts"))

        # ----- Search Profiles (for buyer/tenant contacts) -----
        for contact in contacts:
            if contact.kind in (Contact.Kind.BUYER, Contact.Kind.TENANT, Contact.Kind.PROSPECT):
                offer = "sale" if contact.kind == Contact.Kind.BUYER else "rent"
                SearchProfile.objects.create(
                    contact=contact,
                    title=f"{offer.title()} in {random.choice([c[0] for c in SWISS_CITIES[:5]])}",
                    is_active=random.random() < 0.85,
                    property_types=random.sample(
                        ["apartment", "house", "villa", "loft", "studio"], k=random.randint(1, 3)
                    ),
                    offer_type=offer,
                    cities=random.sample([c[0] for c in SWISS_CITIES], k=random.randint(1, 4)),
                    min_price=Decimal(random.choice([0, 300_000, 500_000, 800_000])),
                    max_price=Decimal(
                        random.choice([700_000, 1_200_000, 1_800_000, 2_500_000, 4_000_000])
                    ),
                    min_rooms=Decimal(random.choice([2, 2.5, 3, 3.5, 4])),
                    min_living_surface=random.choice([0, 60, 80, 100, 120]),
                    required_features=random.sample(PROPERTY_FEATURES, k=random.randint(0, 3)),
                    notify_email=True,
                    notify_in_app=random.random() < 0.7,
                )

        # ----- Properties -----
        properties: list[Property] = []
        type_weights = [
            ("apartment", 0.40),
            ("house", 0.20),
            ("villa", 0.06),
            ("loft", 0.04),
            ("studio", 0.06),
            ("office", 0.08),
            ("retail", 0.04),
            ("land", 0.05),
            ("parking", 0.04),
            ("commercial", 0.03),
        ]
        for i in range(opts["properties"]):
            ptype = random.choices([k for k, _ in type_weights], [w for _, w in type_weights])[0]
            offer = "rent" if random.random() < 0.55 else "sale"
            city, zip_code, region = random.choice(SWISS_CITIES)

            # Base prices
            if offer == "sale":
                base = {
                    "apartment": (700_000, 2_500_000),
                    "house": (1_200_000, 4_500_000),
                    "villa": (2_500_000, 12_000_000),
                    "loft": (900_000, 3_000_000),
                    "studio": (350_000, 800_000),
                    "office": (500_000, 3_000_000),
                    "retail": (800_000, 4_000_000),
                    "land": (300_000, 2_000_000),
                    "parking": (45_000, 95_000),
                    "commercial": (700_000, 4_000_000),
                }
            else:
                base = {
                    "apartment": (1_400, 5_500),
                    "house": (2_500, 9_500),
                    "villa": (4_500, 18_000),
                    "loft": (2_200, 8_000),
                    "studio": (900, 1_800),
                    "office": (1_500, 12_000),
                    "retail": (2_500, 14_000),
                    "land": (500, 4_000),
                    "parking": (120, 350),
                    "commercial": (2_000, 12_000),
                }
            lo, hi = base[ptype]
            price = Decimal(random.randint(int(lo), int(hi)))

            rooms = (
                None
                if ptype in ("land", "parking", "office", "retail", "commercial")
                else Decimal(random.choice(["1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5.5", "6.5"]))
            )
            surface = (
                random.randint(20, 350)
                if ptype not in ("land", "parking")
                else random.randint(10, 25) if ptype == "parking"
                else random.randint(200, 2500)
            )

            status_choices = [
                ("draft", 0.10),
                ("active", 0.55),
                ("reserved", 0.10),
                ("sold", 0.08),
                ("rented", 0.10),
                ("withdrawn", 0.05),
                ("archived", 0.02),
            ]
            status = random.choices(
                [s for s, _ in status_choices], [w for _, w in status_choices]
            )[0]

            owner = (
                random.choice([c for c in contacts if c.kind in (Contact.Kind.SELLER, Contact.Kind.LANDLORD)])
                if [c for c in contacts if c.kind in (Contact.Kind.SELLER, Contact.Kind.LANDLORD)]
                else None
            )

            titles_de = {
                "apartment": ["Moderne Wohnung", "Helle Stadtwohnung", "Stilvolle Eigentumswohnung", "Charmante Altbauwohnung"],
                "house": ["Familienfreundliches Einfamilienhaus", "Geräumiges EFH mit Garten", "Renoviertes Doppelhaus"],
                "villa": ["Exklusive Villa mit Seesicht", "Repräsentative Villa", "Luxuriöse Villa mit Pool"],
                "loft": ["Industrial Loft", "Stylisher Loft mit Galerie", "Geräumiges Loft"],
                "studio": ["Gemütliches Studio", "Modernes Studio im Zentrum"],
                "office": ["Repräsentative Bürofläche", "Moderne Büroräumlichkeiten"],
                "retail": ["Ladenfläche an Toplage", "Verkaufsfläche im Stadtzentrum"],
                "land": ["Baugrundstück", "Bauland mit Aussicht"],
                "parking": ["Tiefgaragenplatz", "Aussen-Parkplatz"],
                "commercial": ["Gewerbefläche", "Multifunktionale Gewerbeliegenschaft"],
            }
            title = f"{random.choice(titles_de[ptype])} in {city}"

            p = Property.objects.create(
                agency=agency,
                reference=f"AI-{2026000 + i + 1}",
                title=title,
                title_translations={
                    "de": title,
                    "en": title.replace("in", "in"),
                    "fr": f"{ptype.title()} à {city}",
                    "it": f"{ptype.title()} a {city}",
                },
                description=fake.paragraph(nb_sentences=6),
                description_translations={
                    "de": fake.paragraph(nb_sentences=5),
                    "fr": fake.paragraph(nb_sentences=5),
                    "it": fake.paragraph(nb_sentences=4),
                    "en": fake.paragraph(nb_sentences=5),
                },
                property_type=ptype,
                offer_type=offer,
                status=status,
                street=f"{random.choice(STREET_NAMES)} {random.randint(1, 200)}",
                city=city,
                zip_code=zip_code,
                region=region,
                country="CH",
                latitude=Decimal(str(round(random.uniform(46.0, 47.6), 6))),
                longitude=Decimal(str(round(random.uniform(6.0, 9.6), 6))),
                price=price,
                currency="CHF",
                price_on_request=random.random() < 0.06,
                extra_costs=Decimal(random.randint(120, 450)) if offer == "rent" else None,
                deposit=Decimal(int(price) * 3) if offer == "rent" else None,
                rooms=rooms,
                bedrooms=int(rooms) - 1 if rooms and rooms > 1 else None,
                bathrooms=random.choice([1, 1, 1, 2, 2, 3]) if rooms else None,
                living_surface=surface if ptype not in ("land", "parking") else None,
                plot_surface=surface if ptype == "land" else random.randint(100, 1500) if ptype in ("house", "villa") else None,
                floor=random.randint(0, 8) if ptype in ("apartment", "loft", "studio", "office") else None,
                floors_total=random.randint(3, 12) if ptype in ("apartment", "loft", "studio") else None,
                year_built=random.randint(1900, 2024),
                year_renovated=random.choice([None, None, None, random.randint(2015, 2024)]),
                has_balcony=random.random() < 0.55,
                has_terrace=random.random() < 0.3,
                has_garden=random.random() < 0.25 and ptype in ("house", "villa"),
                has_garage=random.random() < 0.35,
                parking_spaces=random.choice([0, 0, 1, 1, 2]),
                has_elevator=ptype in ("apartment", "loft", "office") and random.random() < 0.6,
                has_basement=random.random() < 0.5,
                is_furnished=random.random() < 0.15,
                pets_allowed=random.random() < 0.4,
                wheelchair_accessible=random.random() < 0.25,
                energy_certificate=random.choice(["A", "B", "C", "C", "D", "D", "E", "F", ""]),
                heating_type=random.choice(
                    ["Heat pump", "Gas heating", "Pellet", "Oil heating", "District heating", ""]
                ),
                available_from=timezone.now().date() + timedelta(days=random.randint(0, 180)),
                owner=owner,
                assigned_agent=random.choice(agent_users),
                is_published=status == "active",
                published_at=timezone.now() - timedelta(days=random.randint(1, 90)) if status == "active" else None,
            )
            properties.append(p)

            # Media
            n_photos = random.randint(4, 9)
            sample = random.sample(UNSPLASH_PROPERTY_IMAGES, k=min(n_photos, len(UNSPLASH_PROPERTY_IMAGES)))
            for idx, url in enumerate(sample):
                PropertyMedia.objects.create(
                    property=p,
                    kind=PropertyMedia.Kind.PHOTO,
                    url=url,
                    title=f"View {idx + 1}",
                    sort_order=idx,
                    is_primary=idx == 0,
                )
            # Floor plan
            if random.random() < 0.7 and ptype not in ("land", "parking"):
                PropertyMedia.objects.create(
                    property=p,
                    kind=PropertyMedia.Kind.FLOORPLAN,
                    url="https://images.unsplash.com/photo-1545179605-1296651e9d43?w=1200",
                    title="Floor plan",
                    sort_order=99,
                )

            # Publications
            if status == "active":
                for portal in random.sample(
                    [
                        "immoscout24",
                        "homegate",
                        "newhome",
                        "immowelt",
                        "website",
                    ],
                    k=random.randint(1, 4),
                ):
                    PortalPublication.objects.create(
                        property=p,
                        portal=portal,
                        status=random.choices(["published", "pending", "error"], [0.85, 0.10, 0.05])[0],
                        external_id=fake.uuid4()[:12],
                        external_url=f"https://{portal}.ch/listing/{p.reference}",
                        last_synced_at=timezone.now() - timedelta(hours=random.randint(1, 240)),
                    )

        self.stdout.write(self.style.SUCCESS(f"✓ {len(properties)} properties with media + publications"))

        # ----- Projects (new-construction) -----
        # Find a developer contact for the projects
        developer_contacts = [c for c in contacts if c.kind == Contact.Kind.SELLER]
        developer = developer_contacts[0] if developer_contacts else None

        project_zurich, _ = Project.objects.get_or_create(
            slug="seeblick-residences",
            defaults={
                "agency": agency,
                "name": "Seeblick Residences",
                "description": (
                    "Exklusives Neubauprojekt mit 24 modernen Eigentumswohnungen "
                    "in direkter Seenähe. Hochwertige Ausstattung, Tiefgarage, "
                    "grosszügige Balkone mit Seeblick. Fertigstellung Q2 2027."
                ),
                "address": "Seestrasse 120",
                "city": "Zürich",
                "zip_code": "8002",
                "country": "CH",
                "status": "under_construction",
                "developer_contact": developer,
                "completion_date": timezone.now().date().replace(year=2027, month=6, day=30),
                "total_units": 24,
                "branding_json": {
                    "hero_url": "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1600",
                    "brand_color": "#1E40AF",
                },
            },
        )

        project_geneva, _ = Project.objects.get_or_create(
            slug="les-terrasses-du-lac",
            defaults={
                "agency": agency,
                "name": "Les Terrasses du Lac",
                "description": (
                    "Projet de construction neuve de 18 appartements en terrasse "
                    "avec vue panoramique sur le lac Léman. Normes Minergie, "
                    "finitions premium. Livraison prévue T4 2026."
                ),
                "address": "Quai du Mont-Blanc 45",
                "city": "Genève",
                "zip_code": "1201",
                "country": "CH",
                "status": "under_construction",
                "developer_contact": developer_contacts[1] if len(developer_contacts) > 1 else developer,
                "completion_date": timezone.now().date().replace(year=2026, month=12, day=15),
                "total_units": 18,
                "branding_json": {
                    "hero_url": "https://images.unsplash.com/photo-1572120360610-d971b9d7767c?w=1600",
                    "brand_color": "#065F46",
                },
            },
        )

        # Link some existing apartment properties as units to the projects
        zh_units = [
            p for p in properties
            if p.city == "Zürich" and p.property_type == "apartment" and p.offer_type == "sale"
        ][:8]
        for unit in zh_units:
            unit.project = project_zurich
            unit.save(update_fields=["project"])
        project_zurich.total_units = max(project_zurich.total_units, len(zh_units))
        project_zurich.save(update_fields=["total_units"])

        ge_units = [
            p for p in properties
            if p.city == "Genève" and p.property_type == "apartment" and p.offer_type == "sale"
        ][:6]
        for unit in ge_units:
            unit.project = project_geneva
            unit.save(update_fields=["project"])
        project_geneva.total_units = max(project_geneva.total_units, len(ge_units))
        project_geneva.save(update_fields=["total_units"])

        self.stdout.write(self.style.SUCCESS(
            f"✓ 2 projects (Seeblick Residences: {len(zh_units)} units, "
            f"Les Terrasses du Lac: {len(ge_units)} units)"
        ))

        # ----- Leads / Pipeline -----
        stages = ["new", "qualified", "viewing", "offer", "negotiation", "won", "lost"]
        leads = []
        for _ in range(80):
            contact = random.choice(contacts)
            prop = random.choice(properties)
            stage = random.choices(stages, [0.25, 0.20, 0.15, 0.15, 0.10, 0.10, 0.05])[0]
            lead = Lead.objects.create(
                agency=agency,
                contact=contact,
                property=prop,
                assigned_to=random.choice(agent_users),
                title=f"{contact.display_name} → {prop.reference}",
                stage=stage,
                source=random.choice(["website", "portal", "referral", "walk_in", "call", "social"]),
                estimated_value=prop.price,
                expected_commission=prop.price * Decimal("0.03") if prop.price and prop.offer_type == "sale" else None,
                probability={"new": 10, "qualified": 30, "viewing": 50, "offer": 75, "negotiation": 85, "won": 100, "lost": 0}[stage],
                expected_close_date=timezone.now().date() + timedelta(days=random.randint(7, 120)),
                notes=fake.paragraph(nb_sentences=2),
            )
            leads.append(lead)

        self.stdout.write(self.style.SUCCESS(f"✓ {len(leads)} leads across pipeline"))

        # ----- Viewings -----
        active_props = [p for p in properties if p.status == "active"]
        for _ in range(45):
            prop = random.choice(active_props or properties)
            contact = random.choice([c for c in contacts if c.kind in (Contact.Kind.BUYER, Contact.Kind.TENANT, Contact.Kind.PROSPECT)])
            is_past = random.random() < 0.5
            scheduled = timezone.now() + timedelta(
                days=random.randint(-30, 30) if is_past else random.randint(0, 21),
                hours=random.randint(9, 18),
            )
            status = (
                random.choices(["completed", "cancelled", "no_show"], [0.8, 0.15, 0.05])[0]
                if scheduled < timezone.now()
                else random.choices(["scheduled", "confirmed"], [0.55, 0.45])[0]
            )
            Viewing.objects.create(
                agency=agency,
                property=prop,
                contact=contact,
                agent=random.choice(agent_users),
                scheduled_at=scheduled,
                duration_minutes=random.choice([30, 45, 60, 90]),
                status=status,
                outcome=random.choice(["interested", "neutral", "not_interested", "offer", "revisit"])
                if status == "completed"
                else "",
                attendees_count=random.choice([1, 1, 2, 2, 3]),
                is_group_viewing=random.random() < 0.1,
                feedback=fake.paragraph(nb_sentences=2) if status == "completed" else "",
                internal_notes=fake.sentence() if random.random() < 0.4 else "",
            )

        # ----- Tasks -----
        for _ in range(50):
            assigned = random.choice(agent_users)
            related_prop = random.choice(properties) if random.random() < 0.5 else None
            related_contact = random.choice(contacts) if random.random() < 0.6 else None
            Task.objects.create(
                agency=agency,
                assigned_to=assigned,
                created_by=random.choice(agent_users),
                title=random.choice(
                    [
                        "Call owner about price reduction",
                        "Follow up after viewing",
                        "Send exposé to interested clients",
                        "Schedule professional photographer",
                        "Renew portal subscription",
                        "Prepare brokerage contract",
                        "Confirm viewing appointment",
                        "Order energy certificate",
                        "Review tenant application",
                        "Send welcome packet to new tenant",
                    ]
                ),
                description=fake.paragraph(nb_sentences=2),
                status=random.choices(["open", "in_progress", "done", "cancelled"], [0.45, 0.25, 0.25, 0.05])[0],
                priority=random.choices(["low", "normal", "high", "urgent"], [0.15, 0.55, 0.20, 0.10])[0],
                due_at=timezone.now() + timedelta(days=random.randint(-5, 14)),
                related_property=related_prop,
                related_contact=related_contact,
            )

        # ----- Contact activities -----
        for contact in random.sample(contacts, k=min(60, len(contacts))):
            for _ in range(random.randint(1, 6)):
                ContactActivity.objects.create(
                    contact=contact,
                    user=random.choice(agent_users),
                    kind=random.choice(["call", "email", "meeting", "note", "viewing"]),
                    title=random.choice(
                        [
                            "Initial inquiry call",
                            "Sent property suggestions",
                            "Follow-up email",
                            "Viewing scheduled",
                            "Discussed financing",
                            "Provided market overview",
                            "Offer discussed",
                        ]
                    ),
                    body=fake.paragraph(nb_sentences=2),
                    occurred_at=timezone.now() - timedelta(days=random.randint(0, 180), hours=random.randint(0, 23)),
                )

        # ----- Templates -----
        template_names = [
            ("Welcome new prospect", "email", "Welcome to Alpine Immobilien", "Dear {{contact.first_name}},\n\nThank you for your interest. We'd love to help you find your new home."),
            ("Viewing confirmation", "email", "Your viewing on {{viewing.date}}", "We confirm your viewing of {{property.title}}."),
            ("Viewing reminder", "sms", "", "Reminder: Viewing tomorrow at {{viewing.time}} — {{property.address}}."),
            ("Post-viewing follow-up", "email", "How did you like the property?", "We'd love to hear your thoughts on {{property.title}}."),
            ("New matching listing", "email", "A new property matches your criteria", "Check out {{property.title}}."),
            ("Quarterly mandate report", "letter", "Q1 Mandate Report — {{property.reference}}", "Dear {{contact.first_name}},\n\nPlease find attached the quarterly report."),
            ("Exposé — Modern apartment", "expose", "", "Exposé template for modern apartments."),
        ]
        for name, kind, subject, body in template_names:
            MessageTemplate.objects.get_or_create(
                agency=agency,
                name=name,
                defaults={
                    "kind": kind,
                    "subject": subject,
                    "body": body,
                    "language": "en",
                    "is_active": True,
                },
            )

        # ----- Messages -----
        for _ in range(120):
            contact = random.choice(contacts)
            channel = random.choices(["email", "sms", "call"], [0.7, 0.2, 0.1])[0]
            sent = timezone.now() - timedelta(days=random.randint(0, 90), hours=random.randint(0, 23))
            Message.objects.create(
                agency=agency,
                user=random.choice(agent_users),
                contact=contact,
                related_property=random.choice(properties) if random.random() < 0.4 else None,
                direction=random.choices(["outbound", "inbound"], [0.6, 0.4])[0],
                channel=channel,
                status=random.choices(["sent", "delivered", "opened", "failed"], [0.3, 0.3, 0.35, 0.05])[0],
                subject=random.choice(["Viewing confirmation", "Inquiry about your listing", "New offer", "Follow-up", "Reservation update"]),
                body=fake.paragraph(nb_sentences=3),
                to_address=contact.email if channel == "email" else contact.mobile,
                from_address="agent@alpine-immo.ch",
                sent_at=sent,
            )

        # ----- Unified Inbox (EmailMessage) -----
        # 25 hand-written, multilingual buyer/tenant inquiries (no lorem-ipsum).
        # This is the data contract the Inbox UI reads until a real IMAP /
        # Gmail / M365 adapter is wired — the adapter just persists matching rows.
        inbox_content = {
            "viewing": {
                "de": [
                    ("Besichtigung — {prop}",
                     "Guten Tag\n\nIhr Inserat «{prop}» hat mich sehr angesprochen. Wäre eine "
                     "Besichtigung diese oder nächste Woche möglich? Abends nach 18 Uhr oder am "
                     "Samstag würde mir am besten passen.\n\nVielen Dank im Voraus für Ihre "
                     "Rückmeldung.\n\nFreundliche Grüsse\n{sender}"),
                    ("Visit request: {prop}",
                     "Guten Tag\n\nWir suchen aktuell eine Wohnung und «{prop}» kommt für uns in "
                     "Frage. Können wir einen Besichtigungstermin vereinbaren? Wir sind sehr "
                     "flexibel.\n\nBesten Dank\n{sender}"),
                ],
                "fr": [
                    ("Demande de visite — {prop}",
                     "Bonjour,\n\nVotre annonce « {prop} » a retenu toute mon attention. "
                     "Serait-il possible d'organiser une visite dans les prochains jours ? Je "
                     "suis disponible en fin de journée ou le week-end.\n\nMerci d'avance pour "
                     "votre retour.\n\nCordialement,\n{sender}"),
                    ("Visite possible cette semaine ? — {prop}",
                     "Bonjour,\n\nNous serions très intéressés par « {prop} ». Une visite "
                     "serait-elle envisageable cette semaine ?\n\nBien à vous,\n{sender}"),
                ],
                "it": [
                    ("Richiesta di visita — {prop}",
                     "Buongiorno,\n\nho visto il vostro annuncio « {prop} » e sono molto "
                     "interessato. Sarebbe possibile fissare una visita nei prossimi giorni? "
                     "Sono disponibile la sera o nel fine settimana.\n\nGrazie mille e cordiali "
                     "saluti,\n{sender}"),
                    ("Disponibile per una visita? — {prop}",
                     "Buongiorno,\n\nvorremmo visitare « {prop} ». Quando sarebbe possibile?\n\n"
                     "Cordiali saluti,\n{sender}"),
                ],
                "en": [
                    ("Viewing request: {prop}",
                     "Hello,\n\nI came across your listing \"{prop}\" and would love to arrange "
                     "a viewing. Could we schedule something this week? Evenings or the weekend "
                     "work best for me.\n\nThank you,\n{sender}"),
                    ("Can we see {prop}?",
                     "Hi,\n\nWe're relocating to the area and \"{prop}\" looks ideal. Would a "
                     "viewing be possible in the next few days?\n\nBest regards,\n{sender}"),
                ],
            },
            "price": {
                "de": [
                    ("Preisanfrage — {prop}",
                     "Guten Tag\n\nWir interessieren uns für «{prop}». Besteht beim Preis noch "
                     "Verhandlungsspielraum? Zudem würde uns die Höhe der Nebenkosten "
                     "interessieren.\n\nFreundliche Grüsse\n{sender}"),
                ],
                "fr": [
                    ("Question prix — {prop}",
                     "Bonjour,\n\n« {prop} » nous intéresse beaucoup. Le prix est-il négociable ? "
                     "Pourriez-vous également m'indiquer le montant des charges ?\n\nMerci "
                     "d'avance,\n{sender}"),
                ],
                "it": [
                    ("Domanda sul prezzo — {prop}",
                     "Buongiorno,\n\nsiamo interessati a « {prop} ». Il prezzo è trattabile? "
                     "Potreste indicarmi anche le spese accessorie?\n\nGrazie,\n{sender}"),
                ],
                "en": [
                    ("Is the price negotiable? — {prop}",
                     "Hello,\n\nWe're seriously considering \"{prop}\". Is there any flexibility "
                     "on the asking price, and could you share the monthly service charges?\n\n"
                     "Thanks,\n{sender}"),
                ],
            },
            "general": {
                "de": [
                    ("Frage zu {prop}",
                     "Guten Tag\n\nIch habe eine Frage zu «{prop}»: Ist ein Parkplatz inbegriffen "
                     "und ab wann wäre das Objekt verfügbar? Sind Haustiere erlaubt?\n\nVielen "
                     "Dank\n{sender}"),
                ],
                "fr": [
                    ("Renseignements — {prop}",
                     "Bonjour,\n\nJ'aurais quelques questions concernant « {prop} » : une place "
                     "de parc est-elle comprise et à partir de quand le bien est-il disponible ?"
                     "\n\nMerci d'avance,\n{sender}"),
                ],
                "it": [
                    ("Informazioni — {prop}",
                     "Buongiorno,\n\navrei alcune domande su « {prop} »: è incluso un posto auto "
                     "e da quando sarebbe disponibile?\n\nGrazie,\n{sender}"),
                ],
                "en": [
                    ("Question about {prop}",
                     "Hello,\n\nA couple of questions about \"{prop}\": is parking included, and "
                     "what is the earliest available move-in date?\n\nBest,\n{sender}"),
                ],
            },
            "urgent": {
                "de": [
                    ("Dringend — Entscheid bis Freitag «{prop}»",
                     "Guten Tag\n\nWir müssen uns bis Ende Woche entscheiden und «{prop}» ist "
                     "unser Favorit. Könnten Sie mich heute noch kurz zurückrufen? Es ist "
                     "zeitkritisch.\n\nBesten Dank für die rasche Rückmeldung\n{sender}"),
                ],
                "fr": [
                    ("Urgent — décision avant vendredi « {prop} »",
                     "Bonjour,\n\nNous devons décider d'ici la fin de la semaine et « {prop} » "
                     "est notre premier choix. Pourriez-vous me rappeler aujourd'hui ? C'est "
                     "assez urgent.\n\nMerci beaucoup,\n{sender}"),
                ],
                "it": [
                    ("Urgente — decisione entro venerdì « {prop} »",
                     "Buongiorno,\n\ndobbiamo decidere entro fine settimana e « {prop} » è la "
                     "nostra prima scelta. Potrebbe richiamarmi oggi? È piuttosto urgente.\n\n"
                     "Grazie mille,\n{sender}"),
                ],
                "en": [
                    ("Urgent — need a decision by Friday on {prop}",
                     "Hello,\n\nWe have to decide by the end of the week and \"{prop}\" is our "
                     "top choice. Could you call me back today? This is time-sensitive.\n\n"
                     "Thank you,\n{sender}"),
                ],
            },
        }
        ai_summary_by_intent = {
            "viewing": "Wants to book a viewing — proposes evening/weekend slots.",
            "price": "Asking whether the price is negotiable and about service charges.",
            "general": "General questions — parking, availability, pets.",
            "urgent": "Time-critical — needs a callback/decision by end of week.",
        }
        prop_fallback = {
            "de": "Ihr Inserat", "fr": "votre annonce",
            "it": "il vostro annuncio", "en": "your listing",
        }
        portal_sources = ["immoscout24", "homegate", "newhome", "comparis", "website"]
        intent_pool = ["viewing", "viewing", "price", "general", "general", "urgent"]
        for i in range(25):
            contact = random.choice(contacts)
            related = random.choice(properties) if random.random() < 0.85 else None
            intent = random.choice(intent_pool)
            lang = contact.language if contact.language in ("de", "fr", "it", "en") else "en"
            subj_tpl, body_tpl = random.choice(inbox_content[intent][lang])
            prop_name = related.title if related else prop_fallback[lang]
            channel = random.choices(["email", "portal", "sms"], [0.65, 0.3, 0.05])[0]
            body = body_tpl.format(prop=prop_name, sender=contact.display_name)
            if channel == "sms":
                body = {
                    "de": f"Hallo, ist «{prop_name}» noch verfügbar? Bitte kurz zurückmelden. {contact.display_name}",
                    "fr": f"Bonjour, « {prop_name} » est-il toujours disponible ? Merci. {contact.display_name}",
                    "it": f"Buongiorno, « {prop_name} » è ancora disponibile? Grazie. {contact.display_name}",
                    "en": f"Hi, is \"{prop_name}\" still available? Thanks, {contact.display_name}",
                }[lang]
            received = timezone.now() - timedelta(
                days=random.randint(0, 21), hours=random.randint(0, 23)
            )
            EmailMessage.objects.create(
                agency=agency,
                folder="inbox",
                channel=channel,
                contact=contact,
                related_property=related,
                thread_id=f"seed-{i}-{contact.id}",
                from_name=contact.display_name,
                from_address=contact.email or f"contact{contact.id}@example.ch",
                subject=subj_tpl.format(prop=prop_name),
                body_text=body,
                intent=intent,
                ai_summary=ai_summary_by_intent[intent],
                portal_source=random.choice(portal_sources) if channel == "portal" else "",
                received_at=received,
                read=random.random() < 0.45,
                starred=random.random() < 0.15,
            )

        # ----- Campaigns -----
        for name, status in [
            ("Spring Newsletter 2026", "sent"),
            ("New Lake Zürich listings", "sent"),
            ("Q2 Owner update", "scheduled"),
            ("Renovated Lugano portfolio", "draft"),
        ]:
            Campaign.objects.create(
                agency=agency,
                name=name,
                status=status,
                scheduled_at=timezone.now() + timedelta(days=random.randint(-30, 30)),
                recipient_count=random.randint(200, 2500),
                sent_count=random.randint(180, 2400) if status == "sent" else 0,
                opened_count=random.randint(50, 1200) if status == "sent" else 0,
            )

        # ----- Documents -----
        doc_kinds = [
            ("Exposé — {ref}", "expose", "application/pdf"),
            ("Viewing protocol", "viewing_protocol", "application/pdf"),
            ("Brokerage agreement", "contract", "application/pdf"),
            ("Energy certificate", "certificate", "application/pdf"),
            ("Floor plan", "floor_plan", "application/pdf"),
            ("Handover protocol", "handover", "application/pdf"),
            ("Invoice", "invoice", "application/pdf"),
        ]
        for _ in range(60):
            prop = random.choice(properties)
            tmpl, kind, mime = random.choice(doc_kinds)
            Document.objects.create(
                agency=agency,
                uploaded_by=random.choice(agent_users),
                name=tmpl.format(ref=prop.reference),
                kind=kind,
                status=random.choices(["draft", "sent", "signed", "archived"], [0.2, 0.2, 0.5, 0.1])[0],
                file_url="https://example.com/docs/sample.pdf",
                file_size_kb=random.randint(80, 4500),
                mime_type=mime,
                related_property=prop,
                related_contact=random.choice(contacts) if random.random() < 0.7 else None,
                tags=random.sample(["important", "signed", "draft"], k=random.randint(0, 2)),
                signed_at=timezone.now() - timedelta(days=random.randint(1, 200)) if random.random() < 0.4 else None,
            )

        self.stdout.write(self.style.SUCCESS("✓ Templates, messages, campaigns, documents"))

        # ----- G7: four-audience coverage — mandates (owners) + tenancies (PM) -----
        # Brokers/agencies/developers already have seed data (contacts, leads,
        # projects). This block adds the owner-mandate and property-management
        # audiences so all four segments are demoable. Fully idempotent and
        # guarded so it can never break the rest of the seed.
        try:
            # `Agency` is already imported at module level; a local re-import
            # here would make it a function-local for all of handle() and
            # break the earlier Agency use in the wipe/create block.
            from apps.mandates.models import Mandate
            from apps.tenancies.models import Tenancy

            seed_agency = Agency.objects.order_by("id").first()
            sale_props = list(
                Property.objects.filter(agency=seed_agency, offer_type="sale")[:6]
            )
            rent_props = list(
                Property.objects.filter(agency=seed_agency, offer_type="rent")[:4]
            )
            owners = list(
                Contact.objects.filter(agency=seed_agency, kind__in=["seller", "landlord"])
            ) or list(Contact.objects.filter(agency=seed_agency)[:6])

            mandate_n = 0
            for i, prop in enumerate(sale_props):
                m, created = Mandate.objects.get_or_create(
                    agency=seed_agency,
                    property=prop,
                    defaults={
                        "owner_contact": owners[i % len(owners)] if owners else None,
                        "kind": "sale",
                        "status": "active",
                        "exclusive": i % 3 != 0,
                        "commission_rate": [Decimal("3.0"), Decimal("3.5"), Decimal("2.5")][i % 3],
                        "signed_at": (timezone.now() - timedelta(days=30 + i * 25)).date(),
                        "expires_at": (timezone.now() + timedelta(days=[18, 95, 6, 140, 60, 220][i % 6])).date(),
                    },
                )
                mandate_n += 1 if created else 0

            tenancy_n = 0
            tstatuses = ["active", "active", "notice", "vacant"]
            for i, prop in enumerate(rent_props):
                status = tstatuses[i % len(tstatuses)]
                t, created = Tenancy.objects.get_or_create(
                    agency=seed_agency,
                    property=prop,
                    defaults={
                        "tenant_contact": (owners[i % len(owners)] if owners and status != "vacant" else None),
                        "start_date": (timezone.now() - timedelta(days=400 + i * 30)).date(),
                        "end_date": None,
                        "rent": Decimal(["2400", "1950", "2200", "3100"][i % 4]),
                        "status": status,
                    },
                )
                tenancy_n += 1 if created else 0

            self.stdout.write(
                self.style.SUCCESS(
                    f"✓ {mandate_n} mandates + {tenancy_n} tenancies (G7 four-audience seed)"
                )
            )
        except Exception as exc:  # noqa: BLE001 — seed must never hard-fail here
            self.stdout.write(self.style.WARNING(f"G7 seed skipped: {exc}"))

        self.stdout.write(
            self.style.SUCCESS(
                "\nDone! Sign in with:\n"
                "  admin@casanext.dev / admin123\n"
                "  agent@casanext.dev / agent123\n"
                "  liam@casanext.dev / liam123\n"
            )
        )
