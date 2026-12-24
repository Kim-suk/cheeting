from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.message import MessageResponse
from app.schemas.user import UserResponse


class RoomCreate(BaseModel):
    room_type: str
    name: str | None = None
    user_ids: list[int] = Field(default_factory=list)


class RoomMemberResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    room_id: int
    user_id: int
    joined_at: datetime
    user: UserResponse


class RoomResponse(BaseModel):
    id: int
    name: str | None = None
    room_type: str
    created_by: int
    created_at: datetime
    members: list[UserResponse]
    last_message: MessageResponse | None = None
    unread_count: int = 0
