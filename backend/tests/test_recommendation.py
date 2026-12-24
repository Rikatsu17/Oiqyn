"""Cases from docs/07-recommendation-design.md, sections 7, 8 and 10."""

from dataclasses import replace

import pytest

from app.domain.recommendation import ActivityInfo, baseline, recommend
from app.domain.scoring import Evidence

ACTIVITIES = [
    ActivityInfo("A01", 1, "S01", 1, (), 1),
    ActivityInfo("A02", 1, "S02", 1, (), 2),
    ActivityInfo("A03", 1, "S03", 1, ("S01",), 3),
    ActivityInfo("A04", 1, "S04", 2, (), 4),
    ActivityInfo("A05", 1, "S03", 2, ("S01",), 5),
    ActivityInfo("A06", 1, "S02", 2, (), 6),
]


def profile(**results):
    """profile(S01="2/2") leaves the other skills unknown."""
    full = dict.fromkeys(["S01", "S02", "S03", "S04"])
    for skill, value in results.items():
        full[skill] = Evidence(*map(int, value.split("/")))
    return full


EXAMPLE = profile(S01="2/2", S02="1/2", S03="0/2", S04="1/2")


def test_worked_example():
    decision = recommend(EXAMPLE, ACTIVITIES)
    scores = {c.activity.id: c.score for c in decision.candidates}
    assert scores == {"A02": 30, "A03": 100, "A04": 50, "A05": 80, "A06": 50}
    assert decision.chosen.activity.id == "A03"
    assert decision.excluded == {"A01": "target_already_met"}
    assert baseline(EXAMPLE, ACTIVITIES).chosen.activity.id == "A02"


def test_new_evidence_changes_the_choice_and_order_breaks_the_tie():
    after = EXAMPLE | {"S03": Evidence(2, 2)}
    assert recommend(after, ACTIVITIES).chosen.activity.id == "A04"


def test_completed_activity_becomes_a_review():
    decision = recommend(EXAMPLE, ACTIVITIES, frozenset({"A03"}))
    assert decision.chosen.activity.id == "A03"
    assert decision.chosen.score == 90
    assert decision.chosen.is_review


@pytest.mark.parametrize("prerequisite", [None, Evidence(1, 2)])
def test_prerequisite_must_be_met(prerequisite):
    decision = recommend(EXAMPLE | {"S01": prerequisite}, ACTIVITIES)
    assert all(c.activity.skill_id != "S03" for c in decision.candidates)


def test_every_prerequisite_is_checked():
    strict = [replace(ACTIVITIES[2], prerequisites=("S01", "S02"))]
    decision = recommend(EXAMPLE, strict)
    assert decision.status == "NO_ELIGIBLE_CONTENT"
    assert decision.blockers == ("S02",)


@pytest.mark.parametrize(
    "case, status",
    [
        (profile(), "ASSESSMENT_REQUIRED"),
        (profile(S01="2/2"), "ASSESSMENT_REQUIRED"),
        (profile(S01="2/2", S02="2/2", S03="2/2", S04="2/2"), "TARGETS_MET"),
        (profile(S02="2/2", S03="0/2", S04="2/2"), "NO_ELIGIBLE_CONTENT"),
    ],
)
def test_empty_states(case, status):
    decision = recommend(case, ACTIVITIES)
    assert (decision.status, decision.chosen) == (status, None)


def test_gap_and_unknown_are_both_reported():
    decision = recommend(profile(S02="2/2", S03="0/2", S04="2/2"), ACTIVITIES)
    assert (decision.gaps, decision.unknown, decision.blockers) == (("S03",), ("S01",), ("S01",))


def test_unpublished_activity_is_never_chosen():
    hidden = [replace(a, published=a.id != "A03") for a in ACTIVITIES]
    decision = recommend(EXAMPLE, hidden)
    assert decision.chosen.activity.id == "A05"
    assert decision.excluded["A03"] == "not_published"


def test_input_order_does_not_matter():
    assert recommend(EXAMPLE, ACTIVITIES[::-1]).candidates == (
        recommend(EXAMPLE, ACTIVITIES).candidates
    )


def test_empty_profile_is_an_error_not_a_success():
    with pytest.raises(ValueError):
        recommend({}, ACTIVITIES)
