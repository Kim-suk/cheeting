import { useState } from "react";
import { colorKeys, contrast, defaultTheme, fonts, paletteColors, palettes, prepareBackground, themeStyle } from "../../utils/chatTheme";

function Editor({ scope, themes, onSave }) {
  const inherited = scope === "all" ? defaultTheme : themes.all ?? defaultTheme;
  const initial = themes[scope] ?? inherited;
  const [draft, setDraft] = useState(initial);
  const [reset, setReset] = useState(false);
  const [status, setStatus] = useState("");
  const [loadingImage, setLoadingImage] = useState(false);
  const lowContrast = contrast(draft.mine, draft.myText) < 4.5 || contrast(draft.theirs, draft.theirText) < 4.5;

  function change(values) {
    setDraft(current => ({ ...current, ...values }));
    setReset(false);
    setStatus("");
  }

  async function selectImage(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    setLoadingImage(true);
    setStatus("");
    try {
      change({ image: await prepareBackground(file) });
    } catch (error) {
      setStatus(error.message);
    } finally {
      setLoadingImage(false);
    }
  }

  function save() {
    const next = { ...themes };
    if (reset) delete next[scope];
    else next[scope] = draft;
    setStatus(onSave(next) ? "저장했습니다." : "저장하지 못했습니다. 브라우저 저장 공간과 권한을 확인해 주세요.");
  }

  function color(label, key) {
    return (
      <label className="appearance-color">
        <span>{label}</span>
        <input type="color" aria-label={label} value={draft[key]} onChange={e => change({ [key]: e.target.value })} />
      </label>
    );
  }

  return (
    <>
      <div className="appearance-preview" style={themeStyle(draft)} aria-label="채팅 미리보기">
        <div className="message-row theirs">
          <div className="message-bubble theirs"><div className="message-sender">친구</div>오늘 산책할까?</div>
          <span className="message-time">오후 3:12</span>
        </div>
        <div className="message-row mine">
          <span className="message-time">오후 3:13</span>
          <div className="message-bubble mine">좋아! 공원에서 만나자</div>
        </div>
      </div>
      <div className="appearance-presets" role="group" aria-label="테마 선택">
        {Object.entries(palettes).map(([name, colors]) => (
          <button key={name} type="button" aria-pressed={colorKeys.every((k, i) => draft[k] === colors[i])}
            onClick={() => change(paletteColors(colors))}>
            <span style={{ background: colors[0] }}>
              <i style={{ background: colors[3] }} /><i style={{ background: colors[1] }} />
            </span>
            {name}
          </button>
        ))}
      </div>
      <div className="appearance-controls">
        <div className="appearance-image">
          <label>배경 이미지
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={loadingImage} onChange={selectImage} />
          </label>
          {loadingImage && <small role="status">이미지 준비 중…</small>}
          {draft.image && <button type="button" disabled={loadingImage} onClick={() => change({ image: "" })}>이미지 제거</button>}
        </div>
        {color("채팅방 배경", "background")}
        <label>글꼴
          <select value={draft.font} onChange={e => change({ font: e.target.value })}>
            {Object.keys(fonts).map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        {color("내 말풍선", "mine")}
        {color("내 글자", "myText")}
        {color("상대 말풍선", "theirs")}
        {color("상대 글자", "theirText")}
        <label className="appearance-size">글자 크기
          <input type="range" min="12" max="24" value={draft.size} onChange={e => change({ size: Number(e.target.value) })} />
          <output>{draft.size}px</output>
        </label>
      </div>
      {lowContrast && <small>말풍선과 글자 색이 비슷해 읽기 어려울 수 있어요.</small>}
      <div className="appearance-actions">
        <button type="button" disabled={loadingImage} onClick={() => { setDraft(inherited); setReset(true); setStatus("저장하면 적용됩니다."); }}>
          {scope === "all" ? "기본값 복원" : "전체 설정 따르기"}
        </button>
        <span role="status">{status}</span>
        <button type="button" disabled={loadingImage} className="appearance-save" onClick={save}>저장</button>
      </div>
    </>
  );
}

export default function ChatAppearance({ room, themes, onSave }) {
  const [scope, setScope] = useState("all");
  return (
    <section className="appearance">
      <div className="appearance-heading">
        <h3>채팅방 꾸미기</h3>
        <select aria-label="적용할 채팅방" value={scope} onChange={e => setScope(e.target.value)}>
          <option value="all">전체 채팅방</option>
          {room && <option value={room.id}>현재 방만 · {room.name || "현재 대화"}</option>}
        </select>
      </div>
      <small>이 브라우저에서 내 계정에만 적용됩니다. 방별 설정이 전체 설정보다 우선합니다.</small>
      <Editor key={scope} scope={scope} themes={themes} onSave={onSave} />
    </section>
  );
}
