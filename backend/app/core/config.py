from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(BASE_DIR / ".env", BASE_DIR / ".env.local"),
        env_file_encoding="utf-8", extra="ignore", hide_input_in_errors=True,
    )

    app_env: str = "development"
    render: bool = False
    app_name: str = "Realtime Chat MVP"
    api_v1_prefix: str = "/api"
    frontend_url: str = "http://localhost:5173"
    frontend_extra_urls: str = ""
    backend_url: str = "http://localhost:8000"
    database_url: str = "postgresql+psycopg://postgres@localhost:5432/chat_app"
    giphy_api_key: str = ""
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

    @model_validator(mode="after")
    def validate_deployment(self):
        self.frontend_url = self.frontend_url.strip().rstrip("/")
        self.backend_url = self.backend_url.strip().rstrip("/")
        production = self.render or self.app_env.lower() == "production"
        if production:
            required = ["frontend_url", "backend_url", "database_url", "secret_key",
                        "supabase_url", "supabase_service_role_key", "supabase_storage_bucket"]
            for provider in ("google", "kakao", "naver"):
                required.extend([f"{provider}_client_id", f"{provider}_client_secret"])
            missing = [key.upper() for key in required if not getattr(self, key).strip()
                       or (key != "supabase_storage_bucket" and key not in self.model_fields_set)]
            if missing:
                raise ValueError("Missing production settings: " + ", ".join(missing))
            if self.secret_key.strip() in {"change-me", "replace-with-a-random-local-secret"}:
                raise ValueError("Replace SECRET_KEY with a random production secret")
            if self.api_v1_prefix != "/api":
                raise ValueError("API_V1_PREFIX must be /api in production")
            for provider in ("google", "kakao", "naver"):
                expected = f"{self.backend_url}/api/auth/{provider}/redirect"
                if getattr(self, f"resolved_{provider}_redirect_uri") != expected:
                    raise ValueError(f"{provider.upper()}_REDIRECT_URI must equal {expected}")

        for origin in [self.backend_url, *self.allowed_frontend_origins]:
            url = urlsplit(origin)
            if (url.scheme not in {"http", "https"} or not url.hostname or url.username is not None
                    or url.path or url.query or url.fragment or "*" in origin):
                raise ValueError("Expected an HTTP(S) origin in FRONTEND_URL, FRONTEND_EXTRA_URLS or BACKEND_URL")
        if production:
            for key in ("frontend_url", "backend_url", "supabase_url"):
                url = urlsplit(getattr(self, key))
                if url.scheme != "https" or not url.hostname or url.hostname in {"localhost", "127.0.0.1", "::1"}:
                    raise ValueError(f"{key.upper()} must use a public HTTPS URL")
        return self

    @property
    def allowed_image_extension_set(self) -> set[str]:
        return {extension.strip().lower() for extension in self.allowed_image_extensions.split(",") if extension.strip()}

    @property
    def allowed_file_extension_set(self) -> set[str]:
        return {extension.strip().lower() for extension in self.allowed_file_extensions.split(",") if extension.strip()}

    @property
    def allowed_frontend_origins(self) -> list[str]:
        origins = [self.frontend_url, *[item.strip().rstrip("/") for item in self.frontend_extra_urls.split(",") if item.strip()]]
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
