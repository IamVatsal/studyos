from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    gemini_api_key: str = ""
    database_url: str = "postgresql://studyos:studyos_dev_password@localhost:5432/studyos"
    internal_service_key: str = "studyos-internal-dev-key"
    default_model: str = "gemini-2.5-pro"
    embedding_model: str = "text-embedding-004"


settings = Settings()
