"""Starting and submitting attempts. All rules about stored evidence live here."""

import uuid
from datetime import UTC, datetime

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.domain import scoring
from app.models import (
    Attempt,
    AttemptScene,
    Completion,
    Scene,
    SkillEvidence,
    User,
    submission_seq,
)
from app.schemas import AnswerIn, AttemptDetail, AttemptOut, SceneOut, SceneResult, SkillScore
from app.services.catalogue import published_activity


def _lock_user(db: Session, user: User) -> None:
    """Make this learner's writes wait for each other, so parallel requests are safe."""
    db.execute(select(User.id).where(User.id == user.id).with_for_update())


def get_attempt(db: Session, user: User, attempt_id: uuid.UUID) -> Attempt:
    attempt = db.scalar(
        select(Attempt)
        .where(Attempt.id == attempt_id, Attempt.user_id == user.id)
        .options(selectinload(Attempt.scenes).joinedload(AttemptScene.scene))
        .execution_options(populate_existing=True)
    )
    if attempt is None:  # the same answer for "does not exist" and "belongs to someone else"
        raise HTTPException(404, "Попытка не найдена.")
    return attempt


def start_attempt(db: Session, user: User, kind: str, activity_id: str | None) -> Attempt:
    """Return the unfinished attempt of this kind, or create one with the current scenes."""
    _lock_user(db, user)
    unfinished = db.scalar(
        select(Attempt.id).where(
            Attempt.user_id == user.id,
            Attempt.kind == kind,
            Attempt.activity_id == activity_id,
            Attempt.submitted_at.is_(None),
        )
    )
    if unfinished:
        return get_attempt(db, user, unfinished)

    scenes = select(Scene).where(Scene.stage == kind, Scene.status == "published")
    activity = None
    if activity_id is not None:
        activity = published_activity(db, activity_id)
        scenes = scenes.where(Scene.skill_id == activity.skill_id)
        if kind == "recheck" and not has_practised(db, user, activity_id):
            raise HTTPException(409, "Сначала пройди практику, потом откроется новая проверка.")
    found = db.scalars(scenes.order_by(Scene.position)).all()
    if not found:
        raise HTTPException(409, "Для этой проверки пока нет сцен.")

    attempt = Attempt(
        user_id=user.id,
        kind=kind,
        activity_id=activity and activity.id,
        activity_version=activity and activity.version,
        scenes=[AttemptScene(scene=scene, position=i) for i, scene in enumerate(found)],
    )
    db.add(attempt)
    db.commit()
    return get_attempt(db, user, attempt.id)


def has_practised(db: Session, user: User, activity_id: str) -> bool:
    return (
        db.scalar(
            select(Attempt.id)
            .where(
                Attempt.user_id == user.id,
                Attempt.activity_id == activity_id,
                Attempt.kind == "practice",
                Attempt.submitted_at.is_not(None),
            )
            .limit(1)
        )
        is not None
    )


def _same_answer(row: AttemptScene, answer: AnswerIn) -> bool:
    return (row.skipped, row.decision, row.evidence, row.confidence) == (
        answer.skipped,
        answer.decision,
        answer.evidence,
        answer.confidence,
    )


def submit_attempt(
    db: Session, user: User, attempt_id: uuid.UUID, answers: list[AnswerIn]
) -> Attempt:
    """Score an attempt and update the profile in one transaction (NFR-02)."""
    _lock_user(db, user)
    attempt = get_attempt(db, user, attempt_id)

    by_scene = {answer.scene_id: answer for answer in answers}
    if len(by_scene) != len(answers) or by_scene.keys() != {r.scene_id for r in attempt.scenes}:
        raise HTTPException(422, "Ответы не совпадают со сценами этой попытки.")
    for row in attempt.scenes:
        answer = by_scene[row.scene_id]
        parts = {part["id"] for part in row.scene.body["parts"]}
        if not answer.skipped and answer.evidence not in parts:
            raise HTTPException(422, "Такого основания нет в сцене.")

    if attempt.submitted_at:  # a repeated request: return the saved result, never score twice
        if all(_same_answer(row, by_scene[row.scene_id]) for row in attempt.scenes):
            return attempt
        raise HTTPException(409, "Эта попытка уже отправлена с другими ответами.")

    for row in attempt.scenes:
        answer = by_scene[row.scene_id]
        row.skipped = answer.skipped
        row.decision = answer.decision
        row.evidence = answer.evidence
        row.confidence = answer.confidence
        row.is_correct = scoring.score_scene(
            row.scene.answer_key,
            skipped=answer.skipped,
            decision=answer.decision,
            evidence=answer.evidence,
        )
    submission_no = db.scalar(submission_seq)  # read first: the table requires both or neither
    attempt.submission_no = submission_no
    attempt.submitted_at = datetime.now(UTC)
    attempt.scoring_version = scoring.SCORING_VERSION

    # Practice gives feedback only. The diagnostic and the recheck are assessments.
    if attempt.kind != "practice":
        _update_profile(db, attempt)
    db.commit()
    return attempt


def _tally(attempt: Attempt) -> dict[str, scoring.Evidence]:
    return scoring.tally((row.scene.skill_id, row.is_correct) for row in attempt.scenes)


def _update_profile(db: Session, attempt: Attempt) -> None:
    for skill_id, evidence in _tally(attempt).items():
        if not scoring.qualifies(evidence):
            continue  # R3: too few answers never replace an earlier result
        db.merge(
            SkillEvidence(
                user_id=attempt.user_id,
                skill_id=skill_id,
                attempt_id=attempt.id,
                correct=evidence.correct,
                scored=evidence.scored,
                evidence_at=attempt.submitted_at,
            )
        )


def complete_activity(db: Session, user: User, activity_id: str) -> None:
    _lock_user(db, user)
    activity = published_activity(db, activity_id)
    key = (user.id, activity.id, activity.version)
    if db.get(Completion, key) is None:
        db.add(
            Completion(user_id=user.id, activity_id=activity.id, activity_version=activity.version)
        )
    db.commit()


def summary(attempt: Attempt) -> AttemptOut:
    skills = _tally(attempt)
    return AttemptOut(
        id=attempt.id,
        kind=attempt.kind,
        activity_id=attempt.activity_id,
        created_at=attempt.created_at,
        submitted_at=attempt.submitted_at,
        correct=sum(e.correct for e in skills.values()),
        scored=sum(e.scored for e in skills.values()),
        skills=[
            SkillScore(skill_id=skill, correct=e.correct, scored=e.scored)
            for skill, e in sorted(skills.items())
        ],
    )


def _scene_out(row: AttemptScene, submitted: bool) -> SceneOut:
    key = row.scene.answer_key
    result = SceneResult(
        decision=row.decision,
        evidence=row.evidence,
        confidence=row.confidence,
        skipped=row.skipped,
        is_correct=row.is_correct,
        blind_spot=scoring.is_blind_spot(row.confidence, row.is_correct),
        correct_decision=key["decision"],
        correct_evidence=key["evidence"],
        explanation=key["explanation"],
        check_tip=key["check_tip"],
    )
    return SceneOut(
        id=row.scene_id,
        skill_id=row.scene.skill_id,
        body=row.scene.body,
        result=result if submitted else None,
    )


def detail(attempt: Attempt) -> AttemptDetail:
    submitted = attempt.submitted_at is not None
    return AttemptDetail(
        **summary(attempt).model_dump(),
        scenes=[_scene_out(row, submitted) for row in attempt.scenes],
    )
