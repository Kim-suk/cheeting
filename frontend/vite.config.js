import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode, command }) => {
  const { VITE_BACKEND_URL } = loadEnv(mode, process.cwd(), "VITE_");
  const production = command === "build" || mode === "production";
  const value = VITE_BACKEND_URL?.trim() || (production ? "" : "http://localhost:8000");
  if (!URL.canParse(value)) throw new Error("Set VITE_BACKEND_URL to the backend origin");
  const url = new URL(value);
  const local = /^(localhost|127\..*|0\.0\.0\.0|\[::1\])$/i.test(url.hostname);
  if (!/^https?:$/.test(url.protocol) || url.pathname !== "/" || url.search || url.hash ||
      url.username || url.password || (production && (url.protocol !== "https:" || local))) {
    throw new Error("Invalid VITE_BACKEND_URL (production requires a public HTTPS origin without /api)");
  }
  const backendUrl = url.origin;

  return {
    plugins: [react()],
    define: {
      "import.meta.env.VITE_BACKEND_URL": JSON.stringify(backendUrl)
    },
    server: {
      host: "0.0.0.0",
      port: 5173,
      proxy: {
        "/api": {
          target: backendUrl,
          changeOrigin: true,
          secure: false
        },
        "/ws": {
          target: backendUrl,
          ws: true,
          changeOrigin: true,
          secure: false
        },
        "/uploads": {
          target: backendUrl,
          changeOrigin: true,
          secure: false
        }
      }
    }
  };
});