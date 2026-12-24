import pytest

from app.domain.scoring import Evidence, is_blind_spot, score_scene, skill_status, tally

KEY = {"decision": "use", "evidence": ["url", "button"]}


@pytest.mark.parametrize(
    "decision, evidence, expected",
    [
        ("use", "url", True),
        ("use", "button", True),
        ("use", "logo", False),  # right decision for the wrong reason
        ("reject", "url", False),
    ],
)
def test_scene_needs_decision_and_evidence(decision, evidence, expected):
    assert score_scene(KEY, skipped=False, decision=decision, evidence=evidence) is expected


def test_skipped_scene_is_not_wrong():
    assert score_scene(KEY, skipped=True, decision=None, evidence=None) is None
    assert tally([("S01", None), ("S01", True), ("S02", None)]) == {"S01": Evidence(1, 1)}


@pytest.mark.parametrize(
    "evidence, status",
    [
        (None, "unknown"),
        (Evidence(1, 1), "unknown"),
        (Evidence(0, 2), "needs_practice"),
        (Evidence(1, 2), "needs_practice"),
        (Evidence(7, 10), "met"),  # exactly 70%
        (Evidence(2, 2), "met"),
    ],
)
def test_status_boundaries(evidence, status):
    assert skill_status(evidence) == status


def test_blind_spot_is_a_sure_wrong_answer():
    assert is_blind_spot("sure", False)
    assert not is_blind_spot("likely", False)
    assert not is_blind_spot("sure", True)
    assert not is_blind_spot(None, None)
