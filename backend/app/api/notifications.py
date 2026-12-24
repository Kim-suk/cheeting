from fastapi import APIRouter, Depends
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.notification import Notification
from app.schemas.notification import NotificationMarkReadRequest, NotificationResponse
from app.services.notification_service import NotificationService


router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationResponse])
def list_notifications(db: Session = Depends(get_db), user=Depends(get_current_user)) -> list[NotificationResponse]:
    notifications = db.scalars(
        select(Notification).where(Notification.user_id == user.id).order_by(desc(Notification.created_at))
    ).all()
    return [NotificationResponse.model_validate(notification) for notification in notifications]


@router.post("/read")
def mark_notifications_read(
    payload: NotificationMarkReadRequest,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
) -> dict:
    NotificationService.mark_notifications_read(db, user.id, payload.notification_ids)
    return {"message": "Notifications updated"}
