from collections import defaultdict

from fastapi import WebSocket


class ConnectionManager:
    def __init__(self) -> None:
        self.room_connections: dict[int, dict[int, list[WebSocket]]] = defaultdict(lambda: defaultdict(list))
        self.active_rooms_by_user: dict[int, set[int]] = defaultdict(set)

    async def connect(self, room_id: int, user_id: int, websocket: WebSocket) -> None:
        await websocket.accept()
        self.room_connections[room_id][user_id].append(websocket)
        self.active_rooms_by_user[user_id].add(room_id)

    def disconnect(self, room_id: int, user_id: int, websocket: WebSocket) -> None:
        user_connections = self.room_connections.get(room_id, {}).get(user_id, [])
        if websocket in user_connections:
            user_connections.remove(websocket)
        if not user_connections and room_id in self.active_rooms_by_user.get(user_id, set()):
            self.active_rooms_by_user[user_id].discard(room_id)
        if room_id in self.room_connections and user_id in self.room_connections[room_id] and not self.room_connections[room_id][user_id]:
            del self.room_connections[room_id][user_id]
        if room_id in self.room_connections and not self.room_connections[room_id]:
            del self.room_connections[room_id]

    async def broadcast(self, room_id: int, payload: dict) -> None:
        for connections in self.room_connections.get(room_id, {}).values():
            for websocket in connections:
                await websocket.send_json(payload)

    def get_active_user_ids(self, room_id: int) -> set[int]:
        return set(self.room_connections.get(room_id, {}).keys())


connection_manager = ConnectionManager()
