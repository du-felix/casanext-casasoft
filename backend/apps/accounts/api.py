"""Authentication and current-user API."""

from django.contrib.auth import authenticate, login, logout
from django.http import HttpRequest
from django.middleware.csrf import get_token
from ninja import Router, Schema
from ninja.security import django_auth

from .models import User

router = Router(tags=["auth"])


class LoginIn(Schema):
    email: str
    password: str


class UserOut(Schema):
    id: int
    email: str
    first_name: str
    last_name: str
    display_name: str
    role: str
    phone: str
    job_title: str
    avatar_url: str
    locale: str
    timezone: str
    two_factor_enabled: bool
    agency_id: int | None
    is_superuser: bool


class MessageOut(Schema):
    detail: str


@router.get("/csrf", auth=None)
def csrf(request: HttpRequest):
    """Return a CSRF token. Frontend should call this once on app load."""
    token = get_token(request)
    return {"csrfToken": token}


@router.post("/login", auth=None, response={200: UserOut, 401: MessageOut})
def login_view(request: HttpRequest, payload: LoginIn):
    user = authenticate(request, username=payload.email, password=payload.password)
    if user is None:
        return 401, {"detail": "Invalid credentials"}
    login(request, user)
    return 200, _user_to_schema(user)


@router.post("/logout", response={200: MessageOut})
def logout_view(request: HttpRequest):
    logout(request)
    return 200, {"detail": "Logged out"}


@router.get("/me", auth=django_auth, response=UserOut)
def me(request: HttpRequest):
    return _user_to_schema(request.user)


def _user_to_schema(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "display_name": user.display_name,
        "role": user.role,
        "phone": user.phone,
        "job_title": user.job_title,
        "avatar_url": user.avatar_url,
        "locale": user.locale,
        "timezone": user.timezone,
        "two_factor_enabled": user.two_factor_enabled,
        "agency_id": user.agency_id,
        "is_superuser": user.is_superuser,
    }
