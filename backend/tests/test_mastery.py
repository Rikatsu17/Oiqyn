from dataclasses import replace

import pytest

from app.bkt_check import run
from app.domain.mastery import BKT, SceneAnswer, after_practice, trace


def answers(marks: str, prefix="d"):
    values = {"1": True, "0": False, "-": None}
    return [SceneAnswer(f"{prefix}{i}", values[mark]) for i, mark in enumerate(marks)]


def diagnostic(marks: str):
    return trace([("diagnostic", answers(marks))])


@pytest.mark.parametrize(
    "marks, percent", [("11", 96), ("10", 40), ("01", 40), ("1-", 79), ("0-", 11), ("00", 2)]
)
def test_values_from_the_concept(marks, percent):
    [step] = diagnostic(marks)
    assert round(step.probability * 100) == percent


def test_skipped_scenes_give_no_estimate():
    assert diagnostic("--") == []


def test_only_practice_adds_the_chance_to_learn():
    steps = trace([("diagnostic", answers("00")), ("practice", answers("11", "p"))])
    # Two misses and two hits cancel out, so the prior returns before the learning step.
    assert steps[1].probability == pytest.approx(after_practice(BKT.prior))


def test_a_repeated_scene_is_not_new_evidence():
    first = ("recheck", answers("00"))
    assert trace([first, ("recheck", answers("11"))]) == trace([first])
    # Skipping still shows the feedback, so the next answer is not independent either.
    assert trace([("recheck", answers("--")), ("recheck", answers("11"))]) == []


def test_parameter_check_covers_every_diagnostic_result():
    result = run()
    assert result["cases"] == 81
    [default] = [v for v in result["variants"] if replace(v["config"], version=BKT.version) == BKT]
    assert default["changed"] == 0
