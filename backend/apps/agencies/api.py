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


@router.get("/me", response=AgencyOut | None)
def my_agency(request: HttpRequest):
    user = request.user
    if user.agency_id is None:
        return None
    return Agency.objects.get(pk=user.agency_id)


@router.get("/{agency_id}", response=AgencyOut)
def get_agency(request: HttpRequest, agency_id: int):
    return get_object_or_404(Agency, pk=agency_id)


@router.get("/{agency_id}/branches", response=list[BranchOut])
def list_branches(request: HttpRequest, agency_id: int):
    return list(Branch.objects.filter(agency_id=agency_id))
