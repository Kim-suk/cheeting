const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  (typeof __API_BASE_URL__ !== "undefined" ? __API_BASE_URL__ : "/api");
const wsBaseUrl =
  import.meta.env.VITE_WS_BASE_URL ||
  (typeof __WS_BASE_URL__ !== "undefined"
    ? __WS_BASE_URL__
    : `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}/ws`);

function deriveBackendBaseUrl() {
  if (import.meta.env.VITE_BACKEND_BASE_URL) {
    return import.meta.env.VITE_BACKEND_BASE_URL;
  }
  if (typeof __BACKEND_BASE_URL__ !== "undefined") {
    return __BACKEND_BASE_URL__;
  }
  if (apiBaseUrl.startsWith("http://") || apiBaseUrl.startsWith("https://")) {
    return apiBaseUrl.replace(/\/api$/, "");
  }
  return window.location.origin;
}

export const API_BASE_URL = apiBaseUrl;
export const WS_BASE_URL = wsBaseUrl;
export const BACKEND_BASE_URL = deriveBackendBaseUrl();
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
