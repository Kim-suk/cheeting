import client from "./client";

export async function fetchMessages(roomId, cursor = null) {
  const params = {};
  if (cursor) {
    params.cursor = cursor;
  }
  const { data } = await client.get(`/rooms/${roomId}/messages`, { params });
  return data;
}

export async function createMessage(roomId, payload) {
  const { data } = await client.post(`/rooms/${roomId}/messages`, payload);
  return data;
}

export async function markMessagesRead(roomId, lastMessageId) {
  const { data } = await client.post(`/rooms/${roomId}/messages/read`, {
    last_message_id: lastMessageId
  });
  return data;
}
