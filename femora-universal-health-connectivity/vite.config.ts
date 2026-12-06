/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

// GitHub Pages serves the site from /<repository>/. BASE_PATH lets a fork or a custom domain override it.
const base = process.env.BASE_PATH ?? "/femora-universal-health-connectivity/";

export default defineConfig({
  base,
  plugins: [react(), tailwind()],
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: { output: { manualChunks: (id) => (id.includes("node_modules/three") ? "three" : id.includes("node_modules/recharts") || id.includes("node_modules/d3-") ? "charts" : undefined) } },
  },
  test: { environment: "jsdom", setupFiles: ["src/test-setup.ts"], css: false },
});
