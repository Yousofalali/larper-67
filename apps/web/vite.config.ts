/// <reference types="vitest/config" />
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Production gateway — dev proxy target so the console runs against real
// production data while developing (see docs/lane-notes/lane-c-console.md).
const GATEWAY_ORIGIN = "https://larper67-gateway.v-f91.workers.dev";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/v1": { target: GATEWAY_ORIGIN, changeOrigin: true },
      "/healthz": { target: GATEWAY_ORIGIN, changeOrigin: true },
    },
  },
  build: {
    outDir: "dist",
    sourcemap: true,
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
