from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

_DEFAULT_UPLOAD_DIR = str((Path(__file__).resolve().parents[3] / "backend" / "uploads").resolve())


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    gemini_api_key: str = ""
    database_url: str = "postgresql://studyos:123@localhost:5439/studyos"
    internal_service_key: str = "studyos-internal-dev-key"
    default_model: str = "gemini-3.5-flash-lite"
    embedding_model: str = "gemini-embedding-2"
    allowed_upload_dir: str = _DEFAULT_UPLOAD_DIR
    gemini_timeout_ms: int = 60000
    gemini_max_retries: int = 2
    gemini_retry_delay_seconds: float = 1.0
    file_poll_interval_seconds: float = 2.0
    file_processing_timeout_seconds: float = 120.0
    embedding_concurrency: int = 4


settings = Settings()
