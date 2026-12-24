from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.schemas.message import MessageCreate, MessageReadRequest, MessageResponse, PaginatedMessages
from app.services.message_service import MessageService
from app.services.read_service import ReadService


router = APIRouter(prefix="/rooms/{room_id}/messages", tags=["messages"])


def _serialize_message(db: Session, message) -> MessageResponse:
    return MessageResponse(
        id=message.id,
        room_id=message.room_id,
        sender_id=message.sender_id,
        content=message.content,
        message_type=message.message_type.value,
        image_url=message.image_url,
        file_url=message.file_url,
        file_name=message.file_name,
        created_at=MessageService.normalize_datetime(message.created_at),
        sender={
            "id": message.sender.id,
            "nickname": message.sender.nickname,
            "profile_image": message.sender.profile_image,
        },
        unread_count=MessageService.compute_unread_count(db, message),
    )


@router.get("", response_model=PaginatedMessages)
def list_messages(
    room_id: int,
    cursor: int | None = None,
    limit: int = 30,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
) -> PaginatedMessages:
    messages = MessageService.list_messages(db, room_id, user.id, cursor, limit)
    has_more = len(messages) > limit
    items = messages[:limit]
    items.reverse()
    next_cursor = items[0].id if has_more and items else None
    return PaginatedMessages(items=[_serialize_message(db, message) for message in items], next_cursor=next_cursor)


@router.post("", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
def create_message(
    room_id: int,
    payload: MessageCreate,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
) -> MessageResponse:
    try:
        message = MessageService.create_message(
            db,
            room_id=room_id,
            sender_id=user.id,
            content=payload.content,
            message_type=payload.message_type,
            image_url=payload.image_url,
            file_url=payload.file_url,
            file_name=payload.file_name,
        )
    except (PermissionError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return _serialize_message(db, message)


@router.post("/read")
def mark_read(
    room_id: int,
    payload: MessageReadRequest,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
) -> dict:
    try:
        read_message_ids = ReadService.mark_messages_as_read(db, room_id, user.id, payload.last_message_id)
        MessageService.clear_room_notifications(db, user.id, room_id)
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    return {"read_message_ids": read_message_ids}
