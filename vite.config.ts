import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { API_PORT } from "./src/server/config.ts";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // Same-origin in the browser, so no CORS and cookies just work.
    proxy: { "/api": `http://localhost:${API_PORT}` },
  },
});
