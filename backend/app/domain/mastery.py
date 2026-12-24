"""Bayesian Knowledge Tracing: how likely it is that the learner has a skill.

Pure functions. The model runs next to the 70% rule and does not change skill statuses or
recommendations. All parameters are the team's assumptions, not values learned from data.
"""

from collections.abc import Iterable
from dataclasses import dataclass


@dataclass(frozen=True)
class BktConfig:
    version: str
    prior: float  # chance of having the skill before any answers
    guess: float  # chance that a scene counts without the skill
    slip: float  # chance that a scene does not count despite the skill
    learn: float  # chance of learning the skill during one practice


# Changing any number needs a new version name.
BKT = BktConfig(version="bkt-v0.1", prior=0.40, guess=0.15, slip=0.15, learn=0.15)


@dataclass(frozen=True)
class SceneAnswer:
    scene_key: str
    is_correct: bool | None  # None: skipped


@dataclass(frozen=True)
class Step:
    """The estimate after one attempt."""

    kind: str
    probability: float
    scenes: int  # new scored scenes in this attempt


def after_scene(probability: float, is_correct: bool, config: BktConfig = BKT) -> float:
    """Bayes' rule for one scored scene."""
    if is_correct:
        known, unknown = 1 - config.slip, config.guess
    else:
        known, unknown = config.slip, 1 - config.guess
    has_skill = probability * known
    return has_skill / (has_skill + (1 - probability) * unknown)


def after_practice(probability: float, config: BktConfig = BKT) -> float:
    return probability + (1 - probability) * config.learn


def trace(
    attempts: Iterable[tuple[str, Iterable[SceneAnswer]]], config: BktConfig = BKT
) -> list[Step]:
    """Follow one skill through (kind, answers) pairs, oldest first.

    A scene counts once. The learner has already read its feedback, so a repeated answer
    shows memory and not skill. Skipped scenes give no evidence.
    """
    probability = config.prior
    seen: set[str] = set()
    steps: list[Step] = []
    for kind, answers in attempts:
        scored = 0
        for answer in answers:
            # Even a skipped scene shows its feedback afterwards.
            is_new = answer.scene_key not in seen
            seen.add(answer.scene_key)
            if is_new and answer.is_correct is not None:
                probability = after_scene(probability, answer.is_correct, config)
                scored += 1
        if not scored:
            continue
        if kind == "practice":
            probability = after_practice(probability, config)
        steps.append(Step(kind, probability, scored))
    return steps
