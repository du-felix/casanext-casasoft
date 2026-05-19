"""Projects API — CRUD + unit aggregation."""

from decimal import Decimal

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from ninja import Router, Schema

from apps.properties.models import Property

from .models import Project

router = Router(tags=["projects"])


class ProjectIn(Schema):
    name: str
    description: str = ""
    address: str = ""
    city: str = ""
    zip_code: str = ""
    country: str = "CH"
    status: str = "planning"
    developer_contact_id: int | None = None
    completion_date: str | None = None  # ISO date string
    total_units: int = 0
    branding_json: dict = {}


class ProjectListOut(Schema):
    id: int
    name: str
    slug: str
    status: str
    city: str
    zip_code: str
    total_units: int
    completion_date: str | None
    units_available: int
    units_reserved: int
    units_sold: int
    created_at: str
    updated_at: str


class ProjectDetailOut(Schema):
    id: int
    name: str
    slug: str
    description: str
    address: str
    city: str
    zip_code: str
    country: str
    status: str
    developer_contact_id: int | None
    completion_date: str | None
    total_units: int
    branding_json: dict
    units_available: int
    units_reserved: int
    units_sold: int
    created_at: str
    updated_at: str


class UnitOut(Schema):
    id: int
    reference: str
    title: str
    property_type: str
    status: str
    price: Decimal | None
    currency: str
    rooms: Decimal | None
    living_surface: int | None
    floor: int | None


def _unit_counts(project: Project) -> dict:
    units = list(project.properties.values("status"))
    available = sum(1 for u in units if u["status"] == "active")
    reserved = sum(1 for u in units if u["status"] == "reserved")
    sold = sum(1 for u in units if u["status"] == "sold")
    return {"units_available": available, "units_reserved": reserved, "units_sold": sold}


def _project_list_out(proj: Project) -> dict:
    counts = _unit_counts(proj)
    return {
        "id": proj.id,
        "name": proj.name,
        "slug": proj.slug,
        "status": proj.status,
        "city": proj.city,
        "zip_code": proj.zip_code,
        "total_units": proj.total_units,
        "completion_date": proj.completion_date.isoformat() if proj.completion_date else None,
        "created_at": proj.created_at.isoformat(),
        "updated_at": proj.updated_at.isoformat(),
        **counts,
    }


def _project_detail_out(proj: Project) -> dict:
    counts = _unit_counts(proj)
    return {
        "id": proj.id,
        "name": proj.name,
        "slug": proj.slug,
        "description": proj.description,
        "address": proj.address,
        "city": proj.city,
        "zip_code": proj.zip_code,
        "country": proj.country,
        "status": proj.status,
        "developer_contact_id": proj.developer_contact_id,
        "completion_date": proj.completion_date.isoformat() if proj.completion_date else None,
        "total_units": proj.total_units,
        "branding_json": proj.branding_json or {},
        "created_at": proj.created_at.isoformat(),
        "updated_at": proj.updated_at.isoformat(),
        **counts,
    }


@router.get("/", response=list[ProjectListOut])
def list_projects(request: HttpRequest):
    qs = Project.objects.all()
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    return [_project_list_out(p) for p in qs.prefetch_related("properties")]


@router.post("/", response=ProjectDetailOut)
def create_project(request: HttpRequest, payload: ProjectIn):
    base_slug = slugify(payload.name)
    slug = base_slug
    counter = 1
    while Project.objects.filter(slug=slug).exists():
        slug = f"{base_slug}-{counter}"
        counter += 1

    data = payload.dict(exclude={"completion_date"})
    proj = Project.objects.create(
        agency_id=request.user.agency_id,
        slug=slug,
        completion_date=payload.completion_date,
        **data,
    )
    return _project_detail_out(proj)


@router.get("/{project_id}", response=ProjectDetailOut)
def get_project(request: HttpRequest, project_id: int):
    proj = get_object_or_404(Project, pk=project_id)
    return _project_detail_out(proj)


@router.patch("/{project_id}", response=ProjectDetailOut)
def update_project(request: HttpRequest, project_id: int, payload: ProjectIn):
    proj = get_object_or_404(Project, pk=project_id)
    for k, v in payload.dict(exclude_unset=True).items():
        setattr(proj, k, v)
    proj.save()
    return _project_detail_out(proj)


@router.delete("/{project_id}")
def delete_project(request: HttpRequest, project_id: int):
    proj = get_object_or_404(Project, pk=project_id)
    proj.delete()
    return {"detail": "deleted"}


@router.get("/{project_id}/units", response=list[UnitOut])
def list_project_units(request: HttpRequest, project_id: int):
    proj = get_object_or_404(Project, pk=project_id)
    units = Property.objects.filter(project=proj)
    return [
        {
            "id": u.id,
            "reference": u.reference,
            "title": u.title,
            "property_type": u.property_type,
            "status": u.status,
            "price": u.price,
            "currency": u.currency,
            "rooms": u.rooms,
            "living_surface": u.living_surface,
            "floor": u.floor,
        }
        for u in units
    ]
