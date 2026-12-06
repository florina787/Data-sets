/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

// Relative base + hash routing: the build works at /Bea/cloud-architecture/ or any other path without rewrites.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwind()],
  server: { fs: { allow: [".."] } }, // pricing and scaling config live in ../config
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: { output: { manualChunks: (id) => (id.includes("node_modules/recharts") || id.includes("node_modules/d3-") ? "charts" : undefined) } },
  },
  test: { environment: "jsdom", setupFiles: ["src/test-setup.ts"], css: false },
});
