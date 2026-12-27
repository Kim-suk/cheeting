from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.api.deps import get_websocket_token
from app.core.config import get_settings
from app.db.session import session_scope
from app.services.auth_service import AuthService
from app.services.message_service import MessageService
from app.services.read_service import ReadService
from app.services.room_service import RoomService
from app.websocket.manager import connection_manager


router = APIRouter()
settings = get_settings()


def _serialize_message(db: Session, message, client_message_id: str | None = None) -> dict:
    return {
        "type": "message",
        "message": {
            "id": message.id,
            "room_id": message.room_id,
            "sender_id": message.sender_id,
            "content": message.content,
            "message_type": message.message_type.value,
            "image_url": message.image_url,
            "file_url": message.file_url,
            "file_name": message.file_name,
            "created_at": MessageService.normalize_datetime(message.created_at).isoformat(),
            "sender": {
                "id": message.sender.id,
                "nickname": message.sender.nickname,
                "profile_image": message.sender.profile_image,
            },
            "unread_count": MessageService.compute_unread_count(db, message),
            "client_message_id": client_message_id,
        },
    }


@router.websocket("/ws/chat/{room_id}")
async def chat_socket(websocket: WebSocket, room_id: int) -> None:
    origin = websocket.headers.get("origin")
    allowed_origins = {item.rstrip("/") for item in settings.allowed_frontend_origins}
    if origin and origin.rstrip("/") not in allowed_origins:
        await websocket.close(code=1008)
        return

    # No database transaction may span socket I/O, including idle receive time.
    token = get_websocket_token(websocket)
    with session_scope() as db:
        user_id = AuthService.get_current_user(db, token).id
        RoomService.ensure_room_member(db, room_id, user_id)

    await connection_manager.connect(room_id, user_id, websocket)
    try:
        await connection_manager.broadcast(room_id, {"type": "presence", "room_id": room_id, "user_id": user_id, "status": "joined"})

        while True:
            payload = await websocket.receive_json()
            event_type = payload.get("type")

            if event_type == "message":
                with session_scope() as db:
                    message = MessageService.create_message(
                        db,
                        room_id=room_id,
                        sender_id=user_id,
                        content=payload.get("content"),
                        message_type=payload.get("message_type", "text"),
                        image_url=payload.get("image_url"),
                        file_url=payload.get("file_url"),
                        file_name=payload.get("file_name"),
                        active_user_ids=connection_manager.get_active_user_ids(room_id),
                    )
                    event = _serialize_message(db, message, payload.get("client_message_id"))
                await connection_manager.broadcast(room_id, event)

            elif event_type == "read":
                last_message_id = int(payload["message_id"])
                with session_scope() as db:
                    affected_ids = ReadService.mark_messages_as_read(db, room_id, user_id, last_message_id)
                    MessageService.clear_room_notifications(db, user_id, room_id)
                await connection_manager.broadcast(
                    room_id,
                    {
                        "type": "read",
                        "room_id": room_id,
                        "user_id": user_id,
                        "message_id": last_message_id,
                        "read_message_ids": affected_ids,
                    },
                )

            elif event_type == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        pass
    finally:
        connection_manager.disconnect(room_id, user_id, websocket)
