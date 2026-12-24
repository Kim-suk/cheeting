from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.schemas.message import MessageResponse
from app.schemas.room import RoomCreate, RoomResponse
from app.schemas.user import UserResponse
from app.services.message_service import MessageService
from app.services.room_service import RoomService


router = APIRouter(prefix="/rooms", tags=["rooms"])


def _serialize_message(db: Session, message):
    if not message:
        return None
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


def _serialize_room(db: Session, room, user_id: int) -> RoomResponse:
    last_message = RoomService.get_last_message(db, room.id)
    room_name = room.name
    members = [UserResponse.model_validate(member.user) for member in room.members]
    if room.room_type.value == "direct" and not room_name:
        room_name = next((member.user.nickname for member in room.members if member.user_id != user_id), "Direct Chat")
    return RoomResponse(
        id=room.id,
        name=room_name,
        room_type=room.room_type.value,
        created_by=room.created_by,
        created_at=MessageService.normalize_datetime(room.created_at),
        members=members,
        last_message=_serialize_message(db, last_message),
        unread_count=RoomService.get_unread_count(db, room.id, user_id),
    )


@router.get("", response_model=list[RoomResponse])
def list_rooms(db: Session = Depends(get_db), user=Depends(get_current_user)) -> list[RoomResponse]:
    rooms = RoomService.list_rooms(db, user.id)
    return [_serialize_room(db, room, user.id) for room in rooms]


@router.post("", response_model=RoomResponse, status_code=status.HTTP_201_CREATED)
def create_room(payload: RoomCreate, db: Session = Depends(get_db), user=Depends(get_current_user)) -> RoomResponse:
    try:
        room = RoomService.create_room(
            db,
            current_user_id=user.id,
            room_type=payload.room_type,
            name=payload.name,
            user_ids=payload.user_ids,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return _serialize_room(db, RoomService.get_room(db, room.id, user.id), user.id)


@router.get("/{room_id}", response_model=RoomResponse)
def get_room(room_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)) -> RoomResponse:
    try:
        room = RoomService.get_room(db, room_id, user.id)
    except (ValueError, PermissionError) as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    return _serialize_room(db, room, user.id)


@router.delete("/{room_id}")
def delete_room(room_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)) -> dict:
    try:
        RoomService.delete_room(db, room_id, user.id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    return {"message": "Room deleted", "room_id": room_id}
