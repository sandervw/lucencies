import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** Builds the React SPA and the Worker in one pass. */
export default defineConfig({
  plugins: [react(), cloudflare()],
});
