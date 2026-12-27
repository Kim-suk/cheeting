import { useEffect, useRef, useState } from "react";
import { WS_BASE_URL } from "../utils/constants";
import { getToken } from "../utils/storage";

export function useChatSocket(roomId, { onMessage, onRead, onPresence } = {}) {
  const socketRef = useRef(null);
  const pendingRef = useRef(new Map());
  const reconnectTimerRef = useRef(null);
  const handlersRef = useRef({ onMessage, onRead, onPresence });
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    handlersRef.current = { onMessage, onRead, onPresence };
  }, [onMessage, onRead, onPresence]);

  useEffect(() => {
    if (!roomId) {
      return undefined;
    }

    let active = true;

    function connect() {
      const token = getToken();
      if (!token || !active) {
        return;
      }

      const socket = new WebSocket(`${WS_BASE_URL}/chat/${roomId}?token=${token}`);
      socketRef.current = socket;

      socket.onopen = () => {
        if (active) setIsConnected(true);
      };

      socket.onmessage = (event) => {
        if (!active) return;
        const data = JSON.parse(event.data);
        if (data.type === "message" && handlersRef.current.onMessage) {
          const pending = pendingRef.current.get(data.message.client_message_id);
          if (pending && pending.url === data.message.image_url && data.message.room_id === roomId) {
            pending.finish(true);
          }
          handlersRef.current.onMessage(data.message);
        }
        if (data.type === "read" && handlersRef.current.onRead) {
          handlersRef.current.onRead(data);
        }
        if (data.type === "presence" && handlersRef.current.onPresence) {
          handlersRef.current.onPresence(data);
        }
      };

      socket.onclose = () => {
        if (!active) return;
        pendingRef.current.forEach(item => item.finish(false));
        setIsConnected(false);
        reconnectTimerRef.current = window.setTimeout(connect, 2000);
      };
    }

    connect();

    return () => {
      active = false;
      pendingRef.current.forEach(item => item.finish(false));
      setIsConnected(false);
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
      }
    };
  }, [roomId]);

  function send(payload) {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  // The server echoes client_message_id after committing the message.
  function sendImageAndWait(payload) {
    const id = payload.client_message_id;
    return new Promise(resolve => {
      const finish = success => {
        window.clearTimeout(timer);
        pendingRef.current.delete(id);
        resolve(success);
      };
      const timer = window.setTimeout(() => finish(false), 20000);
      pendingRef.current.set(id, { url: payload.image_url, finish });
      try {
        if (!send(payload)) finish(false);
      } catch {
        finish(false);
      }
    });
  }

  return {
    isConnected,
    send,
    sendImageAndWait
  };
}
