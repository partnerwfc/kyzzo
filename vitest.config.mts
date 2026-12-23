import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  test: { env: loadEnv(mode, process.cwd(), "NEXT_PUBLIC_"), testTimeout: 30000 },
}));
