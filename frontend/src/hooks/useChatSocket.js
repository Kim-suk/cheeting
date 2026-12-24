import { useEffect, useRef, useState } from "react";
import { WS_BASE_URL } from "../utils/constants";
import { getToken } from "../utils/storage";

export function useChatSocket(roomId, { onMessage, onRead, onPresence } = {}) {
  const socketRef = useRef(null);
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
        setIsConnected(true);
      };

      socket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === "message" && handlersRef.current.onMessage) {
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
        setIsConnected(false);
        if (active) {
          reconnectTimerRef.current = window.setTimeout(connect, 2000);
        }
      };
    }

    connect();

    return () => {
      active = false;
      setIsConnected(false);
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (socketRef.current) {
        socketRef.current.close();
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

  return {
    isConnected,
    send
  };
}
