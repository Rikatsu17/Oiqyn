import hashlib
import secrets
from datetime import UTC, datetime, timedelta

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Cookie, Depends, HTTPException, Response
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.models import User, UserSession

COOKIE = "oiqyn_session"

# NFR-01: Argon2id, 19 MiB, two iterations, parallelism 1. The salt is random per password.
hasher = PasswordHasher(memory_cost=19 * 1024, time_cost=2, parallelism=1)
# Checked when the email is unknown, so both cases take about the same time.
_DUMMY_HASH = hasher.hash("no such account")


def hash_password(password: str) -> str:
    return hasher.hash(password)


def verify_password(password_hash: str | None, password: str) -> bool:
    try:
        hasher.verify(password_hash or _DUMMY_HASH, password)
    except VerifyMismatchError:
        return False
    return password_hash is not None


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def start_session(db: Session, user: User, response: Response) -> None:
    token = secrets.token_urlsafe(32)
    now = datetime.now(UTC)
    lifetime = timedelta(days=settings.session_days)
    db.execute(
        delete(UserSession).where(UserSession.user_id == user.id, UserSession.expires_at < now)
    )
    db.add(UserSession(token_hash=_token_hash(token), user_id=user.id, expires_at=now + lifetime))
    response.set_cookie(
        COOKIE,
        token,
        max_age=int(lifetime.total_seconds()),
        httponly=True,  # JavaScript cannot read it
        samesite="lax",  # not sent with POST requests from other sites
        secure=settings.cookie_secure,
    )


def end_session(db: Session, token: str | None, response: Response) -> None:
    if token:
        db.execute(delete(UserSession).where(UserSession.token_hash == _token_hash(token)))
    response.delete_cookie(COOKIE)


def current_user(
    db: Session = Depends(get_db), token: str | None = Cookie(default=None, alias=COOKIE)
) -> User:
    user = token and db.scalar(
        select(User)
        .join(UserSession, UserSession.user_id == User.id)
        .where(
            UserSession.token_hash == _token_hash(token),
            UserSession.expires_at > datetime.now(UTC),
        )
    )
    if not user:
        raise HTTPException(401, "Войди в аккаунт, чтобы продолжить.")
    return user
