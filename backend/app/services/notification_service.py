from sqlalchemy import update
from sqlalchemy.orm import Session

from app.models.notification import Notification


class NotificationService:
    @staticmethod
    def create_notification(db: Session, *, user_id: int, room_id: int, message_id: int) -> Notification:
        notification = Notification(user_id=user_id, room_id=room_id, message_id=message_id, is_read=False)
        db.add(notification)
        db.flush()
        return notification

    @staticmethod
    def mark_notifications_read(db: Session, user_id: int, notification_ids: list[int]) -> None:
        if not notification_ids:
            return
        db.execute(
            update(Notification)
            .where(Notification.user_id == user_id, Notification.id.in_(notification_ids))
            .values(is_read=True)
        )
        db.commit()
