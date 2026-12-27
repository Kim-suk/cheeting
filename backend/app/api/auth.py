from urllib.parse import urlencode

from fastapi import APIRouter, Depends
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.db.session import get_db
from app.schemas.auth import AuthCallbackResponse, LoginRequest, SignupRequest, TokenResponse
from app.schemas.user import UserProfileImageUpdateRequest, UserResponse
from app.services.auth_service import AuthService


router = APIRouter(prefix="/auth", tags=["auth"])
settings = get_settings()


def _login_url(token: str, state: str) -> str:
    fragment = urlencode({"token": token, "state": state})
    return f"{settings.frontend_url}/login#{fragment}"


@router.get("/google")
async def google_login() -> dict:
    return {"auth_url": AuthService.build_google_auth_url()}


@router.get("/kakao")
async def kakao_login() -> dict:
    return {"auth_url": AuthService.build_kakao_auth_url()}


@router.get("/naver")
async def naver_login() -> dict:
    return {"auth_url": AuthService.build_naver_auth_url()}


@router.post("/signup", response_model=TokenResponse)
def signup(payload: SignupRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user, token = AuthService.signup(
        db,
        nickname=payload.nickname,
        email=payload.email,
        password=payload.password,
    )
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user, token = AuthService.login(db, email=payload.email, password=payload.password)
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.get("/google/callback", response_model=AuthCallbackResponse)
async def google_callback(code: str, state: str, db: Session = Depends(get_db)) -> AuthCallbackResponse:
    _, token = await AuthService.authenticate_with_google(db, code, state)
    return AuthCallbackResponse(access_token=token, redirect_url=_login_url(token, state))


@router.get("/google/redirect")
async def google_callback_redirect(code: str, state: str, db: Session = Depends(get_db)) -> RedirectResponse:
    _, token = await AuthService.authenticate_with_google(db, code, state)
    return RedirectResponse(url=_login_url(token, state), headers={"Cache-Control": "no-store"})


@router.get("/kakao/callback", response_model=AuthCallbackResponse)
async def kakao_callback(code: str, state: str, db: Session = Depends(get_db)) -> AuthCallbackResponse:
    _, token = await AuthService.authenticate_with_kakao(db, code, state)
    return AuthCallbackResponse(access_token=token, redirect_url=_login_url(token, state))


@router.get("/kakao/redirect")
async def kakao_callback_redirect(code: str, state: str, db: Session = Depends(get_db)) -> RedirectResponse:
    _, token = await AuthService.authenticate_with_kakao(db, code, state)
    return RedirectResponse(url=_login_url(token, state), headers={"Cache-Control": "no-store"})


@router.get("/naver/callback", response_model=AuthCallbackResponse)
async def naver_callback(code: str, state: str, db: Session = Depends(get_db)) -> AuthCallbackResponse:
    _, token = await AuthService.authenticate_with_naver(db, code, state)
    return AuthCallbackResponse(access_token=token, redirect_url=_login_url(token, state))


@router.get("/naver/redirect")
async def naver_callback_redirect(code: str, state: str, db: Session = Depends(get_db)) -> RedirectResponse:
    _, token = await AuthService.authenticate_with_naver(db, code, state)
    return RedirectResponse(url=_login_url(token, state), headers={"Cache-Control": "no-store"})


@router.get("/me", response_model=UserResponse)
def current_user(user=Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(user)


@router.patch("/me/profile-image", response_model=UserResponse)
def update_profile_image(
    payload: UserProfileImageUpdateRequest,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
) -> UserResponse:
    updated_user = AuthService.update_profile_image(db, user_id=user.id, profile_image=payload.profile_image)
    return UserResponse.model_validate(updated_user)


@router.get("/users", response_model=list[UserResponse])
def list_users(db: Session = Depends(get_db), user=Depends(get_current_user)) -> list[UserResponse]:
    return [UserResponse.model_validate(item) for item in AuthService.list_users(db, user.id)]


@router.delete("/users/{user_id}")
def hide_user(user_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)) -> dict:
    AuthService.hide_user(db, user_id=user.id, hidden_user_id=user_id)
    return {"message": "Friend removed"}


@router.post("/logout")
def logout() -> dict:
    return {"message": "Logged out"}
