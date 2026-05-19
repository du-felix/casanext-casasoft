"""Authentication and current-user API."""

import pyotp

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
    totp_enabled: bool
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


class UserUpdateIn(Schema):
    first_name: str | None = None
    last_name: str | None = None
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    avatar_url: str | None = None
    locale: str | None = None
    timezone: str | None = None
    notify_email: bool | None = None
    notify_sms: bool | None = None
    notify_in_app: bool | None = None


@router.patch("/me", auth=django_auth, response=UserOut)
def update_me(request: HttpRequest, payload: UserUpdateIn):
    user = request.user
    for k, v in payload.dict(exclude_unset=True).items():
        setattr(user, k, v)
    user.save()
    return _user_to_schema(user)


class PasswordChangeIn(Schema):
    current_password: str
    new_password: str


@router.post(
    "/change-password",
    auth=django_auth,
    response={200: MessageOut, 400: MessageOut},
)
def change_password(request: HttpRequest, payload: PasswordChangeIn):
    user = request.user
    if not user.check_password(payload.current_password):
        return 400, {"detail": "Current password is wrong."}
    if len(payload.new_password) < 8:
        return 400, {"detail": "Password must be at least 8 characters."}
    user.set_password(payload.new_password)
    user.save()
    # Re-login so session stays valid
    login(request, user)
    return 200, {"detail": "Password updated."}


@router.get("/team", auth=django_auth, response=list[UserOut])
def list_team(request: HttpRequest):
    if request.user.agency_id is None:
        return []
    return [
        _user_to_schema(u)
        for u in User.objects.filter(agency_id=request.user.agency_id).order_by("last_name", "first_name")
    ]


# ── 2FA / TOTP ────────────────────────────────────────────────────────────────


class TwoFAEnrollOut(Schema):
    secret: str  # base32 — user copies this into their authenticator
    otpauth_uri: str  # otpauth://totp/... — use for QR generation on the client


class TwoFACodeIn(Schema):
    code: str  # 6-digit TOTP code from the authenticator app


@router.post("/2fa/enroll", auth=django_auth, response={200: TwoFAEnrollOut, 400: MessageOut})
def enroll_2fa(request: HttpRequest):
    """Generate a fresh TOTP secret and return the otpauth:// URI for the client to render as a QR."""
    user = request.user
    if user.totp_enabled:
        return 400, {"detail": "2FA is already enabled. Disable it first."}
    secret = pyotp.random_base32()
    user.totp_secret = secret
    user.save(update_fields=["totp_secret"])
    label = user.email.replace(":", "%3A")
    issuer = "Casanext"
    uri = pyotp.totp.TOTP(secret).provisioning_uri(name=label, issuer_name=issuer)
    return 200, {"secret": secret, "otpauth_uri": uri}


@router.post("/2fa/verify", auth=django_auth, response={200: UserOut, 400: MessageOut})
def verify_2fa(request: HttpRequest, payload: TwoFACodeIn):
    """Confirm a TOTP code, then activate 2FA on the account."""
    user = request.user
    if not user.totp_secret:
        return 400, {"detail": "No pending enrolment. Call /auth/2fa/enroll first."}
    totp = pyotp.TOTP(user.totp_secret)
    if not totp.verify(payload.code, valid_window=1):
        return 400, {"detail": "Invalid or expired code."}
    user.totp_enabled = True
    user.two_factor_enabled = True
    user.save(update_fields=["totp_enabled", "two_factor_enabled"])
    return 200, _user_to_schema(user)


@router.post("/2fa/disable", auth=django_auth, response={200: UserOut, 400: MessageOut})
def disable_2fa(request: HttpRequest, payload: TwoFACodeIn):
    """Disable 2FA — requires a valid TOTP code as confirmation."""
    user = request.user
    if not user.totp_enabled:
        return 400, {"detail": "2FA is not enabled."}
    totp = pyotp.TOTP(user.totp_secret)
    if not totp.verify(payload.code, valid_window=1):
        return 400, {"detail": "Invalid or expired code."}
    user.totp_enabled = False
    user.two_factor_enabled = False
    user.totp_secret = ""
    user.save(update_fields=["totp_enabled", "two_factor_enabled", "totp_secret"])
    return 200, _user_to_schema(user)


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
        "totp_enabled": user.totp_enabled,
        "agency_id": user.agency_id,
        "is_superuser": user.is_superuser,
    }
