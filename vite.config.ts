import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  base: "./", // works from any GitHub Pages path
  test: { include: ["tests/**/*.test.ts"] },
});
