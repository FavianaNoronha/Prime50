import path from "node:path";
import { defineConfig } from "vitest/config";

const resolve = { alias: { "@": path.resolve("src"), "server-only": path.resolve("tests/empty.ts") } };
export default defineConfig({
  test: {
    projects: [
      { resolve, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      // One server and one database, so these files take turns.
      { resolve, test: { name: "api", include: ["tests/api/**/*.test.ts"], globalSetup: "tests/api/setup.ts", fileParallelism: false, testTimeout: 30_000, hookTimeout: 200_000 } },
    ],
  },
});
