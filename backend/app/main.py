from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.routers import auth, learning

app = FastAPI(title="Oiqyn API", version="0.1.0")
app.include_router(auth.router)
app.include_router(learning.router)


FIELD_MESSAGES = {
    "email": "Проверь адрес почты.",
    "name": "Напиши имя, до 80 символов.",
    "password": "Нужен пароль от 8 до 128 символов.",
}


@app.exception_handler(RequestValidationError)
async def invalid_request(_: Request, error: RequestValidationError) -> JSONResponse:
    """Name the wrong fields. The default handler would send the typed password back."""
    names = {str(e["loc"][1]) for e in error.errors() if len(e["loc"]) > 1}
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Проверь заполненные данные.",
            "fields": {name: FIELD_MESSAGES.get(name, "Неверное значение.") for name in names},
        },
    )


@app.get("/api/health", tags=["service"])
def health() -> dict[str, str]:
    return {"status": "ok"}
