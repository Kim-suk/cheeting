from datetime import timezone

from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session, joinedload

from app.models.chat_room_member import ChatRoomMember
from app.models.message import Message, MessageType
from app.models.message_read import MessageRead
from app.models.notification import Notification
from app.services.notification_service import NotificationService
from app.services.room_service import RoomService


class MessageService:
    @staticmethod
    def normalize_datetime(value):
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)

    @staticmethod
    def create_message(
        db: Session,
        *,
        room_id: int,
        sender_id: int,
        content: str | None,
        message_type: str,
        image_url: str | None,
        file_url: str | None = None,
        file_name: str | None = None,
        active_user_ids: set[int] | None = None,
    ) -> Message:
        RoomService.ensure_room_member(db, room_id, sender_id)

        if message_type == MessageType.TEXT.value and not content:
            raise ValueError("Text message content is required")
        if message_type == MessageType.IMAGE.value and not image_url:
            raise ValueError("Image message requires image_url")
        if message_type == MessageType.FILE.value and not file_url:
            raise ValueError("File message requires file_url")

        message = Message(
            room_id=room_id,
            sender_id=sender_id,
            content=content,
            message_type=message_type,
            image_url=image_url,
            file_url=file_url,
            file_name=file_name,
        )
        db.add(message)
        db.flush()
        db.add(MessageRead(message_id=message.id, user_id=sender_id))

        members = db.scalars(select(ChatRoomMember).where(ChatRoomMember.room_id == room_id)).all()
        for member in members:
            if member.user_id == sender_id:
                continue
            if active_user_ids and member.user_id in active_user_ids:
                db.add(MessageRead(message_id=message.id, user_id=member.user_id))
            else:
                NotificationService.create_notification(db, user_id=member.user_id, room_id=room_id, message_id=message.id)

        db.commit()
        db.refresh(message)
        return MessageService.get_message(db, message.id)

    @staticmethod
    def get_message(db: Session, message_id: int) -> Message:
        message = db.scalar(
            select(Message)
            .where(Message.id == message_id)
            .options(joinedload(Message.sender), joinedload(Message.reads))
        )
        if not message:
            raise ValueError("Message not found")
        return message

    @staticmethod
    def list_messages(db: Session, room_id: int, user_id: int, cursor: int | None, limit: int = 30) -> list[Message]:
        RoomService.ensure_room_member(db, room_id, user_id)
        query = (
            select(Message)
            .where(Message.room_id == room_id)
            .options(joinedload(Message.sender), joinedload(Message.reads))
            .order_by(desc(Message.id))
            .limit(limit + 1)
        )
        if cursor:
            query = query.where(Message.id < cursor)
        return db.scalars(query).unique().all()

    @staticmethod
    def compute_unread_count(db: Session, message: Message) -> int:
        member_count = db.scalar(select(func.count(ChatRoomMember.id)).where(ChatRoomMember.room_id == message.room_id)) or 0
        read_count = db.scalar(select(func.count(MessageRead.id)).where(MessageRead.message_id == message.id)) or 0
        return max(member_count - read_count, 0)

    @staticmethod
    def clear_room_notifications(db: Session, user_id: int, room_id: int) -> None:
        notifications = db.scalars(
            select(Notification).where(Notification.user_id == user_id, Notification.room_id == room_id, Notification.is_read.is_(False))
        ).all()
        for notification in notifications:
            notification.is_read = True
        db.commit()
