"""CSV and XLSX export endpoints — properties and contacts."""

import csv
from io import BytesIO, StringIO

from django.http import HttpRequest, HttpResponse
from ninja import Router
import openpyxl
from openpyxl.styles import Font

from apps.contacts.models import Contact
from apps.properties.models import Property

router = Router(tags=["exports"])


@router.get("/contacts.csv")
def export_contacts_csv(request: HttpRequest):
    qs = Contact.objects.all()
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)

    buf = StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "id",
            "kind",
            "salutation",
            "first_name",
            "last_name",
            "company_name",
            "email",
            "phone",
            "mobile",
            "street",
            "zip_code",
            "city",
            "country",
            "language",
            "tags",
            "source",
            "notes",
            "created_at",
        ]
    )
    for c in qs:
        writer.writerow(
            [
                c.id,
                c.kind,
                c.salutation,
                c.first_name,
                c.last_name,
                c.company_name,
                c.email,
                c.phone,
                c.mobile,
                c.street,
                c.zip_code,
                c.city,
                c.country,
                c.language,
                ", ".join(c.tags or []),
                c.source,
                (c.notes or "").replace("\n", " "),
                c.created_at.isoformat(),
            ]
        )

    response = HttpResponse(buf.getvalue(), content_type="text/csv")
    response["Content-Disposition"] = 'attachment; filename="casanext-contacts.csv"'
    return response


@router.get("/properties.csv")
def export_properties_csv(request: HttpRequest):
    qs = Property.objects.all()
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)

    buf = StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "reference",
            "title",
            "type",
            "offer",
            "status",
            "street",
            "zip_code",
            "city",
            "region",
            "country",
            "rooms",
            "living_surface_m2",
            "plot_surface_m2",
            "price",
            "currency",
            "year_built",
            "energy_certificate",
            "is_published",
            "available_from",
            "created_at",
        ]
    )
    for p in qs:
        writer.writerow(
            [
                p.reference,
                p.title,
                p.property_type,
                p.offer_type,
                p.status,
                p.street,
                p.zip_code,
                p.city,
                p.region,
                p.country,
                p.rooms,
                p.living_surface,
                p.plot_surface,
                p.price,
                p.currency,
                p.year_built,
                p.energy_certificate,
                p.is_published,
                p.available_from,
                p.created_at.isoformat(),
            ]
        )

    response = HttpResponse(buf.getvalue(), content_type="text/csv")
    response["Content-Disposition"] = 'attachment; filename="casanext-properties.csv"'
    return response


# ── XLSX exports ──────────────────────────────────────────────────────────────

def _xlsx_response(wb: "openpyxl.Workbook", filename: str) -> HttpResponse:
    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    response = HttpResponse(
        buf.read(),
        content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    return response


@router.get("/contacts.xlsx")
def export_contacts_xlsx(request: HttpRequest):
    qs = Contact.objects.all()
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Contacts"

    headers = [
        "ID", "Kind", "Salutation", "First name", "Last name", "Company",
        "Email", "Phone", "Mobile", "Street", "ZIP", "City", "Country",
        "Language", "Tags", "Source", "Notes", "Created at",
    ]
    ws.append(headers)
    for cell in ws[1]:
        cell.font = Font(bold=True)

    for c in qs:
        ws.append([
            c.id, c.kind, c.salutation, c.first_name, c.last_name,
            c.company_name, c.email, c.phone, c.mobile, c.street,
            c.zip_code, c.city, c.country, c.language,
            ", ".join(c.tags or []), c.source,
            (c.notes or "").replace("\n", " "),
            c.created_at.isoformat(),
        ])

    return _xlsx_response(wb, "casanext-contacts.xlsx")


@router.get("/properties.xlsx")
def export_properties_xlsx(request: HttpRequest):
    qs = Property.objects.all()
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Properties"

    headers = [
        "Reference", "Title", "Type", "Offer", "Status",
        "Street", "ZIP", "City", "Region", "Country",
        "Rooms", "Living surface m²", "Plot surface m²",
        "Price", "Currency", "Year built", "Energy certificate",
        "Published", "Available from", "Project", "Created at",
    ]
    ws.append(headers)
    for cell in ws[1]:
        cell.font = Font(bold=True)

    for p in qs.select_related("project"):
        ws.append([
            p.reference, p.title, p.property_type, p.offer_type, p.status,
            p.street, p.zip_code, p.city, p.region, p.country,
            float(p.rooms) if p.rooms else None,
            p.living_surface, p.plot_surface,
            float(p.price) if p.price else None,
            p.currency, p.year_built, p.energy_certificate,
            p.is_published,
            p.available_from.isoformat() if p.available_from else None,
            p.project.name if p.project else None,
            p.created_at.isoformat(),
        ])

    return _xlsx_response(wb, "casanext-properties.xlsx")
