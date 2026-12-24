from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.message import Message
from app.models.message_read import MessageRead
from app.services.room_service import RoomService


class ReadService:
    @staticmethod
    def mark_messages_as_read(db: Session, room_id: int, user_id: int, last_message_id: int) -> list[int]:
        RoomService.ensure_room_member(db, room_id, user_id)
        messages = db.scalars(
            select(Message).where(
                Message.room_id == room_id,
                Message.id <= last_message_id,
                Message.sender_id != user_id,
            )
        ).all()

        affected_ids: list[int] = []
        for message in messages:
            exists = db.scalar(
                select(MessageRead).where(MessageRead.message_id == message.id, MessageRead.user_id == user_id)
            )
            if exists:
                continue
            db.add(MessageRead(message_id=message.id, user_id=user_id, read_at=datetime.now(timezone.utc)))
            affected_ids.append(message.id)
        db.commit()
        return affected_ids
