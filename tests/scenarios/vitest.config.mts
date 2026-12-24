import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // head の別バージョンや偽の vitest をテストから import させない。
    alias: [
      // runner は対象 checkout を cwd にする。設定ファイルのある base へ解決しない。
      { find: /^@\//, replacement: resolve(process.cwd()) + "/" },
      { find: /^vitest$/, replacement: fileURLToPath(import.meta.resolve("vitest")) },
      { find: /^\.\.\/terraform\.mts$/, replacement: fileURLToPath(new URL("../../.github/scripts/terraform-scenario.mts", import.meta.url)) },
    ],
  },
  test: {
    environment: "node",
    include: ["tests/scenarios/issue-*/*.scenario.test.ts", "tests/scenarios/issue-*/**/*.scenario.test.ts"],
    reporters: [fileURLToPath(new URL("./vitest-reporter.mts", import.meta.url))],
    testTimeout: 15_000,
    hookTimeout: 15_000,
    retry: 0,
    allowOnly: false,
    silent: true,
    disableConsoleIntercept: false,
  },
});
