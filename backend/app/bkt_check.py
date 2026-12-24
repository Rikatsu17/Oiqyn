"""Do other BKT parameters lead to other recommendations?

    python -m app.bkt_check

Takes all 81 possible diagnostic results (0, 1 or 2 counted scenes for each of four skills),
puts the BKT estimate into the 70/20/10 formula instead of the share of counted scenes, and
compares the chosen activity. Uses no database and no learner data.
"""

from dataclasses import dataclass, replace
from fractions import Fraction
from itertools import product

from app.domain.mastery import BKT, BktConfig, after_scene
from app.domain.recommendation import ActivityInfo, recommend
from app.domain.scoring import Evidence
from app.seed import read


@dataclass(frozen=True)
class MasteryEvidence(Evidence):
    mastery: Fraction

    @property
    def score(self) -> Fraction:
        return self.mastery


def estimate(correct: int, config: BktConfig) -> float:
    probability = config.prior
    for is_correct in [True] * correct + [False] * (2 - correct):
        probability = after_scene(probability, is_correct, config)
    return probability


def choose(profile: dict[str, Evidence], activities: list[ActivityInfo]) -> str:
    decision = recommend(profile, activities)
    return decision.chosen.activity.id if decision.chosen else decision.status


def with_mastery(correct: dict[str, int], config: BktConfig) -> dict[str, Evidence]:
    return {s: MasteryEvidence(c, 2, Fraction(estimate(c, config))) for s, c in correct.items()}


def run() -> dict:
    catalogue = read("catalogue.json")
    activities = [
        ActivityInfo(
            a["id"], 1, a["skill_id"], a["difficulty"], tuple(a["prerequisites"]),
            a["baseline_order"],
        )
        for a in catalogue["activities"]
    ]  # fmt: skip
    skills = [s["id"] for s in catalogue["skills"]]
    cases = [dict(zip(skills, c, strict=True)) for c in product(range(3), repeat=len(skills))]
    default = [choose(with_mastery(case, BKT), activities) for case in cases]
    rule = [choose({s: Evidence(c, 2) for s, c in case.items()}, activities) for case in cases]

    variants = []
    for prior, guess, slip in product((0.2, 0.4, 0.6), (0.05, 0.15, 0.30), (0.05, 0.15, 0.30)):
        config = replace(BKT, version="check", prior=prior, guess=guess, slip=slip)
        chosen = [choose(with_mastery(case, config), activities) for case in cases]
        variants.append(
            {
                "config": config,
                "estimates": [estimate(c, config) for c in range(3)],
                "changed": sum(a != b for a, b in zip(default, chosen, strict=True)),
            }
        )
    return {
        "cases": len(cases),
        "different_from_rule": sum(a != b for a, b in zip(default, rule, strict=True)),
        "variants": variants,
    }


def main() -> None:
    result = run()
    print(f"{BKT}\n{result['cases']} diagnostic results\n")
    print(f"Different choice from the 70% rule: {result['different_from_rule']}\n")
    print("prior guess slip |   0/2   1/2   2/2 | changed choices")
    for row in result["variants"]:
        c = row["config"]
        estimates = " ".join(f"{value:5.0%}" for value in row["estimates"])
        print(f"{c.prior:5.2f} {c.guess:5.2f} {c.slip:4.2f} | {estimates} | {row['changed']}")


if __name__ == "__main__":
    main()
