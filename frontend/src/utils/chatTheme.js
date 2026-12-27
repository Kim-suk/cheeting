export const palettes = {
  기본: ["#ffffff", "#1f6fb2", "#ffffff", "#eef4fb", "#173250"],
  "포근한 봄": ["#bacee0", "#ffe55b", "#302a19", "#ffffff", "#242c36"],
  복숭아: ["#fae9e5", "#f6b7af", "#512b31", "#fffdf9", "#533e3c"],
  숲속: ["#e1ebe3", "#336756", "#ffffff", "#fbfdf7", "#243d36"],
  밤하늘: ["#20273b", "#b8b5fc", "#242140", "#39445c", "#f3f6fc"]
};

export const fonts = {
  기본: "inherit",
  고딕: '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif',
  명조: '"Batang", "AppleMyungjo", "Noto Serif KR", serif',
  둥근체: '"Gulim", "Apple SD Gothic Neo", sans-serif',
  고정폭: 'Consolas, "D2Coding", monospace'
};

export const colorKeys = ["background", "mine", "myText", "theirs", "theirText"];
export function paletteColors(values) {
  return Object.fromEntries(colorKeys.map((key, i) => [key, values[i]]));
}
export const defaultTheme = { ...paletteColors(palettes.기본), font: "기본", size: 16, image: "" };

// Keep background photos on this device, outside the public chat attachment bucket.
export async function prepareBackground(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw new Error("10MB 이하의 JPG, PNG, WebP 이미지를 선택해 주세요.");
  }
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("이미지를 읽을 수 없습니다.");
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    for (const limit of [1440, 1080, 720, 480]) {
      const scale = Math.min(1, limit / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const image = canvas.toDataURL("image/webp", 0.82);
      if (image.length <= 350000 && validImage(image)) return image;
    }
    throw new Error("더 작은 이미지를 선택해 주세요.");
  } finally {
    bitmap.close();
  }
}

function validImage(image) {
  return typeof image === "string" && image.length <= 350000 &&
    /^data:image\/(webp|png);base64,[a-zA-Z0-9+/]+={0,2}$/.test(image);
}

function validTheme(value) {
  return value && colorKeys.every(key => /^#[0-9a-f]{6}$/i.test(value[key])) &&
    Object.hasOwn(fonts, value.font) && Number.isInteger(value.size) && value.size >= 12 && value.size <= 24;
}

export function readThemes(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return Object.fromEntries(Object.entries(saved ?? {}).filter(([scope, value]) =>
      /^(all|[0-9]+)$/.test(scope) && validTheme(value)));
  } catch {
    return {};
  }
}

function luminance(hex) {
  const values = hex.slice(1).match(/../g).map(pair => {
    const v = parseInt(pair, 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
}

export function contrast(a, b) {
  const ratio = (luminance(a) + 0.05) / (luminance(b) + 0.05);
  return Math.max(ratio, 1 / ratio);
}

export function themeStyle(theme) {
  if (!theme) return {};
  const dark = luminance(theme.background) < 0.18;
  return {
    "--chat-bg": theme.background,
    "--chat-image": validImage(theme.image) ? 'url("' + theme.image + '")' : "none",
    "--meta-bg": theme.image ? theme.background : "transparent",
    "--mine-bg": theme.mine, "--mine-text": theme.myText,
    "--theirs-bg": theme.theirs, "--theirs-text": theme.theirText,
    "--bubble-font": fonts[theme.font], "--bubble-size": theme.size + "px",
    "--chat-time": theme.background === defaultTheme.background ? "#6b7280" : dark ? "#e8edf7" : "#414957",
    "--chat-unread": theme.background === defaultTheme.background ? "#f5c400" : dark ? "#ffe063" : "#845900",
    "--file-card-bg": "color-mix(in srgb, currentColor 9%, transparent)",
    "--file-hint": "currentColor"
  };
}
