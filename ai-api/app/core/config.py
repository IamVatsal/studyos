from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    gemini_api_key: str = ""
    database_url: str = "postgresql://studyos:studyos_dev_password@localhost:5439/studyos"
    internal_service_key: str = "studyos-internal-dev-key"
    default_model: str = "gemini-3.5-flash-lite"
    embedding_model: str = "gemini-embedding-2"
    gemini_timeout_ms: int = 60000        
    gemini_max_retries: int = 2
    gemini_retry_delay_seconds: float = 1.0
    file_poll_interval_seconds: float = 2.0
    file_processing_timeout_seconds: float = 120.0


settings = Settings()
