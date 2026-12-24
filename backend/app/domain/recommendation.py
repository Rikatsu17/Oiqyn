"""Choosing the next activity. Pure functions, specified in docs/07-recommendation-design.md.

`recommend` is the 70/20/10 method. `baseline` is the fixed order it is compared with.
Both use the same eligibility rules, so they can only differ in ranking.
"""

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from fractions import Fraction

from app.domain.scoring import MET, NEEDS_PRACTICE, TARGET, UNKNOWN, Evidence, skill_status

CONFIG_VERSION = "recommendation-v0.1"
DIFFICULTY_BOUNDARY = Fraction(35, 100)

RECOMMENDED = "RECOMMENDED"
ASSESSMENT_REQUIRED = "ASSESSMENT_REQUIRED"
NO_ELIGIBLE_CONTENT = "NO_ELIGIBLE_CONTENT"
TARGETS_MET = "TARGETS_MET"


@dataclass(frozen=True)
class ActivityInfo:
    id: str
    version: int
    skill_id: str
    difficulty: int
    prerequisites: tuple[str, ...]
    baseline_order: int
    published: bool = True


@dataclass(frozen=True)
class Candidate:
    activity: ActivityInfo
    score: Fraction
    difficulty_match: bool
    is_review: bool


@dataclass(frozen=True)
class Decision:
    status: str
    chosen: Candidate | None = None
    candidates: tuple[Candidate, ...] = ()
    excluded: Mapping[str, str] = field(default_factory=dict)  # activity id -> reason
    gaps: tuple[str, ...] = ()
    unknown: tuple[str, ...] = ()
    blockers: tuple[str, ...] = ()  # prerequisite skills that stop every candidate


Profile = Mapping[str, Evidence | None]


def _exclusion(activity: ActivityInfo, statuses: Mapping[str, str]) -> str | None:
    if not activity.published:
        return "not_published"
    if statuses[activity.skill_id] == UNKNOWN:
        return "target_unknown"
    if statuses[activity.skill_id] == MET:
        return "target_already_met"
    if any(statuses[skill] != MET for skill in activity.prerequisites):
        return "prerequisite_not_met"
    return None


def _candidate(activity: ActivityInfo, evidence: Evidence, completed: bool) -> Candidate:
    preferred = 1 if evidence.score < DIFFICULTY_BOUNDARY else 2
    gap = (TARGET - evidence.score) / TARGET
    match = activity.difficulty == preferred
    score = 70 * gap + 20 * match + 10 * (not completed)
    return Candidate(activity, score, match, is_review=completed)


def _decide(
    profile: Profile,
    activities: Sequence[ActivityInfo],
    completed: frozenset[str],
    sort_key: Callable[[Candidate], tuple],
) -> Decision:
    if not profile:
        raise ValueError("The profile must list every skill, including unknown ones")
    statuses = {skill: skill_status(evidence) for skill, evidence in profile.items()}

    excluded: dict[str, str] = {}
    candidates: list[Candidate] = []
    blockers: set[str] = set()
    for activity in activities:
        reason = _exclusion(activity, statuses)
        if reason:
            excluded[activity.id] = reason
            if reason == "prerequisite_not_met":
                blockers |= {s for s in activity.prerequisites if statuses[s] != MET}
        else:
            evidence = profile[activity.skill_id]
            candidates.append(_candidate(activity, evidence, activity.id in completed))
    candidates.sort(key=sort_key)

    gaps = tuple(sorted(s for s, status in statuses.items() if status == NEEDS_PRACTICE))
    unknown = tuple(sorted(s for s, status in statuses.items() if status == UNKNOWN))
    if candidates:
        status = RECOMMENDED
    elif gaps:
        status = NO_ELIGIBLE_CONTENT
    elif unknown:
        status = ASSESSMENT_REQUIRED
    else:
        status = TARGETS_MET
    return Decision(
        status=status,
        chosen=candidates[0] if candidates else None,
        candidates=tuple(candidates),
        excluded=excluded,
        gaps=gaps,
        unknown=unknown,
        blockers=tuple(sorted(blockers)),
    )


def recommend(
    profile: Profile, activities: Sequence[ActivityInfo], completed: frozenset[str] = frozenset()
) -> Decision:
    """Highest score first; ties go to the baseline order, then to the activity id."""
    return _decide(
        profile,
        activities,
        completed,
        lambda c: (-c.score, c.activity.baseline_order, c.activity.id),
    )


def baseline(
    profile: Profile, activities: Sequence[ActivityInfo], completed: frozenset[str] = frozenset()
) -> Decision:
    return _decide(
        profile, activities, completed, lambda c: (c.activity.baseline_order, c.activity.id)
    )
