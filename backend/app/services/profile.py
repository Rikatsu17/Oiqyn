"""Reading the skill profile and turning it into an explained recommendation."""

import hashlib
import json
from itertools import groupby

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.domain import mastery, scoring
from app.domain import recommendation as rec
from app.models import (
    Activity,
    Attempt,
    AttemptScene,
    RecommendationDecision,
    Scene,
    Skill,
    SkillEvidence,
    User,
)
from app.schemas import MapScene, MasteryOut, MasteryStep, RecommendationOut, SkillOut
from app.services.catalogue import (
    activity_summary,
    all_skills,
    completed_ids,
    published_activities,
)


def _evidence_rows(db: Session, user: User) -> dict[str, SkillEvidence]:
    rows = db.scalars(select(SkillEvidence).where(SkillEvidence.user_id == user.id))
    return {row.skill_id: row for row in rows}


def _scenes_behind(db: Session, row: SkillEvidence) -> list[MapScene]:
    answered = db.scalars(
        select(AttemptScene)
        .join(Scene)
        .where(
            AttemptScene.attempt_id == row.attempt_id,
            Scene.skill_id == row.skill_id,
            AttemptScene.is_correct.is_not(None),
        )
        .options(joinedload(AttemptScene.scene))
        .order_by(AttemptScene.position)
    )
    return [
        MapScene(
            attempt_id=a.attempt_id,
            scene_id=a.scene_id,
            title=a.scene.body["title"],
            confidence=a.confidence,
            is_correct=a.is_correct,
            blind_spot=scoring.is_blind_spot(a.confidence, a.is_correct),
        )
        for a in answered
    ]


def _mastery(db: Session, user: User) -> dict[str, MasteryOut]:
    """Replay every saved answer. Nothing is stored, so new parameters need no migration."""
    rows = db.execute(
        select(
            Scene.skill_id,
            Attempt.submission_no,
            Attempt.kind,
            Scene.scene_key,
            AttemptScene.is_correct,
        )
        .join(AttemptScene, AttemptScene.scene_id == Scene.id)
        .join(Attempt, Attempt.id == AttemptScene.attempt_id)
        .where(Attempt.user_id == user.id, Attempt.submitted_at.is_not(None))
        .order_by(Scene.skill_id, Attempt.submission_no, AttemptScene.position)
    )
    result = {}
    for skill_id, skill_rows in groupby(rows, key=lambda r: r.skill_id):
        attempts = [
            (kind, [mastery.SceneAnswer(r.scene_key, r.is_correct) for r in group])
            for (_, kind), group in groupby(skill_rows, key=lambda r: (r.submission_no, r.kind))
        ]
        steps = mastery.trace(attempts)
        if steps:
            result[skill_id] = MasteryOut(
                model_version=mastery.BKT.version,
                start=mastery.BKT.prior,
                probability=steps[-1].probability,
                steps=[
                    MasteryStep(kind=s.kind, probability=s.probability, scenes=s.scenes)
                    for s in steps
                ],
            )
    return result


def get_profile(db: Session, user: User) -> list[SkillOut]:
    evidence = _evidence_rows(db, user)
    estimates = _mastery(db, user)
    result = []
    for skill in all_skills(db):
        row = evidence.get(skill.id)
        result.append(
            SkillOut(
                id=skill.id,
                title=skill.title,
                area=skill.area,
                description=skill.description,
                status=scoring.skill_status(row and scoring.Evidence(row.correct, row.scored)),
                correct=row and row.correct,
                scored=row and row.scored,
                evidence_at=row and row.evidence_at,
                scenes=_scenes_behind(db, row) if row else [],
                mastery=estimates.get(skill.id),
            )
        )
    return result


def _info(activity: Activity) -> rec.ActivityInfo:
    return rec.ActivityInfo(
        id=activity.id,
        version=activity.version,
        skill_id=activity.skill_id,
        difficulty=activity.difficulty,
        prerequisites=tuple(activity.prerequisites),
        baseline_order=activity.baseline_order,
    )


def _names(skills: dict[str, Skill], ids: tuple[str, ...]) -> str:
    return ", ".join(f"«{skills[i].title}»" for i in ids)


def explain(decision: rec.Decision, profile: rec.Profile, skills: dict[str, Skill]) -> str:
    """Fill a fixed template from the decision. Every sentence states a recorded fact."""
    if decision.status == rec.RECOMMENDED:
        chosen = decision.chosen
        evidence = profile[chosen.activity.skill_id]
        name = skills[chosen.activity.skill_id].title
        text = [
            f"В последней проверке навыка «{name}» засчитано {evidence.correct} из "
            f"{evidence.scored} сцен."
        ]
        if chosen.difficulty_match:
            text.append("Сложность занятия подходит к этому результату.")
        if chosen.activity.prerequisites:
            text.append(f"Нужная база уже есть: {_names(skills, chosen.activity.prerequisites)}.")
        text.append(
            "Занятие уже пройдено, поэтому это повторение."
            if chosen.is_review
            else "Для тебя это новое занятие."
        )
        return " ".join(text)
    if decision.status == rec.ASSESSMENT_REQUIRED:
        return (
            f"Пока мало данных по навыкам: {_names(skills, decision.unknown)}. "
            "Пройди диагностику, чтобы получить следующий шаг."
        )
    if decision.status == rec.NO_ELIGIBLE_CONTENT:
        text = f"Нужна практика: {_names(skills, decision.gaps)}, но подходящего занятия пока нет."
        if decision.blockers:
            text += f" Сначала нужно подтвердить: {_names(skills, decision.blockers)}."
        if decision.unknown:
            text += f" Мало данных: {_names(skills, decision.unknown)}. Пройди диагностику ещё раз."
        return text
    return "По всем проверенным навыкам цель достигнута. Это относится только к сценам из Oiqyn."


def _trace(decision: rec.Decision, snapshot: dict) -> dict:
    return {
        "input": snapshot,
        "candidates": [
            {
                "activity_id": c.activity.id,
                "score": str(c.score),  # exact fraction, for example "200/7"
                "difficulty_match": c.difficulty_match,
                "is_review": c.is_review,
            }
            for c in decision.candidates
        ],
        "excluded": dict(decision.excluded),
    }


def get_recommendation(db: Session, user: User) -> RecommendationOut:
    skills = {skill.id: skill for skill in all_skills(db)}
    rows = _evidence_rows(db, user)
    activities = published_activities(db)
    completed = completed_ids(db, user)

    profile = {
        skill_id: scoring.Evidence(rows[skill_id].correct, rows[skill_id].scored)
        if skill_id in rows
        else None
        for skill_id in skills
    }
    decision = rec.recommend(profile, [_info(a) for a in activities], completed)

    snapshot = {
        "scoring_version": scoring.SCORING_VERSION,
        "profile": {
            skill_id: {
                "correct": row.correct,
                "scored": row.scored,
                "attempt_id": str(row.attempt_id),
            }
            for skill_id, row in rows.items()
        },
        "completed": sorted(completed),
        "catalogue": [
            [a.id, a.version, a.skill_id, a.difficulty, a.prerequisites, a.baseline_order]
            for a in activities
        ],
    }
    text = json.dumps([rec.CONFIG_VERSION, snapshot], sort_keys=True)
    input_hash = hashlib.sha256(text.encode()).hexdigest()

    # Opening the page again with the same input does not add a second record.
    saved = db.scalar(
        select(RecommendationDecision)
        .where(RecommendationDecision.user_id == user.id)
        .order_by(RecommendationDecision.created_at.desc())
        .limit(1)
    )
    if saved is None or saved.input_hash != input_hash:
        saved = RecommendationDecision(
            user_id=user.id,
            config_version=rec.CONFIG_VERSION,
            status=decision.status,
            activity_id=decision.chosen and decision.chosen.activity.id,
            input_hash=input_hash,
            trace=_trace(decision, snapshot),
        )
        db.add(saved)
        db.commit()

    by_id = {a.id: a for a in activities}
    chosen = decision.chosen
    return RecommendationOut(
        decision_id=saved.id,
        status=decision.status,
        activity=activity_summary(by_id[chosen.activity.id], completed) if chosen else None,
        is_review=bool(chosen and chosen.is_review),
        explanation=explain(decision, profile, skills),
        gaps=list(decision.gaps),
        unknown=list(decision.unknown),
        blockers=list(decision.blockers),
    )
