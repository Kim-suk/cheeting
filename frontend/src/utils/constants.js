export const BACKEND_BASE_URL = import.meta.env.VITE_BACKEND_URL;
export const API_BASE_URL = BACKEND_BASE_URL + "/api";
export const WS_BASE_URL = BACKEND_BASE_URL.replace(/^http/, "ws") + "/ws";
export const TOKEN_STORAGE_KEY = "chat_access_token";

export function resolveBackendAssetUrl(url) {
  if (!url) {
    return "";
  }

  const normalizedUrl = String(url).trim().replace(/\\/g, "/");
  if (!normalizedUrl) {
    return "";
  }

  if (normalizedUrl.startsWith("http://") || normalizedUrl.startsWith("https://")) {
    return normalizedUrl;
  }

  if (normalizedUrl.startsWith("/uploads/")) {
    return `${BACKEND_BASE_URL}${normalizedUrl}`;
  }

  if (normalizedUrl.startsWith("uploads/")) {
    return `${BACKEND_BASE_URL}/${normalizedUrl}`;
  }

  if (normalizedUrl.startsWith("/")) {
    return `${BACKEND_BASE_URL}${normalizedUrl}`;
  }

  return `${BACKEND_BASE_URL}/${normalizedUrl}`;
}
