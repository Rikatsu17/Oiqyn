"""Everything a signed-in learner does. Each query is limited to the current user."""

import uuid

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.models import Attempt, AttemptScene, User
from app.schemas import (
    ActivityOut,
    ActivitySummary,
    AttemptDetail,
    AttemptIn,
    AttemptOut,
    RecommendationOut,
    SkillOut,
    SubmitIn,
)
from app.security import current_user
from app.services import attempts as service
from app.services.catalogue import (
    activity_summary,
    completed_ids,
    published_activities,
    published_activity,
)
from app.services.profile import get_profile, get_recommendation

router = APIRouter(prefix="/api", tags=["learning"])


@router.get("/profile")
def profile(user: User = Depends(current_user), db: Session = Depends(get_db)) -> list[SkillOut]:
    return get_profile(db, user)


@router.get("/recommendation")
def recommendation(
    user: User = Depends(current_user), db: Session = Depends(get_db)
) -> RecommendationOut:
    return get_recommendation(db, user)


@router.get("/activities")
def activities(
    user: User = Depends(current_user), db: Session = Depends(get_db)
) -> list[ActivitySummary]:
    completed = completed_ids(db, user)
    return [activity_summary(a, completed) for a in published_activities(db)]


@router.get("/activities/{activity_id}")
def activity(
    activity_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)
) -> ActivityOut:
    found = published_activity(db, activity_id)
    return ActivityOut(
        **activity_summary(found, completed_ids(db, user)).model_dump(),
        steps=found.steps,
        practised=service.has_practised(db, user, activity_id),
    )


@router.post("/activities/{activity_id}/complete", status_code=204)
def complete(
    activity_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)
) -> None:
    service.complete_activity(db, user, activity_id)


@router.get("/attempts")
def attempts(user: User = Depends(current_user), db: Session = Depends(get_db)) -> list[AttemptOut]:
    """Submitted attempts, newest first."""
    found = db.scalars(
        select(Attempt)
        .where(Attempt.user_id == user.id, Attempt.submitted_at.is_not(None))
        .options(selectinload(Attempt.scenes).joinedload(AttemptScene.scene))
        .order_by(Attempt.submission_no.desc())
    )
    return [service.summary(a) for a in found]


@router.post("/attempts")
def start(
    data: AttemptIn, user: User = Depends(current_user), db: Session = Depends(get_db)
) -> AttemptDetail:
    return service.detail(service.start_attempt(db, user, data.kind, data.activity_id))


@router.get("/attempts/{attempt_id}")
def attempt(
    attempt_id: uuid.UUID, user: User = Depends(current_user), db: Session = Depends(get_db)
) -> AttemptDetail:
    return service.detail(service.get_attempt(db, user, attempt_id))


@router.post("/attempts/{attempt_id}/submit")
def submit(
    attempt_id: uuid.UUID,
    data: SubmitIn,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> AttemptDetail:
    return service.detail(service.submit_attempt(db, user, attempt_id, data.answers))
