/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: process.env.GH_PAGES ? "/quizforge/" : "/",
  plugins: [react()],
  server: { proxy: { "/api": "http://localhost:8787" } },
  test: { environment: "jsdom", setupFiles: ["./test/setup.ts"], globals: true },
});
