"""Scoring rules. Pure functions: no database and no HTTP, so they are easy to test.

The rules follow docs/06-requirements.md (R1-R3). The one addition is the paired-scene rule:
a scene counts only when both the decision and the evidence behind it are right.
"""

from collections.abc import Iterable
from dataclasses import dataclass
from fractions import Fraction

SCORING_VERSION = "scoring-v0.2-scenes"
MIN_SCORED = 2
TARGET = Fraction(70, 100)

MET = "met"
NEEDS_PRACTICE = "needs_practice"
UNKNOWN = "unknown"


@dataclass(frozen=True)
class Evidence:
    correct: int
    scored: int

    @property
    def score(self) -> Fraction:
        return Fraction(self.correct, self.scored)


def score_scene(answer_key: dict, *, skipped: bool, decision: str | None, evidence: str | None):
    """True or False for an answered scene, None for a skipped one."""
    if skipped:
        return None
    return decision == answer_key["decision"] and evidence in answer_key["evidence"]


def tally(results: Iterable[tuple[str, bool | None]]) -> dict[str, Evidence]:
    """Count (skill_id, is_correct) pairs per skill. Skipped scenes are left out."""
    counts: dict[str, list[int]] = {}
    for skill_id, is_correct in results:
        if is_correct is None:
            continue
        entry = counts.setdefault(skill_id, [0, 0])
        entry[0] += is_correct
        entry[1] += 1
    return {skill: Evidence(correct, scored) for skill, (correct, scored) in counts.items()}


def qualifies(evidence: Evidence) -> bool:
    return evidence.scored >= MIN_SCORED


def skill_status(evidence: Evidence | None) -> str:
    if evidence is None or not qualifies(evidence):
        return UNKNOWN
    return MET if evidence.score >= TARGET else NEEDS_PRACTICE


def is_blind_spot(confidence: str | None, is_correct: bool | None) -> bool:
    """The learner was sure, and the scene did not count."""
    return confidence == "sure" and is_correct is False
