import { useEffect, useRef } from "react";
import ImageMessageItem from "./ImageMessageItem";
import MessageItem from "./MessageItem";
import { formatMessageDayLabel, isSameMessageDay } from "../../utils/date";

export default function ChatWindow({ room, currentUser, messages, socketConnected, onBack }) {
  const messageListRef = useRef(null);
  const directTarget = room?.room_type === "direct"
    ? room.members?.find((member) => member.id !== currentUser?.id)
    : null;
  const roomTitle = room?.name || directTarget?.nickname || "Conversation";

  useEffect(() => {
    if (!messageListRef.current) {
      return;
    }
    messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
  }, [messages, room?.id]);

  if (!room) {
    return (
      <section className="chat-window empty-state">
        <div className="detail-placeholder">
          <h2>Select a conversation</h2>
          <p>Choose a friend or chat room from the center list to open the detail panel.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="chat-window">
      <div className="chat-window-header">
        <div className="chat-header-profile">
          <button type="button" className="room-back" aria-label="채팅 목록으로" onClick={onBack}>‹</button>
          {directTarget?.profile_image ? (
            <img className="list-avatar" src={directTarget.profile_image} alt={roomTitle} />
          ) : (
            <div className="list-avatar fallback">{roomTitle.slice(0, 1).toUpperCase()}</div>
          )}
          <div>
            <h2>{roomTitle}</h2>
            <p>{room.room_type === "group" ? "Group chat" : "Direct chat"} · {room.members.length} members</p>
          </div>
        </div>
        <div className={`socket-state ${socketConnected ? "online" : "offline"}`}>
          {socketConnected ? "Connected" : "Reconnecting"}
        </div>
      </div>
      <div className="chat-message-list" ref={messageListRef}>
        {messages.map((message, index) => {
          const showDayDivider = index === 0 || !isSameMessageDay(messages[index - 1]?.created_at, message.created_at);

          return (
            <div key={message.id}>
              {showDayDivider && <div className="message-date-divider">{formatMessageDayLabel(message.created_at)}</div>}
              {message.message_type === "image" ? (
                <ImageMessageItem message={message} isMine={message.sender_id === currentUser?.id} />
              ) : (
                <MessageItem message={message} isMine={message.sender_id === currentUser?.id} />
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
