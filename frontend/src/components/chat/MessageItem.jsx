import { resolveBackendAssetUrl } from "../../utils/constants";
import { formatMessageClock } from "../../utils/date";

export default function MessageItem({ message, isMine }) {
  const statusCount = isMine ? (message.unread_count || 0) : 0;
  const isFile = message.message_type === "file";
  const fileHref = resolveBackendAssetUrl(message.file_url);
  const senderName = message.sender?.nickname || "Unknown";

  return (
    <div className={`message-row ${isMine ? "mine" : "theirs"}`}>
      {!isMine && (
        <>
          <div className="message-bubble theirs">
            <div className="message-sender">{senderName}</div>
            {isFile ? (
              <>
                <a
                  className="file-message-card"
                  href={fileHref || "#"}
                  target="_blank"
                  rel="noreferrer"
                  download={message.file_name || true}
                >
                  <span className="file-message-icon">📄</span>
                  <span className="file-message-copy">
                    <strong>{message.file_name || "Attachment"}</strong>
                    <span>Download file</span>
                  </span>
                </a>
                {message.content && <div className="image-caption">{message.content}</div>}
              </>
            ) : (
              message.content && <div>{message.content}</div>
            )}
          </div>
          <div className="message-meta">
            <span className="message-time">{formatMessageClock(message.created_at)}</span>
          </div>
        </>
      )}
      {isMine && (
        <>
          <div className="message-meta mine">
            {statusCount > 0 && <span className="unread-count">{statusCount}</span>}
            <span className="message-time">{formatMessageClock(message.created_at)}</span>
          </div>
          <div className="message-bubble mine">
            {isFile ? (
              <>
                <a
                  className="file-message-card"
                  href={fileHref || "#"}
                  target="_blank"
                  rel="noreferrer"
                  download={message.file_name || true}
                >
                  <span className="file-message-icon">📄</span>
                  <span className="file-message-copy">
                    <strong>{message.file_name || "Attachment"}</strong>
                    <span>Download file</span>
                  </span>
                </a>
                {message.content && <div className="image-caption">{message.content}</div>}
              </>
            ) : (
              message.content && <div>{message.content}</div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
