import { useEffect } from "react";

export function useNotifications(notifications, currentRoomId) {
  useEffect(() => {
    if (!("Notification" in window)) {
      return;
    }
    if (Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    if (Notification.permission !== "granted") {
      return;
    }
    const latest = notifications.find((item) => !item.is_read && item.room_id !== currentRoomId);
    if (!latest) {
      return;
    }
    const key = `notification-${latest.id}`;
    if (sessionStorage.getItem(key)) {
      return;
    }
    new Notification("New message", {
      body: `Room #${latest.room_id} has a new message.`
    });
    sessionStorage.setItem(key, "1");
  }, [notifications, currentRoomId]);
}
