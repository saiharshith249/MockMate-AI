import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The dev proxy is only a fallback for local development.
// Pages call the backend through src/services/api.js, which uses
// VITE_API_URL — the proxy target follows the same variable so
// local dev and the app code never disagree about the backend URL.
const apiTarget =
  process.env.VITE_API_URL || "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [react()],

  server: {
    port: 5177,

    proxy: {
      "/api": {
        target: apiTarget,
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
