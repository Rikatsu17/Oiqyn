"""Database tables. The reasons for this shape are in docs/12-architecture.md."""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    Sequence,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base

# Orders submitted attempts. The database hands out the numbers, never the browser.
submission_seq = Sequence("submission_seq", metadata=Base.metadata)


def uuid_pk() -> Mapped[uuid.UUID]:
    return mapped_column(primary_key=True, default=uuid.uuid4)


def created() -> Mapped[datetime]:
    return mapped_column(DateTime(timezone=True), server_default=func.now())


class User(Base):
    __tablename__ = "users"
    __table_args__ = (CheckConstraint("role in ('learner', 'admin')", name="users_role"),)

    id: Mapped[uuid.UUID] = uuid_pk()
    email: Mapped[str] = mapped_column(String(320), unique=True)  # stored in lower case
    name: Mapped[str] = mapped_column(String(80))
    password_hash: Mapped[str] = mapped_column(Text)
    role: Mapped[str] = mapped_column(String(16), default="learner")
    created_at: Mapped[datetime] = created()


class UserSession(Base):
    """A signed-in browser. Only a hash of the cookie value is stored."""

    __tablename__ = "sessions"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    created_at: Mapped[datetime] = created()
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Skill(Base):
    __tablename__ = "skills"

    id: Mapped[str] = mapped_column(String(8), primary_key=True)  # S01..S04
    title: Mapped[str] = mapped_column(String(120))
    area: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text)
    position: Mapped[int] = mapped_column(Integer)


class Scene(Base):
    """One published version of a scene. A changed scene is a new row, never an edit."""

    __tablename__ = "scenes"
    __table_args__ = (
        UniqueConstraint("scene_key", "version"),
        Index(
            "scenes_one_published_version",
            "scene_key",
            unique=True,
            postgresql_where=text("status = 'published'"),
        ),
        CheckConstraint("stage in ('diagnostic', 'practice', 'recheck')", name="scenes_stage"),
        CheckConstraint("variant in ('reliable', 'flawed')", name="scenes_variant"),
        CheckConstraint("status in ('draft', 'published', 'archived')", name="scenes_status"),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    scene_key: Mapped[str] = mapped_column(String(64))
    version: Mapped[int] = mapped_column(Integer)
    pair_key: Mapped[str] = mapped_column(String(64))
    skill_id: Mapped[str] = mapped_column(ForeignKey("skills.id"))
    stage: Mapped[str] = mapped_column(String(16))
    variant: Mapped[str] = mapped_column(String(16))
    position: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(16))
    # What the learner sees: title, situation, frame, material, parts, action labels.
    body: Mapped[dict[str, Any]] = mapped_column(JSONB)
    # Never sent before submission: decision, evidence, explanation, check_tip.
    answer_key: Mapped[dict[str, Any]] = mapped_column(JSONB)


class Activity(Base):
    __tablename__ = "activities"
    __table_args__ = (
        CheckConstraint("status in ('draft', 'published', 'archived')", name="activities_status"),
    )

    id: Mapped[str] = mapped_column(String(8), primary_key=True)  # A01..A06
    version: Mapped[int] = mapped_column(Integer, primary_key=True)
    skill_id: Mapped[str] = mapped_column(ForeignKey("skills.id"))
    title: Mapped[str] = mapped_column(String(160))
    objective: Mapped[str] = mapped_column(Text)
    minutes: Mapped[int] = mapped_column(Integer)
    difficulty: Mapped[int] = mapped_column(Integer)  # 1 foundational, 2 guided application
    prerequisites: Mapped[list[str]] = mapped_column(JSONB)
    baseline_order: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(16))
    steps: Mapped[list[dict[str, str]]] = mapped_column(JSONB)


class Attempt(Base):
    __tablename__ = "attempts"
    __table_args__ = (
        ForeignKeyConstraint(
            ["activity_id", "activity_version"], ["activities.id", "activities.version"]
        ),
        CheckConstraint("kind in ('diagnostic', 'practice', 'recheck')", name="attempts_kind"),
        CheckConstraint(
            "(kind = 'diagnostic') = (activity_id is null)", name="attempts_activity_for_practice"
        ),
        CheckConstraint(
            "(submitted_at is null) = (submission_no is null)", name="attempts_submitted_together"
        ),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    kind: Mapped[str] = mapped_column(String(16))
    activity_id: Mapped[str | None] = mapped_column(String(8))
    activity_version: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = created()
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    submission_no: Mapped[int | None] = mapped_column(Integer, unique=True)
    scoring_version: Mapped[str | None] = mapped_column(String(32))

    scenes: Mapped[list["AttemptScene"]] = relationship(
        order_by="AttemptScene.position", cascade="all, delete-orphan"
    )


class AttemptScene(Base):
    """A scene version inside an attempt, with the learner's answer once submitted."""

    __tablename__ = "attempt_scenes"
    __table_args__ = (
        CheckConstraint("decision in ('use', 'reject')", name="attempt_scenes_decision"),
        CheckConstraint(
            "confidence in ('guess', 'likely', 'sure')", name="attempt_scenes_confidence"
        ),
    )

    attempt_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("attempts.id", ondelete="CASCADE"), primary_key=True
    )
    scene_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("scenes.id"), primary_key=True)
    position: Mapped[int] = mapped_column(Integer)
    decision: Mapped[str | None] = mapped_column(String(8))
    evidence: Mapped[str | None] = mapped_column(String(32))
    confidence: Mapped[str | None] = mapped_column(String(8))
    skipped: Mapped[bool] = mapped_column(Boolean, default=False)
    # NULL means "not scored" (skipped or not submitted yet). It is not the same as false.
    is_correct: Mapped[bool | None] = mapped_column(Boolean)

    scene: Mapped[Scene] = relationship()


class SkillEvidence(Base):
    """The latest qualifying result for one skill. No row means "insufficient evidence"."""

    __tablename__ = "skill_evidence"

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    skill_id: Mapped[str] = mapped_column(ForeignKey("skills.id"), primary_key=True)
    attempt_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("attempts.id"))
    correct: Mapped[int] = mapped_column(Integer)
    scored: Mapped[int] = mapped_column(Integer)
    evidence_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Completion(Base):
    """A lesson was read. This never changes a skill status."""

    __tablename__ = "completions"
    __table_args__ = (
        ForeignKeyConstraint(
            ["activity_id", "activity_version"], ["activities.id", "activities.version"]
        ),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    activity_id: Mapped[str] = mapped_column(String(8), primary_key=True)
    activity_version: Mapped[int] = mapped_column(Integer, primary_key=True)
    completed_at: Mapped[datetime] = created()


class RecommendationDecision(Base):
    """Why an activity was chosen: the exact input, the rule version and every candidate."""

    __tablename__ = "recommendation_decisions"

    id: Mapped[uuid.UUID] = uuid_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    created_at: Mapped[datetime] = created()
    config_version: Mapped[str] = mapped_column(String(32))
    status: Mapped[str] = mapped_column(String(32))
    activity_id: Mapped[str | None] = mapped_column(String(8))
    input_hash: Mapped[str] = mapped_column(String(64))
    trace: Mapped[dict[str, Any]] = mapped_column(JSONB)
