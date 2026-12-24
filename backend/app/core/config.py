from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BASE_DIR / ".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Realtime Chat MVP"
    api_v1_prefix: str = "/api"
    frontend_url: str = "http://localhost:5173"
    frontend_extra_urls: str = ""
    backend_url: str = "http://localhost:8000"
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/chat_app"
    redis_url: str = "redis://localhost:6379/0"
    secret_key: str = "change-me"
    access_token_expire_minutes: int = 60 * 24 * 7
    google_client_id: str = ""
    google_client_secret: str = ""
    google_redirect_uri: str = ""
    kakao_client_id: str = ""
    kakao_client_secret: str = ""
    kakao_redirect_uri: str = ""
    naver_client_id: str = ""
    naver_client_secret: str = ""
    naver_redirect_uri: str = ""
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_storage_bucket: str = "chat-uploads"
    upload_dir: str = "uploads"
    max_upload_size: int = 5 * 1024 * 1024
    allowed_image_extensions: str = ".png,.jpg,.jpeg,.gif,.webp"
    allowed_file_extensions: str = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.txt,.csv,.hwp,.hwpx"

    @property
    def allowed_image_extension_set(self) -> set[str]:
        return {extension.strip().lower() for extension in self.allowed_image_extensions.split(",") if extension.strip()}

    @property
    def allowed_file_extension_set(self) -> set[str]:
        return {extension.strip().lower() for extension in self.allowed_file_extensions.split(",") if extension.strip()}

    @property
    def allowed_frontend_origins(self) -> list[str]:
        origins = [self.frontend_url, *[item.strip() for item in self.frontend_extra_urls.split(",") if item.strip()]]
        return list(dict.fromkeys(origins))

    @property
    def resolved_google_redirect_uri(self) -> str:
        return self.google_redirect_uri or f"{self.backend_url}{self.api_v1_prefix}/auth/google/redirect"

    @property
    def resolved_kakao_redirect_uri(self) -> str:
        return self.kakao_redirect_uri or f"{self.backend_url}{self.api_v1_prefix}/auth/kakao/redirect"

    @property
    def resolved_naver_redirect_uri(self) -> str:
        return self.naver_redirect_uri or f"{self.backend_url}{self.api_v1_prefix}/auth/naver/redirect"


@lru_cache
def get_settings() -> Settings:
    return Settings()
