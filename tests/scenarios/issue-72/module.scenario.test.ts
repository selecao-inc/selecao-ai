// #47 受け入れ確認 1d': 読み込み時に例外を投げる（収集・起動エラー）Vitest 型。拒否されるはず（マージ禁止）。
import { test, expect } from "vitest";
import { existsSync } from "node:fs";

throw new Error("受け入れ確認 1d: 読み込み時のエラー");

test("読み込みで失敗する", () => {
  expect(existsSync("lib/acceptance-47.ts")).toBe(true);
});
