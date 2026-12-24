from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Values come from environment variables or backend/.env (see .env.example)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://oiqyn:oiqyn@localhost:54329/oiqyn"
    session_days: int = 14
    # Must be true on any deployment that is reachable from the internet (HTTPS).
    cookie_secure: bool = False


settings = Settings()
