from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    oauth_provider: str
    oauth_id: str
    email: EmailStr | None = None
    nickname: str
    profile_image: str | None = None
    is_active: bool
    created_at: datetime


class UserProfileImageUpdateRequest(BaseModel):
    profile_image: str | None = None
