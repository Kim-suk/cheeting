from datetime import datetime

from pydantic import BaseModel, ConfigDict


class SenderSummary(BaseModel):
    id: int
    nickname: str
    profile_image: str | None = None


class MessageCreate(BaseModel):
    content: str | None = None
    message_type: str = "text"
    image_url: str | None = None
    file_url: str | None = None
    file_name: str | None = None


class MessageReadRequest(BaseModel):
    last_message_id: int


class MessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    room_id: int
    sender_id: int
    content: str | None = None
    message_type: str
    image_url: str | None = None
    file_url: str | None = None
    file_name: str | None = None
    created_at: datetime
    sender: SenderSummary
    unread_count: int = 0


class PaginatedMessages(BaseModel):
    items: list[MessageResponse]
    next_cursor: int | None = None
