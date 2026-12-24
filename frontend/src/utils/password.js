export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 32;
export const MAX_PASSWORD_BYTES = 72;

export function getPasswordBytes(password) {
  return new TextEncoder().encode(password).length;
}

export function validatePassword(password) {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상이어야 합니다.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `비밀번호는 ${MAX_PASSWORD_LENGTH}자 이하여야 합니다.`;
  }
  if (getPasswordBytes(password) > MAX_PASSWORD_BYTES) {
    return `비밀번호는 UTF-8 기준 ${MAX_PASSWORD_BYTES}바이트를 초과할 수 없습니다.`;
  }
  return "";
}
