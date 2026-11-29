import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  base: "./", // works from any GitHub Pages path
  build: { target: "es2022" }, // harfbuzzjs uses top-level await
  test: { include: ["tests/**/*.test.ts"] },
});
