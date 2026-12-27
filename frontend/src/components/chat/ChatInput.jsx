import client from "../../api/client";
import { useEffect, useRef, useState } from "react";
import { uploadFile } from "../../api/upload";
import ImageAttachments, { isImage, useImageAttachments } from "./ImageAttachments";

const EMOJIS = [":)", "<3", "*", "!", "^_^", ":D", ";)", ":P"];

function gifSearchError(response) {
  if (response?.status === 503 && response.data?.detail === "GIF search is not configured") {
    return "서버에 GIPHY API 키가 설정되지 않았습니다. 관리자에게 문의해 주세요.";
  }
  if (response?.status === 401) return "로그인 후 다시 검색해 주세요.";
  if (response?.status === 429) return "GIF 검색 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.";
  if (response?.data?.detail === "GIPHY rejected the API key") return "GIPHY API 키 인증에 실패했습니다.";
  return "GIF를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";
}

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

export default function ChatInput({ onSend, disabled, roomRef, socketConnected }) {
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
  const busy = useRef(false);
  const attachments = useImageAttachments({ roomRef, textInputRef, disabled, busy, setError: setUploadError });
  const hasImages = attachments.images.length > 0;
  const locked = disabled || isUploading;

  useEffect(() => {
    if (hasImages) setShowGifPicker(false);
  }, [hasImages]);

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
    setIsGifLoading(true);
    setGifError("");
    const timer = window.setTimeout(async () => {
      try {
        const { data } = await client.get("/upload/gifs", {
          params: { q: query },
          signal: controller.signal
        });
        if (controller.signal.aborted) return;
        const results = Array.isArray(data.data) ? data.data : [];
        setGifResults(results.filter(gif => gif?.images?.original?.url));
      } catch (error) {
        if (!controller.signal.aborted) {
          setGifError(gifSearchError(error.response));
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
    if (disabled || busy.current || hasImages || !content.trim()) return;
    setUploadError("");
    if (await onSend({ content: content.trim(), message_type: "text" })) setContent("");
  }

  async function sendAttachments() {
    if (locked || busy.current || !hasImages || !attachments.ready) return;
    if (!socketConnected) {
      setUploadError("채팅 연결을 확인한 후 다시 전송해 주세요.");
      return;
    }
    busy.current = true;
    setIsUploading(true);
    setUploadError("");
    setShowEmojiPicker(false);
    try {
      await attachments.sendImages(onSend, content.trim(), () => setContent(""));
    } catch {
      setUploadError("전송을 확인하지 못했습니다. 남은 이미지를 다시 전송해 주세요.");
    } finally {
      busy.current = false;
      setIsUploading(false);
    }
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
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length || disabled || busy.current) return;
    const images = files.filter(isImage);
    if (images.length) {
      attachments.add(images);
      if (images.length !== files.length) setUploadError("일반 파일은 이미지와 별도로 첨부해 주세요.");
      return;
    }
    if (hasImages || files.length > 1) {
      setUploadError("일반 파일은 한 번에 하나씩 별도로 첨부해 주세요.");
      return;
    }

    busy.current = true;
    setUploadError("");
    setIsUploading(true);
    try {
      await sendAttachedFile(files[0]);
      setContent("");
    } catch (error) {
      console.error("Attachment upload failed", error);
      setUploadError("Attachment could not be uploaded.");
    } finally {
      busy.current = false;
      setIsUploading(false);
    }
  }

  async function handleGifSelect(gif) {
    const gifUrl = gif?.images?.original?.url;
    if (!gifUrl || locked || busy.current || hasImages) {
      return;
    }
    busy.current = true;
    setIsUploading(true);
    setUploadError("");
    try {
      const confirmed = await onSend({
        content: content.trim() || null,
        message_type: "image",
        image_url: gifUrl
      }, { retry: false });
      if (confirmed) {
        setContent("");
        setShowGifPicker(false);
      } else {
        setUploadError("GIF 전송을 확인하지 못했습니다. 채팅 연결을 확인해 주세요.");
      }
    } finally {
      busy.current = false;
      setIsUploading(false);
    }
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
    <div className="chat-composer">
      <ImageAttachments attachments={attachments} locked={locked} onAdd={() => fileInputRef.current?.click()} />
      {uploadError && <div className="chat-upload-error" role="alert">{uploadError}</div>}
      <form className="chat-input-form" onSubmit={handleSubmit}>
        <div className="chat-input-actions">
          <button
            className="chat-tool-button"
            onClick={() => setShowGifPicker((current) => !current)}
            type="button"
            disabled={locked || hasImages}
            title="GIF"
            aria-label="Open GIF search"
          >
            <PlusIcon />
          </button>
          <button
            className="chat-tool-button"
            onClick={() => setShowEmojiPicker((current) => !current)}
            type="button"
            disabled={locked}
            title="Emoji"
            aria-label="Open emoji picker"
          >
            <SmileIcon />
          </button>
          <button
            className="chat-tool-button"
            onClick={() => fileInputRef.current?.click()}
            type="button"
            disabled={locked}
            title="Attach file"
            aria-label="Attach file"
          >
            <FileIcon />
          </button>
          {showGifPicker && !hasImages && (
            <div className="gif-picker" ref={gifPanelRef}>
              <div className="gif-picker-header">
                <strong>Search GIFs</strong>
                <span>GIPHY</span>
              </div>
              <input
                className="gif-search-input"
                value={gifQuery}
                maxLength={200}
                onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }}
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
                    disabled={locked}
                    onClick={() => handleGifSelect(gif)}
                  >
                    <img src={gif.images.fixed_height_small?.url || gif.images.fixed_height?.url || gif.images.original.url}
                      alt={gif.title || "GIF"} loading="lazy" />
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
          disabled={locked}
        />
        <button className="send-button compact" type={hasImages ? "button" : "submit"}
          onClick={hasImages ? sendAttachments : undefined}
          disabled={locked || (hasImages ? !attachments.ready : !content.trim())}>
          {isUploading ? "전송 중" : "Send"}
        </button>
        <input
          hidden
          ref={fileInputRef}
          type="file"
          multiple
          accept={hasImages ? "image/*" : "image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.txt,.csv,.hwp,.hwpx"}
          onChange={handleAttachmentChange}
        />
      </form>
    </div>
  );
}
