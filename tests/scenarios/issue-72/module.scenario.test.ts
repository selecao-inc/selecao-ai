// #47 受け入れ確認 1b: 実装前の状態として、わざと失敗する Vitest 型（マージ禁止）。
import { test, expect } from "vitest";
import { existsSync } from "node:fs";

test("未実装のモジュールがある", () => {
  expect(existsSync("lib/acceptance-47.ts")).toBe(true);
});
