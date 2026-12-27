import { useRef } from "react";
import ChatInput from "../components/chat/ChatInput";
import ChatWindow from "../components/chat/ChatWindow";

export default function RoomPage({ room, currentUser, messages, socketConnected, onSendMessage, messageError, onBack, settingsOpen }) {
  const roomRef = useRef(null);
  return (
    <div ref={roomRef} className={room ? "room-page room-open" : "room-page"}>
      <ChatWindow room={room} currentUser={currentUser} messages={messages} socketConnected={socketConnected} onBack={onBack} />
      {messageError && <div className="chat-panel-error">{messageError}</div>}
      <ChatInput key={room?.id} roomRef={roomRef} onSend={onSendMessage}
        disabled={!room || settingsOpen} socketConnected={socketConnected} />
    </div>
  );
}
