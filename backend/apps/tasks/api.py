"""Tasks API."""

from django.http import HttpRequest
from django.shortcuts import get_object_or_404
from ninja import Router, Schema

from .models import Task

router = Router(tags=["tasks"])


class TaskOut(Schema):
    id: int
    title: str
    description: str
    status: str
    priority: str
    due_at: str | None
    completed_at: str | None
    assigned_to_id: int | None
    assigned_to_name: str | None
    related_property_id: int | None
    related_contact_id: int | None
    related_lead_id: int | None
    created_at: str
    updated_at: str


class TaskIn(Schema):
    title: str
    description: str = ""
    status: str = "open"
    priority: str = "normal"
    due_at: str | None = None
    assigned_to_id: int | None = None
    related_property_id: int | None = None
    related_contact_id: int | None = None
    related_lead_id: int | None = None


@router.get("/", response=list[TaskOut])
def list_tasks(request: HttpRequest, status: str | None = None, mine: bool = False):
    qs = Task.objects.select_related("assigned_to")
    if not request.user.is_superuser and request.user.agency_id:
        qs = qs.filter(agency_id=request.user.agency_id)
    if status:
        qs = qs.filter(status=status)
    if mine:
        qs = qs.filter(assigned_to=request.user)
    return [_task_dict(t) for t in qs]


@router.post("/", response=TaskOut)
def create_task(request: HttpRequest, payload: TaskIn):
    t = Task.objects.create(
        agency_id=request.user.agency_id,
        created_by=request.user,
        **payload.dict(),
    )
    return _task_dict(t)


@router.patch("/{task_id}", response=TaskOut)
def update_task(request: HttpRequest, task_id: int, payload: TaskIn):
    t = get_object_or_404(Task, pk=task_id)
    for k, v in payload.dict(exclude_unset=True).items():
        setattr(t, k, v)
    t.save()
    return _task_dict(t)


@router.delete("/{task_id}")
def delete_task(request: HttpRequest, task_id: int):
    t = get_object_or_404(Task, pk=task_id)
    t.delete()
    return {"detail": "deleted"}


def _task_dict(t: Task) -> dict:
    return {
        "id": t.id,
        "title": t.title,
        "description": t.description,
        "status": t.status,
        "priority": t.priority,
        "due_at": t.due_at.isoformat() if t.due_at else None,
        "completed_at": t.completed_at.isoformat() if t.completed_at else None,
        "assigned_to_id": t.assigned_to_id,
        "assigned_to_name": t.assigned_to.display_name if t.assigned_to else None,
        "related_property_id": t.related_property_id,
        "related_contact_id": t.related_contact_id,
        "related_lead_id": t.related_lead_id,
        "created_at": t.created_at.isoformat(),
        "updated_at": t.updated_at.isoformat(),
    }
