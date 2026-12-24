import secrets
from datetime import timedelta
from urllib.parse import urlencode

import httpx
from fastapi import HTTPException, status
from sqlalchemy import exists, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    decode_token,
    get_password_hash,
    validate_password_length,
    verify_password,
)
from app.models.hidden_user import HiddenUser
from app.models.user import User


settings = get_settings()


class AuthService:
    @staticmethod
    def _resolve_backend_url(backend_url: str | None = None) -> str:
        return (backend_url or settings.backend_url).rstrip("/")

    @staticmethod
    def list_users(db: Session, current_user_id: int) -> list[User]:
        hidden_record = select(HiddenUser.id).where(
            HiddenUser.user_id == current_user_id,
            HiddenUser.hidden_user_id == User.id,
        ).exists()
        return (
            db.scalars(
                select(User)
                .where(
                    User.is_active.is_(True),
                    User.id != current_user_id,
                    ~hidden_record,
                )
                .order_by(User.nickname.asc(), User.id.asc())
            )
            .all()
        )

    @staticmethod
    def hide_user(db: Session, *, user_id: int, hidden_user_id: int) -> None:
        if user_id == hidden_user_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot delete yourself")

        target_user = db.get(User, hidden_user_id)
        if not target_user or not target_user.is_active:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

        existing_hidden = db.scalar(
            select(HiddenUser)
            .where(
                HiddenUser.user_id == user_id,
                HiddenUser.hidden_user_id == hidden_user_id,
            )
        )
        if existing_hidden:
            return

        db.add(HiddenUser(user_id=user_id, hidden_user_id=hidden_user_id))
        db.commit()

    @staticmethod
    def update_profile_image(db: Session, *, user_id: int, profile_image: str | None) -> User:
        user = db.get(User, user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        user.profile_image = profile_image
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def _create_token_response(user: User) -> tuple[User, str]:
        return user, create_access_token(str(user.id))

    @staticmethod
    def _build_state_token(provider: str) -> str:
        return create_access_token(f"{provider}:{secrets.token_urlsafe(16)}", expires_delta=timedelta(minutes=10))

    @staticmethod
    def _validate_state_token(state: str, provider: str) -> None:
        if not state:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing OAuth state")
        try:
            payload = decode_token(state)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid OAuth state") from exc

        subject = payload.get("sub", "")
        if not isinstance(subject, str) or not subject.startswith(f"{provider}:"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid OAuth state")

    @staticmethod
    async def _request_oauth_token(url: str, *, data: dict, error_message: str) -> dict:
        async with httpx.AsyncClient(timeout=20.0) as client:
            try:
                response = await client.post(url, data=data)
                response.raise_for_status()
            except httpx.HTTPError as exc:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=error_message) from exc
        return response.json()

    @staticmethod
    async def _request_oauth_user_info(url: str, *, headers: dict, error_message: str) -> dict:
        async with httpx.AsyncClient(timeout=20.0) as client:
            try:
                response = await client.get(url, headers=headers)
                response.raise_for_status()
            except httpx.HTTPError as exc:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=error_message) from exc
        return response.json()

    @staticmethod
    def _normalize_social_user_info(
        *,
        email: str | None,
        nickname: str | None,
        oauth_provider: str,
        oauth_id: str | None,
        profile_image: str | None = None,
        require_email: bool = True,
        fallback_nickname_seed: str | None = None,
    ) -> tuple[str | None, str, str, str | None]:
        normalized_email = (email or "").strip().lower() or None
        if require_email and not normalized_email:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{oauth_provider.title()} account did not provide an email",
            )
        normalized_oauth_id = (oauth_id or "").strip()
        if not normalized_oauth_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{oauth_provider.title()} account did not provide a user id",
            )

        fallback_nickname = fallback_nickname_seed or (normalized_email.split("@")[0] if normalized_email else f"{oauth_provider}_{normalized_oauth_id}")
        normalized_nickname = (nickname or fallback_nickname).strip() or fallback_nickname
        return normalized_email, normalized_nickname, normalized_oauth_id, profile_image

    @staticmethod
    def _upsert_oauth_user(
        db: Session,
        *,
        oauth_provider: str,
        oauth_id: str,
        email: str | None,
        nickname: str,
        profile_image: str | None,
    ) -> tuple[User, str]:
        user = db.scalar(select(User).where(User.oauth_provider == oauth_provider, User.oauth_id == oauth_id))
        if not user and email:
            user = db.scalar(select(User).where(User.email == email))

        if not user:
            user = User(
                oauth_provider=oauth_provider,
                oauth_id=oauth_id,
                email=email,
                nickname=nickname,
                profile_image=profile_image,
                password_hash=None,
                is_active=True,
            )
            db.add(user)
        else:
            user.oauth_provider = oauth_provider
            user.oauth_id = oauth_id
            if email:
                user.email = email
            user.nickname = nickname or user.nickname
            if profile_image is not None:
                user.profile_image = profile_image
            user.is_active = True

        db.commit()
        db.refresh(user)
        return AuthService._create_token_response(user)

    @staticmethod
    def signup(db: Session, *, nickname: str, email: str, password: str) -> tuple[User, str]:
        normalized_email = email.strip().lower()
        existing_user = db.scalar(select(User).where(User.email == normalized_email))
        if existing_user:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email is already in use")
        validate_password_length(password)

        user = User(
            oauth_provider="local",
            oauth_id=f"local:{normalized_email}",
            email=normalized_email,
            nickname=nickname.strip(),
            password_hash=get_password_hash(password),
            profile_image=None,
            is_active=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return AuthService._create_token_response(user)

    @staticmethod
    def login(db: Session, *, email: str, password: str) -> tuple[User, str]:
        normalized_email = email.strip().lower()
        user = db.scalar(select(User).where(User.email == normalized_email))
        if not user or not user.password_hash or user.oauth_provider != "local":
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
        if not user.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Inactive account")
        validate_password_length(password)
        if not verify_password(password, user.password_hash):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
        return AuthService._create_token_response(user)

    @staticmethod
    def build_google_auth_url(backend_url: str | None = None) -> str:
        if not settings.google_client_id:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Google OAuth is not configured")

        resolved_google_redirect_uri = settings.google_redirect_uri or (
            f"{AuthService._resolve_backend_url(backend_url)}{settings.api_v1_prefix}/auth/google/redirect"
        )
        params = {
            "client_id": settings.google_client_id,
            "redirect_uri": resolved_google_redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "access_type": "offline",
            "prompt": "consent",
        }
        return "https://accounts.google.com/o/oauth2/v2/auth?" + urlencode(params)

    @staticmethod
    def build_kakao_auth_url(backend_url: str | None = None) -> str:
        if not settings.kakao_client_id:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Kakao OAuth is not configured")

        resolved_kakao_redirect_uri = settings.kakao_redirect_uri or (
            f"{AuthService._resolve_backend_url(backend_url)}{settings.api_v1_prefix}/auth/kakao/redirect"
        )
        params = {
            "client_id": settings.kakao_client_id,
            "redirect_uri": resolved_kakao_redirect_uri,
            "response_type": "code",
        }
        return "https://kauth.kakao.com/oauth/authorize?" + urlencode(params)

    @staticmethod
    def build_naver_auth_url(backend_url: str | None = None) -> str:
        if not settings.naver_client_id:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Naver OAuth is not configured")

        resolved_naver_redirect_uri = settings.naver_redirect_uri or (
            f"{AuthService._resolve_backend_url(backend_url)}{settings.api_v1_prefix}/auth/naver/redirect"
        )
        params = {
            "response_type": "code",
            "client_id": settings.naver_client_id,
            "redirect_uri": resolved_naver_redirect_uri,
            "state": AuthService._build_state_token("naver"),
        }
        return "https://nid.naver.com/oauth2.0/authorize?" + urlencode(params)

    @staticmethod
    async def authenticate_with_google(db: Session, code: str, backend_url: str | None = None) -> tuple[User, str]:
        if not code:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing Google authorization code")
        if not settings.google_client_id or not settings.google_client_secret:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Google OAuth is not configured")

        resolved_google_redirect_uri = settings.google_redirect_uri or (
            f"{AuthService._resolve_backend_url(backend_url)}{settings.api_v1_prefix}/auth/google/redirect"
        )
        token_data = await AuthService._request_oauth_token(
            "https://oauth2.googleapis.com/token",
            data={
                "code": code,
                "client_id": settings.google_client_id,
                "client_secret": settings.google_client_secret,
                "redirect_uri": resolved_google_redirect_uri,
                "grant_type": "authorization_code",
            },
            error_message="Failed to authenticate with Google",
        )
        access_token = token_data.get("access_token")
        if not access_token:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Failed to authenticate with Google")

        user_info = await AuthService._request_oauth_user_info(
            "https://openidconnect.googleapis.com/v1/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
            error_message="Failed to fetch Google user info",
        )
        email, nickname, oauth_id, profile_image = AuthService._normalize_social_user_info(
            email=user_info.get("email"),
            nickname=user_info.get("name"),
            oauth_provider="google",
            oauth_id=user_info.get("sub"),
            profile_image=user_info.get("picture"),
            require_email=True,
        )
        return AuthService._upsert_oauth_user(
            db,
            oauth_provider="google",
            oauth_id=oauth_id,
            email=email,
            nickname=nickname,
            profile_image=profile_image,
        )

    @staticmethod
    async def authenticate_with_kakao(db: Session, code: str, backend_url: str | None = None) -> tuple[User, str]:
        if not code:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing Kakao authorization code")
        if not settings.kakao_client_id or not settings.kakao_client_secret:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Kakao OAuth is not configured")

        resolved_kakao_redirect_uri = settings.kakao_redirect_uri or (
            f"{AuthService._resolve_backend_url(backend_url)}{settings.api_v1_prefix}/auth/kakao/redirect"
        )
        token_data = await AuthService._request_oauth_token(
            "https://kauth.kakao.com/oauth/token",
            data={
                "grant_type": "authorization_code",
                "client_id": settings.kakao_client_id,
                "client_secret": settings.kakao_client_secret,
                "redirect_uri": resolved_kakao_redirect_uri,
                "code": code,
            },
            error_message="Failed to authenticate with Kakao",
        )
        access_token = token_data.get("access_token")
        if not access_token:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Failed to authenticate with Kakao")

        user_info = await AuthService._request_oauth_user_info(
            "https://kapi.kakao.com/v2/user/me",
            headers={"Authorization": f"Bearer {access_token}"},
            error_message="Failed to fetch Kakao user info",
        )
        kakao_account = user_info.get("kakao_account") or {}
        profile = kakao_account.get("profile") or {}
        email, nickname, oauth_id, profile_image = AuthService._normalize_social_user_info(
            email=kakao_account.get("email"),
            nickname=profile.get("nickname"),
            oauth_provider="kakao",
            oauth_id=str(user_info.get("id") or ""),
            profile_image=profile.get("profile_image_url"),
            require_email=False,
            fallback_nickname_seed=f"kakao_{user_info.get('id')}",
        )
        return AuthService._upsert_oauth_user(
            db,
            oauth_provider="kakao",
            oauth_id=oauth_id,
            email=email,
            nickname=nickname,
            profile_image=profile_image,
        )

    @staticmethod
    async def authenticate_with_naver(db: Session, code: str, state: str, backend_url: str | None = None) -> tuple[User, str]:
        if not code:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing Naver authorization code")
        if not settings.naver_client_id or not settings.naver_client_secret:
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Naver OAuth is not configured")

        AuthService._validate_state_token(state, "naver")

        resolved_naver_redirect_uri = settings.naver_redirect_uri or (
            f"{AuthService._resolve_backend_url(backend_url)}{settings.api_v1_prefix}/auth/naver/redirect"
        )
        token_data = await AuthService._request_oauth_token(
            "https://nid.naver.com/oauth2.0/token",
            data={
                "grant_type": "authorization_code",
                "client_id": settings.naver_client_id,
                "client_secret": settings.naver_client_secret,
                "code": code,
                "state": state,
                "redirect_uri": resolved_naver_redirect_uri,
            },
            error_message="Failed to authenticate with Naver",
        )
        access_token = token_data.get("access_token")
        if not access_token:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Failed to authenticate with Naver")

        user_info = await AuthService._request_oauth_user_info(
            "https://openapi.naver.com/v1/nid/me",
            headers={"Authorization": f"Bearer {access_token}"},
            error_message="Failed to fetch Naver user info",
        )
        response = user_info.get("response") or {}
        email, nickname, oauth_id, profile_image = AuthService._normalize_social_user_info(
            email=response.get("email"),
            nickname=response.get("name") or response.get("nickname"),
            oauth_provider="naver",
            oauth_id=response.get("id"),
            profile_image=response.get("profile_image"),
            require_email=False,
            fallback_nickname_seed=f"naver_{response.get('id')}",
        )
        return AuthService._upsert_oauth_user(
            db,
            oauth_provider="naver",
            oauth_id=oauth_id,
            email=email,
            nickname=nickname,
            profile_image=profile_image,
        )

    @staticmethod
    def get_current_user(db: Session, token: str) -> User:
        payload = decode_token(token)
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
        user = db.get(User, int(user_id))
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
        return user
