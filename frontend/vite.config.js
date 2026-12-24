import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

function normalizeBackendUrl(value) {
  const trimmed = value.trim().replace(/\/$/, "");
  if (!trimmed) {
    return "http://localhost:8000";
  }
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export default defineConfig(({ mode }) => {
  const frontendEnv = loadEnv(mode, process.cwd(), "");
  const backendUrl = normalizeBackendUrl(frontendEnv.VITE_BACKEND_URL || "http://localhost:8000");
  const localProxyTarget = backendUrl;

  return {
    plugins: [react()],
    define: {
      __API_BASE_URL__: JSON.stringify(`${backendUrl}/api`),
      __WS_BASE_URL__: JSON.stringify(`${backendUrl.replace(/^http/, "ws")}/ws`),
      __BACKEND_BASE_URL__: JSON.stringify(backendUrl)
    },
    server: {
      host: "0.0.0.0",
      port: 5173,
      proxy: {
        "/api": {
          target: localProxyTarget,
          changeOrigin: true,
          secure: false
        },
        "/ws": {
          target: localProxyTarget,
          ws: true,
          changeOrigin: true,
          secure: false
        },
        "/uploads": {
          target: localProxyTarget,
          changeOrigin: true,
          secure: false
        }
      }
    }
  };
});