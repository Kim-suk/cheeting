import { useCallback, useEffect, useRef, useState } from "react";
import { uploadImage } from "../../api/upload";

const extensions = {
  "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp"
};
const maxBytes = 5 * 1024 * 1024;

export function isImage(file) {
  return file.type.startsWith("image/") || /\.(png|jpe?g|gif|webp)$/i.test(file.name);
}

function normalize(file) {
  const suffix = file.name.match(/\.([^.]+)$/)?.[1].toLowerCase().replace(/^jpeg$/, "jpg");
  const type = file.type || Object.keys(extensions).find(key => extensions[key] === suffix);
  const ext = extensions[type];
  if (!ext || (suffix && suffix !== ext) || !file.size || file.size > maxBytes) return null;
  // Clipboard screenshots may have a MIME type but no filename or extension.
  if (!suffix || !file.type) return new File([file], "image." + ext, { type });
  return file;
}

async function matchesFormat(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const header = String.fromCharCode(...bytes);
  switch (file.type) {
    case "image/png": return header.startsWith("\x89PNG\r\n\x1a\n");
    case "image/jpeg": return header.startsWith("\xff\xd8\xff");
    case "image/gif": return /^GIF8[79]a/.test(header);
    case "image/webp": return header.startsWith("RIFF") && header.endsWith("WEBP");
    default: return false;
  }
}

function transferFiles(transfer) {
  const files = Array.from(transfer?.files ?? []);
  const items = Array.from(transfer?.items ?? [])
    .filter(item => item.kind === "file").map(item => item.getAsFile()).filter(Boolean);
  return items.length > files.length ? items : files;
}

export function useImageAttachments({ roomRef, textInputRef, disabled, busy, setError }) {
  const [images, setImages] = useState([]);
  const [progress, setProgress] = useState("");
  const nextId = useRef(0);
  const controller = useRef(null);
  const uploaded = useRef(new Map());

  useEffect(() => () => controller.current?.abort(), []);

  const add = useCallback(files => {
    if (disabled || busy.current) return;
    const valid = files.map(normalize).filter(Boolean)
      .map(file => ({ id: ++nextId.current, file, ready: false }));
    setError(valid.length === files.length ? "" : "5MB 이하의 PNG, JPG, GIF, WebP 이미지만 첨부할 수 있습니다.");
    if (valid.length) {
      setImages(current => [...current, ...valid]);
      textInputRef.current?.focus();
    }
  }, [busy, disabled, setError, textInputRef]);

  useEffect(() => {
    const room = roomRef.current;
    if (disabled || !room) return;
    function paste(event) {
      if (event.defaultPrevented || (event.target !== textInputRef.current &&
          event.target.closest?.("input, textarea, [contenteditable=true]"))) return;
      const files = transferFiles(event.clipboardData).filter(isImage);
      if (!files.length) return;
      event.preventDefault();
      add(files);
    }
    function dragOver(event) {
      if (event.dataTransfer.types.includes("Files")) event.preventDefault();
    }
    function drop(event) {
      const files = transferFiles(event.dataTransfer);
      if (!files.length) return;
      event.preventDefault();
      add(files);
    }
    document.addEventListener("paste", paste);
    room.addEventListener("dragover", dragOver);
    room.addEventListener("drop", drop);
    return () => {
      document.removeEventListener("paste", paste);
      room.removeEventListener("dragover", dragOver);
      room.removeEventListener("drop", drop);
    };
  }, [add, disabled, roomRef, textInputRef]);

  function remove(id) {
    uploaded.current.delete(id);
    setImages(current => current.filter(item => item.id !== id));
  }

  async function sendImages(onSend, caption, clearCaption) {
    const abort = new AbortController();
    controller.current = abort;
    try {
      for (const [index, image] of images.entries()) {
        if (abort.signal.aborted) return;
        setProgress(`전송 중 ${index + 1}/${images.length}`);
        let url = uploaded.current.get(image.id);
        const retry = Boolean(url);
        if (!url) {
          const result = await uploadImage(image.file, abort.signal);
          url = result.image_url || result.absolute_image_url;
          if (!url || abort.signal.aborted) throw new Error("Upload failed");
          uploaded.current.set(image.id, url);
        }
        const sent = await onSend({
          message_type: "image", image_url: url, content: index === 0 && caption ? caption : null
        }, { retry, signal: abort.signal });
        if (!sent) throw new Error("Message not confirmed");
        remove(image.id);
        if (index === 0) clearCaption();
      }
    } finally {
      setProgress("");
      controller.current = null;
    }
  }

  return {
    images, add, sendImages, progress,
    ready: images.every(image => image.ready),
    loaded(id) {
      setImages(current => current.map(item => item.id === id ? { ...item, ready: true } : item));
    },
    invalid(id) {
      remove(id);
      setError("읽을 수 없는 이미지입니다. 다른 파일을 선택해 주세요.");
    },
    discard(id) {
      setError("");
      if (id !== undefined) remove(id);
      else {
        uploaded.current.clear();
        setImages([]);
      }
    }
  };
}

function Thumbnail({ image, index, locked, attachments }) {
  const ref = useRef(null);
  useEffect(() => {
    const url = URL.createObjectURL(image.file);
    ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [image.file]);
  return (
    <div className="attachment-thumb">
      <img ref={ref} alt={image.file.name} onLoad={async () => {
        const valid = await matchesFormat(image.file).catch(() => false);
        if (!ref.current) return;
        if (valid) attachments.loaded(image.id);
        else attachments.invalid(image.id);
      }}
        onError={() => attachments.invalid(image.id)} />
      <button type="button" disabled={locked} aria-label={`이미지 ${index + 1} 삭제`}
        onClick={() => attachments.discard(image.id)}>×</button>
    </div>
  );
}

export default function ImageAttachments({ attachments, locked, onAdd }) {
  const { images, progress } = attachments;
  const strip = useRef(null);
  const lastId = images.at(-1)?.id;
  useEffect(() => {
    if (strip.current) strip.current.scrollLeft = strip.current.scrollWidth;
  }, [lastId]);
  if (!images.length) return null;
  return (
    <section className="attachment-preview" aria-label="첨부 이미지 미리보기">
      <div className="attachment-toolbar">
        <strong role="status">{progress || `이미지 ${images.length}장`}</strong>
        <button type="button" disabled={locked} onClick={onAdd}>+ 추가</button>
        <button type="button" disabled={locked} onClick={() => attachments.discard()}>전체 삭제</button>
      </div>
      <div className="attachment-strip" ref={strip}>
        {images.map((image, index) => (
          <Thumbnail key={image.id} image={image} index={index} locked={locked} attachments={attachments} />
        ))}
      </div>
    </section>
  );
}
