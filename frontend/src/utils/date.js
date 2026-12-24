const kstFormatter = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
});

function parseDateValue(value) {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === "string") {
    const normalized = value.trim();
    const shouldTreatAsUtc = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(normalized);
    const parsed = new Date(shouldTreatAsUtc ? `${normalized}Z` : normalized);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function getMessageDate(value) {
  return parseDateValue(value);
}

export function formatMessageTime(value) {
  const date = parseDateValue(value);
  if (!date) {
    return "";
  }
  return kstFormatter.format(date).replace(/\.\s/g, ".").replace(/\.$/, "");
}

const messageClockFormatter = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  hour: "numeric",
  minute: "2-digit",
  hour12: true
});

export function formatMessageClock(value) {
  const date = parseDateValue(value);
  if (!date) {
    return "";
  }
  return messageClockFormatter.format(date);
}

const dayLabelFormatter = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "long",
  day: "numeric",
  weekday: "long"
});

function getKstDayKey(value) {
  const date = parseDateValue(value);
  if (!date) {
    return "";
  }
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

export function isSameMessageDay(left, right) {
  return getKstDayKey(left) !== "" && getKstDayKey(left) === getKstDayKey(right);
}

export function formatMessageDayLabel(value) {
  const date = parseDateValue(value);
  if (!date) {
    return "";
  }

  const today = new Date();
  const todayKey = getKstDayKey(today);
  const targetKey = getKstDayKey(date);

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getKstDayKey(yesterday);

  if (targetKey === todayKey) {
    return "오늘";
  }

  if (targetKey === yesterdayKey) {
    return "어제";
  }

  return dayLabelFormatter.format(date);
}
