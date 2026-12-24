import copy
import json
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest
from sqlalchemy import func, select

from app.models import Attempt, AttemptScene, RecommendationDecision, SkillEvidence
from app.seed import check, read, seed
from app.services import attempts as service
from tests.conftest import answers_for

GAPS = {"S01": "11", "S02": "10", "S03": "00", "S04": "11"}


def test_full_journey(learner):
    assert learner.recommendation()["status"] == "ASSESSMENT_REQUIRED"

    result = learner.take(GAPS)
    assert (result["correct"], result["scored"]) == (5, 8)
    profile = learner.profile()
    assert [profile[s]["status"] for s in sorted(profile)] == [
        "met", "needs_practice", "needs_practice", "met",
    ]  # fmt: skip

    advice = learner.recommendation()
    assert advice["activity"]["id"] == "A03"
    assert "0 из 2" in advice["explanation"] and "Сообщения и просьбы" in advice["explanation"]

    # Reading a lesson and practising do not change the profile. The recheck does.
    assert learner.http.post("/api/activities/A03/complete").status_code == 204
    assert learner.http.get("/api/activities/A03").json()["completed"] is True
    learner.take("11", "practice", "A03")
    assert learner.profile()["S03"]["status"] == "needs_practice"
    assert learner.recommendation()["is_review"] is True

    learner.take("11", "recheck", "A03")
    assert learner.profile()["S03"]["status"] == "met"
    assert learner.recommendation()["activity"]["skill_id"] == "S02"
    kinds = [a["kind"] for a in learner.http.get("/api/attempts").json()]
    assert kinds == ["recheck", "practice", "diagnostic"]


def test_mastery_follows_the_attempts_without_changing_the_rules(learner):
    assert learner.profile()["S03"]["mastery"] is None
    learner.take(GAPS)
    advice = learner.recommendation()
    learner.take("11", "practice", "A03")
    learner.take("11", "practice", "A03")  # the same scenes again add nothing
    assert learner.recommendation() == advice
    assert learner.profile()["S03"]["status"] == "needs_practice"
    learner.take("11", "recheck", "A03")

    mastery = learner.profile()["S03"]["mastery"]
    steps = [(s["kind"], round(s["probability"] * 100)) for s in mastery["steps"]]
    assert steps == [("diagnostic", 2), ("practice", 49), ("recheck", 97)]
    assert mastery["model_version"] == "bkt-v0.1"


def test_diagnostic_covers_every_skill_without_leaking_answers(learner):
    attempt = learner.start()
    assert sorted(s["skill_id"] for s in attempt["scenes"]) == sorted(
        ["S01", "S02", "S03", "S04"] * 2
    )
    text = json.dumps(attempt)
    for secret in ("explanation", "check_tip", "correct_", "reliable", "flawed"):
        assert secret not in text
    assert all(s["result"] is None for s in attempt["scenes"])


def test_all_skipped_is_not_a_zero(learner):
    result = learner.take("--")
    assert (result["scored"], result["skills"]) == (0, [])
    assert all(s["status"] == "unknown" for s in learner.profile().values())
    assert all(s["result"]["is_correct"] is None for s in result["scenes"])


def test_incomplete_later_attempt_keeps_the_earlier_result(learner):
    learner.take("11")
    learner.take({"S01": "0-", "S02": "00", "S03": "11", "S04": "11"})
    profile = learner.profile()
    assert (profile["S01"]["status"], profile["S01"]["scored"]) == ("met", 2)
    assert profile["S02"]["status"] == "needs_practice"


def test_blind_spots_are_on_the_map(learner):
    attempt = learner.start()
    learner.submit(attempt, answers_for(attempt, GAPS, confidence="sure"))
    spots = {k: sum(x["blind_spot"] for x in s["scenes"]) for k, s in learner.profile().items()}
    assert spots == {"S01": 0, "S02": 1, "S03": 2, "S04": 0}


def test_invalid_answers_save_nothing(learner, db):
    attempt = learner.start()
    good = answers_for(attempt, "11")
    unknown_scene = [{**good[0], "scene_id": str(uuid4())}, *good[1:]]
    unknown_evidence = [{**good[0], "evidence": "nothing"}, *good[1:]]
    no_confidence = [{**good[0], "confidence": None}, *good[1:]]
    for bad in (unknown_scene, unknown_evidence, no_confidence, good[1:], good + good[:1]):
        assert learner.submit(attempt, bad).status_code == 422
    assert db.scalar(select(func.count()).where(AttemptScene.decision.is_not(None))) == 0
    assert db.scalar(select(func.count()).select_from(SkillEvidence)) == 0
    assert learner.submit(attempt, good).status_code == 200


def test_repeated_submission_is_saved_once(learner, db):
    attempt = learner.start()
    answers = answers_for(attempt, "11")
    with ThreadPoolExecutor(4) as pool:
        responses = list(pool.map(lambda _: learner.submit(attempt, answers), range(4)))
    assert [r.status_code for r in responses] == [200] * 4
    assert len({r.text for r in responses}) == 1
    assert len(learner.http.get("/api/attempts").json()) == 1

    changed = answers_for(attempt, "00")
    assert learner.submit(attempt, changed).status_code == 409
    assert learner.profile()["S01"]["status"] == "met"


def test_failure_while_saving_leaves_nothing(learner, db, monkeypatch):
    attempt = learner.start()

    def broken(*_):
        raise RuntimeError("database failure")

    monkeypatch.setattr(service, "_update_profile", broken)
    with pytest.raises(RuntimeError):
        learner.submit(attempt, answers_for(attempt, "11"))
    assert db.scalar(select(Attempt.submitted_at)) is None
    assert db.scalar(select(func.count()).where(AttemptScene.decision.is_not(None))) == 0


def test_starting_twice_returns_the_same_attempt(learner):
    with ThreadPoolExecutor(4) as pool:
        ids = {a["id"] for a in pool.map(lambda _: learner.start(), range(4))}
    assert len(ids) == 1
    first = learner.take("11")
    assert learner.start()["id"] != first["id"]


def test_recheck_opens_after_practice_and_uses_other_scenes(learner):
    recheck = {"kind": "recheck", "activity_id": "A01"}
    assert learner.http.post("/api/attempts", json=recheck).status_code == 409
    used = {s["id"] for s in learner.take("11")["scenes"]}
    used |= {s["id"] for s in learner.take("11", "practice", "A01")["scenes"]}
    assert used.isdisjoint(s["id"] for s in learner.start("recheck", "A01")["scenes"])


def test_recommendation_is_stable_and_recorded_once(learner, db):
    learner.take(GAPS)
    assert learner.recommendation() == learner.recommendation()
    [record] = db.scalars(select(RecommendationDecision)).all()
    assert record.config_version == "recommendation-v0.1"
    assert record.trace["excluded"]["A01"] == "target_already_met"
    assert record.trace["input"]["profile"]["S03"]["correct"] == 0


def test_changed_scene_becomes_a_new_version(learner, db):
    started = learner.start()
    scenes = copy.deepcopy(read("scenes.json"))
    for scene in scenes:
        if scene["key"] == "S01-diagnostic-reliable":
            scene["evidence"] = ["lock"]
    old_answers = answers_for(started, "11")
    seed(db, scenes=scenes)

    # The attempt that was already open keeps the version and the key it started with.
    result = learner.submit(started, old_answers).json()
    assert result["correct"] == 8
    new_ids = {s["id"] for s in learner.start()["scenes"]}
    assert len(new_ids - {s["id"] for s in started["scenes"]}) == 1
    assert learner.http.get(f"/api/attempts/{started['id']}").json()["correct"] == 8


def test_content_check_rejects_mistakes():
    catalogue, scenes = read("catalogue.json"), read("scenes.json")
    check(catalogue, scenes)
    assert len(scenes) == 24

    with pytest.raises(ValueError, match="pair"):
        check(catalogue, scenes[1:])
    broken = copy.deepcopy(scenes)
    broken[0]["evidence"] = ["missing"]
    with pytest.raises(ValueError, match="evidence"):
        check(catalogue, broken)
    looped = copy.deepcopy(catalogue)
    looped["activities"][0]["prerequisites"] = ["S03"]
    with pytest.raises(ValueError, match="cycle"):
        check(looped, scenes)
