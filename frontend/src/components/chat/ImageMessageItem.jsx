import { useEffect, useState } from "react";
import { resolveBackendAssetUrl } from "../../utils/constants";
import { formatMessageClock } from "../../utils/date";

export default function ImageMessageItem({ message, isMine }) {
  const statusCount = isMine ? (message.unread_count || 0) : 0;
  const imageSrc = resolveBackendAssetUrl(message.image_url);
  const senderName = message.sender?.nickname || "Unknown";
  const [hasImageError, setHasImageError] = useState(false);

  useEffect(() => {
    setHasImageError(false);
  }, [imageSrc]);

  if (import.meta.env.DEV) {
    console.debug("[ImageMessageItem] render", {
      messageId: message.id,
      image_url: message.image_url,
      imageSrc
    });
  }

  return (
    <div className={`message-row ${isMine ? "mine" : "theirs"}`}>
      {!isMine && (
        <>
          <div className="message-bubble theirs">
            <div className="message-sender">{senderName}</div>
            {imageSrc && !hasImageError ? (
              <a href={imageSrc} target="_blank" rel="noreferrer" className="chat-image-link">
                <img
                  className="chat-image"
                  src={imageSrc}
                  alt="attachment"
                  loading="lazy"
                  onError={() => {
                    setHasImageError(true);
                    console.error("[ImageMessageItem] image load failed", {
                      messageId: message.id,
                      image_url: message.image_url,
                      imageSrc
                    });
                  }}
                />
              </a>
            ) : (
              <div className="image-fallback">
                <strong>Image unavailable</strong>
                <span>{imageSrc || message.image_url || "Missing image URL"}</span>
              </div>
            )}
            {message.content && <div className="image-caption">{message.content}</div>}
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
            {imageSrc && !hasImageError ? (
              <a href={imageSrc} target="_blank" rel="noreferrer" className="chat-image-link">
                <img
                  className="chat-image"
                  src={imageSrc}
                  alt="attachment"
                  loading="lazy"
                  onError={() => {
                    setHasImageError(true);
                    console.error("[ImageMessageItem] image load failed", {
                      messageId: message.id,
                      image_url: message.image_url,
                      imageSrc
                    });
                  }}
                />
              </a>
            ) : (
              <div className="image-fallback">
                <strong>Image unavailable</strong>
                <span>{imageSrc || message.image_url || "Missing image URL"}</span>
              </div>
            )}
            {message.content && <div className="image-caption">{message.content}</div>}
          </div>
        </>
      )}
    </div>
  );
}
