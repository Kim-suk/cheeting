from sqlalchemy import and_, desc, func, select
from sqlalchemy.orm import Session, joinedload

from app.models.chat_room import ChatRoom, RoomType
from app.models.chat_room_member import ChatRoomMember
from app.models.message import Message
from app.models.message_read import MessageRead
from app.models.user import User


class RoomService:
    @staticmethod
    def ensure_room_member(db: Session, room_id: int, user_id: int) -> None:
        member = db.scalar(
            select(ChatRoomMember).where(ChatRoomMember.room_id == room_id, ChatRoomMember.user_id == user_id)
        )
        if not member:
            raise PermissionError("You are not a member of this room")

    @staticmethod
    def create_room(db: Session, *, current_user_id: int, room_type: str, name: str | None, user_ids: list[int]) -> ChatRoom:
        participant_ids = sorted(set(user_ids + [current_user_id]))
        if room_type == RoomType.DIRECT.value and len(participant_ids) != 2:
            raise ValueError("Direct room must contain exactly two users")

        if room_type == RoomType.DIRECT.value:
            existing_rooms = db.scalars(
                select(ChatRoom)
                .where(ChatRoom.room_type == RoomType.DIRECT)
                .options(joinedload(ChatRoom.members))
            ).unique().all()
            for room in existing_rooms:
                room_member_ids = sorted(member.user_id for member in room.members)
                if room_member_ids == participant_ids:
                    return room

        room = ChatRoom(name=name, room_type=room_type, created_by=current_user_id)
        db.add(room)
        db.flush()

        users = db.scalars(select(User).where(User.id.in_(participant_ids))).all()
        if len(users) != len(participant_ids):
            raise ValueError("One or more users do not exist")

        for user in users:
            db.add(ChatRoomMember(room_id=room.id, user_id=user.id))
        db.commit()
        db.refresh(room)
        return room

    @staticmethod
    def list_rooms(db: Session, user_id: int) -> list[ChatRoom]:
        return db.scalars(
            select(ChatRoom)
            .join(ChatRoomMember)
            .where(ChatRoomMember.user_id == user_id)
            .options(joinedload(ChatRoom.members).joinedload(ChatRoomMember.user))
            .order_by(desc(ChatRoom.created_at))
        ).unique().all()

    @staticmethod
    def get_room(db: Session, room_id: int, user_id: int) -> ChatRoom:
        room = db.scalar(
            select(ChatRoom)
            .where(ChatRoom.id == room_id)
            .options(joinedload(ChatRoom.members).joinedload(ChatRoomMember.user))
        )
        if not room:
            raise ValueError("Room not found")
        RoomService.ensure_room_member(db, room_id, user_id)
        return room

    @staticmethod
    def get_last_message(db: Session, room_id: int) -> Message | None:
        return db.scalar(
            select(Message).where(Message.room_id == room_id).order_by(desc(Message.created_at), desc(Message.id)).limit(1)
        )

    @staticmethod
    def get_unread_count(db: Session, room_id: int, user_id: int) -> int:
        return db.scalar(
            select(func.count(Message.id))
            .where(Message.room_id == room_id, Message.sender_id != user_id)
            .where(
                ~select(MessageRead.id)
                .where(and_(MessageRead.message_id == Message.id, MessageRead.user_id == user_id))
                .exists()
            )
        ) or 0

    @staticmethod
    def delete_room(db: Session, room_id: int, user_id: int) -> None:
        room = db.scalar(select(ChatRoom).where(ChatRoom.id == room_id))
        if not room:
            raise ValueError("Room not found")
        RoomService.ensure_room_member(db, room_id, user_id)
        db.delete(room)
        db.commit()
