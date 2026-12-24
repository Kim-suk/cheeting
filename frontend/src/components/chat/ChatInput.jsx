import { useEffect, useRef, useState } from "react";
import { uploadFile, uploadImage } from "../../api/upload";

const EMOJIS = [":)", "<3", "*", "!", "^_^", ":D", ";)", ":P"];
const GIPHY_API_KEY = "uKeNNSJeKHEn2W6Am07nfCWBDEpjhZrX";

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function SmileIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="9" cy="10" r="1" fill="currentColor" />
      <circle cx="15" cy="10" r="1" fill="currentColor" />
      <path d="M8.5 14.2c.9 1.1 2.1 1.7 3.5 1.7s2.6-.6 3.5-1.7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function FileIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 4.8h7l4 4V19a1.2 1.2 0 0 1-1.2 1.2H7A1.2 1.2 0 0 1 5.8 19V6A1.2 1.2 0 0 1 7 4.8Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M14 4.8V9h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

export default function ChatInput({ onSend, disabled }) {
  const [content, setContent] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [gifQuery, setGifQuery] = useState("");
  const [gifResults, setGifResults] = useState([]);
  const [isGifLoading, setIsGifLoading] = useState(false);
  const [gifError, setGifError] = useState("");
  const fileInputRef = useRef(null);
  const textInputRef = useRef(null);
  const gifPanelRef = useRef(null);

  useEffect(() => {
    if (!showGifPicker) {
      return undefined;
    }

    function handleOutsideClick(event) {
      if (!gifPanelRef.current?.contains(event.target)) {
        setShowGifPicker(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setShowGifPicker(false);
      }
    }

    window.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [showGifPicker]);

  useEffect(() => {
    if (!showGifPicker) {
      return undefined;
    }

    const query = gifQuery.trim() || "welcome";
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsGifLoading(true);
      setGifError("");
      try {
        const response = await fetch(
          `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(query)}&limit=20`,
          { signal: controller.signal }
        );
        if (!response.ok) {
          throw new Error(`GIPHY request failed: ${response.status}`);
        }
        const data = await response.json();
        setGifResults(Array.isArray(data.data) ? data.data : []);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("GIF search failed", error);
          setGifError("GIF search could not be completed.");
          setGifResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsGifLoading(false);
        }
      }
    }, 260);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [gifQuery, showGifPicker]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!content.trim() || disabled) {
      return;
    }
    setUploadError("");
    await onSend({ content: content.trim(), message_type: "text" });
    setContent("");
  }

  async function sendImageFile(file) {
    if (import.meta.env.DEV) {
      console.debug("[ChatInput] preparing image upload", {
        name: file.name,
        type: file.type,
        size: file.size
      });
    }

    const uploadResult = await uploadImage(file);
    const nextImageUrl = uploadResult.image_url || uploadResult.absolute_image_url;
    if (import.meta.env.DEV) {
      console.debug("[ChatInput] upload result", uploadResult);
      console.debug("[ChatInput] final image_url", nextImageUrl);
    }
    if (!nextImageUrl) {
      throw new Error("Missing image_url in upload response");
    }
    await onSend({
      content: content.trim() || null,
      message_type: "image",
      image_url: nextImageUrl
    });
  }

  async function sendAttachedFile(file) {
    const uploadResult = await uploadFile(file);
    await onSend({
      content: content.trim() || null,
      message_type: "file",
      file_url: uploadResult.file_url || uploadResult.absolute_file_url,
      file_name: uploadResult.file_name
    });
  }

  async function handleAttachmentChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || disabled) {
      return;
    }

    setUploadError("");
    setIsUploading(true);
    try {
      if (file.type.startsWith("image/")) {
        await sendImageFile(file);
      } else {
        await sendAttachedFile(file);
      }
      setContent("");
    } catch (error) {
      console.error("Attachment upload failed", error);
      setUploadError("Attachment could not be uploaded.");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleGifSelect(gif) {
    const gifUrl = gif?.images?.original?.url;
    if (!gifUrl || disabled) {
      return;
    }
    if (import.meta.env.DEV) {
      console.debug("[ChatInput] send GIF", {
        gifId: gif.id,
        gifUrl
      });
    }
    await onSend({
      content: content.trim() || null,
      message_type: "image",
      image_url: gifUrl
    });
    setContent("");
    setShowGifPicker(false);
  }

  function insertEmoji(emoji) {
    const input = textInputRef.current;
    if (!input) {
      setContent((current) => `${current}${emoji}`);
      setShowEmojiPicker(false);
      return;
    }

    const start = input.selectionStart ?? content.length;
    const end = input.selectionEnd ?? content.length;
    const nextValue = `${content.slice(0, start)}${emoji}${content.slice(end)}`;
    setContent(nextValue);
    setShowEmojiPicker(false);

    requestAnimationFrame(() => {
      input.focus();
      const cursorPosition = start + emoji.length;
      input.setSelectionRange(cursorPosition, cursorPosition);
    });
  }

  return (
    <form className="chat-input-form" onSubmit={handleSubmit}>
      <div className="chat-input-actions">
        <button
          className="chat-tool-button"
          onClick={() => setShowGifPicker((current) => !current)}
          type="button"
          disabled={disabled}
          title="GIF"
          aria-label="Open GIF search"
        >
          <PlusIcon />
        </button>
        <button
          className="chat-tool-button"
          onClick={() => setShowEmojiPicker((current) => !current)}
          type="button"
          disabled={disabled}
          title="Emoji"
          aria-label="Open emoji picker"
        >
          <SmileIcon />
        </button>
        <button
          className="chat-tool-button"
          onClick={() => fileInputRef.current?.click()}
          type="button"
          disabled={disabled || isUploading}
          title="Attach file"
          aria-label="Attach file"
        >
          <FileIcon />
        </button>
        {showGifPicker && (
          <div className="gif-picker" ref={gifPanelRef}>
            <div className="gif-picker-header">
              <strong>Search GIFs</strong>
              <span>GIPHY</span>
            </div>
            <input
              className="gif-search-input"
              value={gifQuery}
              onChange={(event) => setGifQuery(event.target.value)}
              placeholder="Search for a GIF"
              autoFocus
            />
            <div className="gif-results-grid">
              {isGifLoading && <div className="gif-picker-state">Loading GIFs...</div>}
              {!isGifLoading && gifError && <div className="gif-picker-state error">{gifError}</div>}
              {!isGifLoading && !gifError && gifResults.map((gif) => (
                <button
                  key={gif.id}
                  className="gif-result-button"
                  type="button"
                  onClick={() => handleGifSelect(gif)}
                >
                  <img src={gif.images.fixed_height.url} alt={gif.title || "GIF"} loading="lazy" />
                </button>
              ))}
              {!isGifLoading && !gifError && !gifResults.length && (
                <div className="gif-picker-state">No GIFs found.</div>
              )}
            </div>
          </div>
        )}
        {showEmojiPicker && (
          <div className="emoji-picker">
            {EMOJIS.map((emoji) => (
              <button key={emoji} className="emoji-option" type="button" onClick={() => insertEmoji(emoji)}>
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>
      <input
        ref={textInputRef}
        className="chat-input"
        value={content}
        onChange={(event) => setContent(event.target.value)}
        placeholder="Write a message"
        disabled={disabled}
      />
      <button className="send-button compact" type="submit" disabled={disabled || !content.trim()}>
        Send
      </button>
      {uploadError && <div className="chat-upload-error">{uploadError}</div>}
      <input
        hidden
        ref={fileInputRef}
        type="file"
        accept="image/*,.gif,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.txt,.csv,.hwp,.hwpx"
        onChange={handleAttachmentChange}
      />
    </form>
  );
}
