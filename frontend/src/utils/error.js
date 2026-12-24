function normalizeValidationMessage(message) {
  if (message === "String should have at least 2 characters") {
    return "닉네임은 2자 이상 입력해주세요.";
  }
  return message;
}

export function getErrorMessage(error, fallbackMessage) {
  const detail = error?.response?.data?.detail;

  if (typeof detail === "string") {
    return normalizeValidationMessage(detail);
  }

  if (Array.isArray(detail)) {
    const firstMessage = detail
      .map((item) => {
        if (typeof item === "string") {
          return item;
        }
        if (typeof item?.msg === "string") {
          return item.msg;
        }
        return "";
      })
      .find(Boolean);

    if (firstMessage) {
      return normalizeValidationMessage(firstMessage);
    }
  }

  if (detail && typeof detail === "object") {
    if (typeof detail.msg === "string") {
      return normalizeValidationMessage(detail.msg);
    }
    return fallbackMessage;
  }

  return fallbackMessage;
}
