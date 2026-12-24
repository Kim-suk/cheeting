from pydantic import BaseModel
from pydantic import EmailStr, Field

from app.schemas.user import UserResponse


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class AuthCallbackResponse(BaseModel):
    access_token: str
    redirect_url: str


class LoginRequest(BaseModel):
    email: str
    password: str = Field(min_length=8, max_length=32)


class SignupRequest(BaseModel):
    nickname: str = Field(min_length=2, max_length=50)
    email: EmailStr
    password: str = Field(min_length=8, max_length=32)
