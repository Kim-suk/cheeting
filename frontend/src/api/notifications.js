import client from "./client";

export async function fetchNotifications() {
  const { data } = await client.get("/notifications");
  return data;
}

export async function markNotificationsRead(notificationIds) {
  const { data } = await client.post("/notifications/read", {
    notification_ids: notificationIds
  });
  return data;
}
