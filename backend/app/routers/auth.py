from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import User
from app.schemas import LoginIn, RegisterIn, UserOut
from app.security import (
    COOKIE,
    current_user,
    end_session,
    hash_password,
    start_session,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", status_code=201)
def register(data: RegisterIn, response: Response, db: Session = Depends(get_db)) -> UserOut:
    # The role is never read from the request, so nobody can register as an administrator.
    user = User(email=data.email, name=data.name, password_hash=hash_password(data.password))
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Аккаунт с такой почтой уже есть. Попробуй войти.") from None
    start_session(db, user, response)
    db.commit()
    return UserOut.model_validate(user)


@router.post("/login")
def login(data: LoginIn, response: Response, db: Session = Depends(get_db)) -> UserOut:
    user = db.scalar(select(User).where(User.email == data.email))
    if not verify_password(user and user.password_hash, data.password):
        raise HTTPException(401, "Почта или пароль не подходят.")
    start_session(db, user, response)
    db.commit()
    return UserOut.model_validate(user)


@router.post("/logout", status_code=204)
def logout(
    response: Response,
    db: Session = Depends(get_db),
    token: str | None = Cookie(default=None, alias=COOKIE),
) -> None:
    end_session(db, token, response)
    db.commit()


@router.get("/me")
def me(user: User = Depends(current_user)) -> UserOut:
    return UserOut.model_validate(user)
