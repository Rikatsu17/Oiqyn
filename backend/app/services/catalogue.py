from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Activity, Completion, Skill, User
from app.schemas import ActivitySummary


def all_skills(db: Session) -> list[Skill]:
    return list(db.scalars(select(Skill).order_by(Skill.position)))


def published_activities(db: Session) -> list[Activity]:
    return list(
        db.scalars(
            select(Activity)
            .where(Activity.status == "published")
            .order_by(Activity.baseline_order, Activity.id)
        )
    )


def published_activity(db: Session, activity_id: str) -> Activity:
    activity = db.scalar(
        select(Activity).where(Activity.id == activity_id, Activity.status == "published")
    )
    if activity is None:
        raise HTTPException(404, "Это занятие недоступно.")
    return activity


def completed_ids(db: Session, user: User) -> frozenset[str]:
    """Completing any version of an activity counts (docs/07, section 5)."""
    return frozenset(
        db.scalars(select(Completion.activity_id).where(Completion.user_id == user.id))
    )


def activity_summary(activity: Activity, completed: frozenset[str]) -> ActivitySummary:
    return ActivitySummary(
        id=activity.id,
        version=activity.version,
        skill_id=activity.skill_id,
        title=activity.title,
        objective=activity.objective,
        minutes=activity.minutes,
        difficulty=activity.difficulty,
        prerequisites=activity.prerequisites,
        completed=activity.id in completed,
    )
