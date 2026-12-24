"""Tests use a separate PostgreSQL database that is rebuilt from the migrations.

Set TEST_DATABASE_URL to use another server. The database name must end with "_test".
"""

import os

os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+psycopg://oiqyn:oiqyn@localhost:54329/oiqyn_test"
)

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, make_url, select, text

from app.db import SessionLocal, engine
from app.main import app
from app.models import Scene
from app.seed import seed

PASSWORD = "correct horse battery"


@pytest.fixture(scope="session", autouse=True)
def database():
    url = make_url(os.environ["DATABASE_URL"])
    assert url.database.endswith("_test"), "Refusing to wipe a database that is not a test one"
    admin = create_engine(url.set(database="postgres"), isolation_level="AUTOCOMMIT")
    with admin.connect() as connection:
        connection.execute(text(f'DROP DATABASE IF EXISTS "{url.database}" WITH (FORCE)'))
        connection.execute(text(f'CREATE DATABASE "{url.database}"'))
    command.upgrade(Config("alembic.ini"), "head")
    yield
    engine.dispose()


@pytest.fixture(autouse=True)
def clean(database):
    with SessionLocal() as db:
        db.execute(text("TRUNCATE users, scenes, activities, skills CASCADE"))
        db.commit()
        seed(db)


@pytest.fixture
def db():
    with SessionLocal() as session:
        yield session


class Learner:
    """A signed-in browser with shortcuts for the learner journey."""

    def __init__(self, email: str):
        self.http = TestClient(app)
        self.email = email
        response = self.http.post(
            "/api/auth/register", json={"email": email, "name": "Тест", "password": PASSWORD}
        )
        assert response.status_code == 201, response.text

    def start(self, kind="diagnostic", activity_id=None) -> dict:
        response = self.http.post("/api/attempts", json={"kind": kind, "activity_id": activity_id})
        assert response.status_code == 200, response.text
        return response.json()

    def submit(self, attempt: dict, answers: list[dict]):
        return self.http.post(f"/api/attempts/{attempt['id']}/submit", json={"answers": answers})

    def take(self, plan: dict[str, str] | str, kind="diagnostic", activity_id=None) -> dict:
        """Answer by skill. "10" means first scene right, second wrong; "-" means skipped."""
        attempt = self.start(kind, activity_id)
        response = self.submit(attempt, answers_for(attempt, plan))
        assert response.status_code == 200, response.text
        return response.json()

    def profile(self) -> dict[str, dict]:
        return {s["id"]: s for s in self.http.get("/api/profile").json()}

    def recommendation(self) -> dict:
        return self.http.get("/api/recommendation").json()


def answers_for(attempt: dict, plan: dict[str, str] | str, confidence="likely") -> list[dict]:
    seen: dict[str, int] = {}
    answers = []
    with SessionLocal() as db:
        for item in attempt["scenes"]:
            skill = item["skill_id"]
            marks = plan if isinstance(plan, str) else plan[skill]
            mark = marks[seen.get(skill, 0)]
            seen[skill] = seen.get(skill, 0) + 1
            if mark == "-":
                answers.append({"scene_id": item["id"], "skipped": True})
                continue
            key = db.scalar(select(Scene).where(Scene.id == item["id"])).answer_key
            right = key["decision"]
            wrong = "reject" if right == "use" else "use"
            answers.append(
                {
                    "scene_id": item["id"],
                    "decision": right if mark == "1" else wrong,
                    "evidence": key["evidence"][0],
                    "confidence": confidence,
                }
            )
    return answers


@pytest.fixture
def learner() -> Learner:
    return Learner("aida@example.com")


@pytest.fixture
def other() -> Learner:
    return Learner("timur@example.com")
