import ChatInput from "../components/chat/ChatInput";
import ChatWindow from "../components/chat/ChatWindow";

export default function RoomPage({ room, currentUser, messages, socketConnected, onSendMessage, messageError }) {
  return (
    <div className="room-page">
      <ChatWindow room={room} currentUser={currentUser} messages={messages} socketConnected={socketConnected} />
      {messageError && <div className="chat-panel-error">{messageError}</div>}
      <ChatInput onSend={onSendMessage} disabled={!room} />
    </div>
  );
}
