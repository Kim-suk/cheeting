import client from "./client";

export async function fetchRooms() {
  const { data } = await client.get("/rooms");
  return data;
}

export async function fetchRoom(roomId) {
  const { data } = await client.get(`/rooms/${roomId}`);
  return data;
}

export async function createRoom(payload) {
  const { data } = await client.post("/rooms", payload);
  return data;
}

export async function deleteRoom(roomId) {
  const { data } = await client.delete(`/rooms/${roomId}`);
  return data;
}
