import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
export default defineConfig({
  base: "/Rapport-MetaReal/",
  plugins: [react()],
  test: { include: ["tests/**/*.test.{ts,tsx}"] },
  build: { chunkSizeWarningLimit: 780 },
});
