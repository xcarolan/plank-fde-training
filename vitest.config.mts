import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Tests never touch the on-disk database.
  test: {
    env: { DATABASE_URL: "memory://" },
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
