"""Load skills, activities and scenes from app/content into the database.

Safe to run many times. Unchanged content is left alone. Changed content becomes a new
version and the old one is archived, so past attempts keep the wording and the key they used.

    python -m app.seed
"""

import json
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.models import Activity, Scene, Skill

CONTENT = Path(__file__).parent / "content"
KEY_FIELDS = ("decision", "evidence", "explanation", "check_tip")
META_FIELDS = ("key", "position")
DECISION_FOR = {"reliable": "use", "flawed": "reject"}


def read(name: str) -> Any:
    return json.loads((CONTENT / name).read_text(encoding="utf-8"))


def check(catalogue: dict, scenes: list[dict]) -> None:
    """Refuse content that would give wrong scores or impossible recommendations."""
    skill_ids = {s["id"] for s in catalogue["skills"]}
    needs: dict[str, set[str]] = {s: set() for s in skill_ids}
    for activity in catalogue["activities"]:
        used = {activity["skill_id"], *activity["prerequisites"]}
        if not used <= skill_ids:
            raise ValueError(f"{activity['id']}: unknown skill")
        needs[activity["skill_id"]] |= set(activity["prerequisites"])
    done: set[str] = set()
    while len(done) < len(needs):
        ready = {s for s in needs.keys() - done if needs[s] <= done}
        if not ready:
            raise ValueError("Prerequisites form a cycle")
        done |= ready

    variants: dict[str, set[str]] = {}
    for scene in scenes:
        skill_id, stage, variant = scene["key"].split("-")
        if skill_id not in skill_ids:
            raise ValueError(f"{scene['key']}: unknown skill")
        if scene["decision"] != DECISION_FOR[variant]:
            raise ValueError(f"{scene['key']}: the decision does not match the variant")
        parts = [part["id"] for part in scene["parts"]]
        if len(parts) != len(set(parts)):
            raise ValueError(f"{scene['key']}: repeated part id")
        if not scene["evidence"] or not set(scene["evidence"]) <= set(parts):
            raise ValueError(f"{scene['key']}: evidence must name parts of the scene")
        variants.setdefault(f"{skill_id}-{stage}", set()).add(variant)
    for pair, found in variants.items():
        if found != set(DECISION_FOR):
            raise ValueError(f"{pair}: a pair needs a reliable and a flawed scene")


def _seed_scene(db: Session, scene: dict) -> None:
    skill_id, stage, variant = scene["key"].split("-")
    answer_key = {name: scene[name] for name in KEY_FIELDS}
    body = {k: v for k, v in scene.items() if k not in KEY_FIELDS + META_FIELDS}

    latest = db.scalar(
        select(Scene).where(Scene.scene_key == scene["key"]).order_by(Scene.version.desc()).limit(1)
    )
    if latest and latest.body == body and latest.answer_key == answer_key:
        latest.position = scene["position"]
        return
    if latest:
        latest.status = "archived"
        db.flush()  # only one version may be published at a time
    db.add(
        Scene(
            scene_key=scene["key"],
            version=latest.version + 1 if latest else 1,
            pair_key=f"{skill_id}-{stage}",
            skill_id=skill_id,
            stage=stage,
            variant=variant,
            position=scene["position"],
            status="published",
            body=body,
            answer_key=answer_key,
        )
    )


def _seed_activity(db: Session, data: dict) -> None:
    latest = db.scalar(
        select(Activity).where(Activity.id == data["id"]).order_by(Activity.version.desc()).limit(1)
    )
    if latest and all(getattr(latest, name) == value for name, value in data.items()):
        return
    if latest:
        latest.status = "archived"
    db.add(Activity(**data, version=latest.version + 1 if latest else 1, status="published"))


def seed(db: Session, catalogue: dict | None = None, scenes: list[dict] | None = None) -> None:
    catalogue = catalogue or read("catalogue.json")
    scenes = scenes or read("scenes.json")
    check(catalogue, scenes)
    for position, skill in enumerate(catalogue["skills"]):
        db.merge(Skill(**skill, position=position))
    db.flush()
    for activity in catalogue["activities"]:
        _seed_activity(db, activity)
    for scene in scenes:
        _seed_scene(db, scene)
    db.commit()


if __name__ == "__main__":
    with SessionLocal() as session:
        seed(session)
    print("Content is up to date.")
