"""Agencies & branches API."""

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from ninja import Router, Schema

from .models import Agency, Branch

router = Router(tags=["agencies"])


class AgencyOut(Schema):
    id: int
    name: str
    legal_name: str
    slug: str
    email: str
    phone: str
    website: str
    street: str
    city: str
    zip_code: str
    country: str
    logo_url: str
    brand_color: str
    accent_color: str
    vat_number: str
    sia_number: str
    default_currency: str
    default_locale: str
    languages: list
    ai_provider_slug: str


class BranchOut(Schema):
    id: int
    name: str
    street: str
    city: str
    zip_code: str
    country: str
    phone: str
    email: str
    is_headquarters: bool


class AgencyUpdateIn(Schema):
    name: str | None = None
    legal_name: str | None = None
    email: str | None = None
    phone: str | None = None
    website: str | None = None
    street: str | None = None
    city: str | None = None
    zip_code: str | None = None
    country: str | None = None
    logo_url: str | None = None
    brand_color: str | None = None
    accent_color: str | None = None
    vat_number: str | None = None
    sia_number: str | None = None
    default_currency: str | None = None
    default_locale: str | None = None
    languages: list | None = None
    ai_provider_slug: str | None = None


@router.get("/me", response=AgencyOut | None)
def my_agency(request: HttpRequest):
    user = request.user
    if user.agency_id is None:
        return None
    return Agency.objects.get(pk=user.agency_id)


@router.patch("/me", response=AgencyOut)
def update_my_agency(request: HttpRequest, payload: AgencyUpdateIn):
    agency = get_object_or_404(Agency, pk=request.user.agency_id)
    for k, v in payload.dict(exclude_unset=True).items():
        setattr(agency, k, v)
    agency.save()
    return agency


@router.get("/{agency_id}", response=AgencyOut)
def get_agency(request: HttpRequest, agency_id: int):
    return get_object_or_404(Agency, pk=agency_id)


@router.get("/{agency_id}/branches", response=list[BranchOut])
def list_branches(request: HttpRequest, agency_id: int):
    return list(Branch.objects.filter(agency_id=agency_id))
