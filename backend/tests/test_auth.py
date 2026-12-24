from fastapi.testclient import TestClient
from sqlalchemy import select

from app.main import app
from app.models import User, UserSession
from app.security import COOKIE
from tests.conftest import PASSWORD, Learner


def test_register_sign_out_and_sign_in(learner):
    assert learner.http.get("/api/auth/me").json()["email"] == "aida@example.com"
    old_cookie = learner.http.cookies[COOKIE]
    assert learner.http.post("/api/auth/logout").status_code == 204

    # The old cookie stops working on the server, not only in the browser.
    stolen = TestClient(app, cookies={COOKIE: old_cookie})
    assert stolen.get("/api/profile").status_code == 401

    data = {"email": "AIDA@example.com", "password": PASSWORD}
    assert learner.http.post("/api/auth/login", json=data).status_code == 200
    assert learner.http.get("/api/profile").status_code == 200


def test_clear_errors(learner):
    http = TestClient(app)
    account = {"email": "Aida@Example.com", "name": "А", "password": PASSWORD}
    assert http.post("/api/auth/register", json=account).status_code == 409

    empty = http.post("/api/auth/register", json={"email": "", "name": " ", "password": "123"})
    assert empty.status_code == 422
    assert set(empty.json()["fields"]) == {"email", "name", "password"}

    for email in ("aida@example.com", "nobody@example.com"):
        wrong = http.post("/api/auth/login", json={"email": email, "password": "wrong"})
        assert wrong.status_code == 401
        assert wrong.json()["detail"] == "Почта или пароль не подходят."


def test_invalid_request_does_not_repeat_the_password():
    data = {"email": "not-an-email", "name": "А", "password": "my-secret-password"}
    response = TestClient(app).post("/api/auth/register", json=data)
    assert "my-secret-password" not in response.text


def test_nobody_can_register_as_admin():
    data = {"email": "eve@example.com", "name": "Eve", "password": PASSWORD, "role": "admin"}
    assert TestClient(app).post("/api/auth/register", json=data).status_code == 422


def test_stored_credentials(learner, other, db):
    hashes = db.scalars(select(User.password_hash)).all()
    assert len(set(hashes)) == 2  # same password, different salt
    assert all(h.startswith("$argon2id$v=19$m=19456,t=2,p=1$") for h in hashes)
    tokens = db.scalars(select(UserSession.token_hash)).all()
    assert learner.http.cookies[COOKIE] not in tokens


def test_records_are_private(learner, other):
    attempt = learner.start()
    url = f"/api/attempts/{attempt['id']}"
    assert other.http.get(url).status_code == 404
    assert other.submit(attempt, []).status_code == 404
    learner.take("11")
    assert other.http.get("/api/attempts").json() == []
    assert other.profile()["S01"]["status"] == "unknown"


def test_sign_in_is_required():
    http = TestClient(app)
    for path in ("profile", "recommendation", "activities", "activities/A01", "attempts"):
        assert http.get(f"/api/{path}").status_code == 401, path


def test_two_people_can_be_signed_in():
    first, second = Learner("a@example.com"), Learner("b@example.com")
    assert first.http.get("/api/auth/me").json()["email"] == "a@example.com"
    assert second.http.get("/api/auth/me").json()["email"] == "b@example.com"
