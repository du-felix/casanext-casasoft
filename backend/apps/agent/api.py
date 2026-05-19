"""Agent copilot endpoints.

Honest scope (F1): the agent *proposes*, you *approve*. Approving a
`draft_reply` creates a draft Message (direction=outbound, status=draft) —
NOTHING is ever sent. All other kinds just flip to `executed` as an
acknowledgement. Per-kind auto-execution is deliberately NOT implemented;
opt-in execution is future work.
"""

from django.http import HttpRequest
from django.utils import timezone
from ninja import Router, Schema
from ninja.errors import HttpError

from apps.communications.models import Message

from .models import AgentAction
from .runner import tick

router = Router(tags=["agent"])


# ---------- Schemas ----------------------------------------------------------


class RunOut(Schema):
    agency_id: int
    created: dict  # {kind: count} of NEW proposals from this run
    total_proposed: int


class ActionOut(Schema):
    id: int
    kind: str
    status: str
    target_type: str
    target_id: int | None
    payload: dict
    rationale: str
    confidence: float
    created_at: str
    executed_at: str | None


def _serialize(a: AgentAction) -> dict:
    return {
        "id": a.id,
        "kind": a.kind,
        "status": a.status,
        "target_type": a.target_type,
        "target_id": a.target_id,
        "payload": a.payload_json or {},
        "rationale": a.rationale,
        "confidence": a.confidence,
        "created_at": a.created_at.isoformat() if a.created_at else "",
        "executed_at": a.executed_at.isoformat() if a.executed_at else None,
    }


def _agency_id(request: HttpRequest) -> int:
    aid = getattr(request.user, "agency_id", None)
    if not aid:
        raise HttpError(403, "No agency on this account.")
    return aid


# ---------- Endpoints --------------------------------------------------------


@router.post("/run", response=RunOut)
def run(request: HttpRequest):
    """Trigger one read-only scan; returns counts of new proposals by kind."""
    aid = _agency_id(request)
    created = tick(aid)
    total = AgentAction.objects.filter(
        agency_id=aid, status=AgentAction.Status.PROPOSED
    ).count()
    return {"agency_id": aid, "created": created, "total_proposed": total}


@router.get("/queue", response=list[ActionOut])
def queue(request: HttpRequest):
    """Proposed actions awaiting a decision, newest first."""
    aid = _agency_id(request)
    rows = AgentAction.objects.filter(
        agency_id=aid, status=AgentAction.Status.PROPOSED
    ).order_by("-created_at")[:200]
    return [_serialize(a) for a in rows]


@router.post("/actions/{action_id}/approve", response=ActionOut)
def approve(request: HttpRequest, action_id: int):
    """Approve, then (draft-only) 'execute'. Nothing is ever sent."""
    aid = _agency_id(request)
    action = AgentAction.objects.filter(id=action_id, agency_id=aid).first()
    if not action:
        raise HttpError(404, "Action not found")
    if action.status != AgentAction.Status.PROPOSED:
        raise HttpError(409, f"Action is {action.status}, not proposed.")

    action.status = AgentAction.Status.APPROVED
    action.decided_by = request.user
    action.save(update_fields=["status", "decided_by"])

    try:
        if action.kind == AgentAction.Kind.DRAFT_REPLY:
            payload = action.payload_json or {}
            Message.objects.create(
                agency_id=aid,
                user=request.user,
                contact_id=payload.get("contact_id"),
                direction=Message.Direction.OUTBOUND,
                channel=Message.Channel.EMAIL,
                status=Message.Status.DRAFT,  # NEVER sent here
                subject=(payload.get("subject") or "")[:200],
                body=payload.get("draft") or "",
                to_address=(payload.get("to_address") or "")[:200],
            )
        # All kinds (including draft_reply) settle as executed = acknowledged.
        action.status = AgentAction.Status.EXECUTED
        action.executed_at = timezone.now()
        action.save(update_fields=["status", "executed_at"])
    except Exception as e:  # noqa: BLE001 — never lose the approval audit
        action.status = AgentAction.Status.FAILED
        action.save(update_fields=["status"])
        raise HttpError(500, f"Approved but execution failed: {e}")

    return _serialize(action)


@router.post("/actions/{action_id}/reject", response=ActionOut)
def reject(request: HttpRequest, action_id: int):
    aid = _agency_id(request)
    action = AgentAction.objects.filter(id=action_id, agency_id=aid).first()
    if not action:
        raise HttpError(404, "Action not found")
    if action.status != AgentAction.Status.PROPOSED:
        raise HttpError(409, f"Action is {action.status}, not proposed.")
    action.status = AgentAction.Status.REJECTED
    action.decided_by = request.user
    action.save(update_fields=["status", "decided_by"])
    return _serialize(action)
