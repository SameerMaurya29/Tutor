import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // The app tsconfig uses jsx: "preserve" for Next.js; Vitest's Oxc
  // transform needs an explicit runtime for the React component tests.
  oxc: { jsx: { runtime: "automatic", importSource: "react" } },
  test: {
    environment: "node",
    include: ["src/tests/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/tests/setup.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
});
