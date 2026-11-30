// #47 受け入れ確認用（テスト用 base のみ。main には入れない）。常に成功する Vitest 型。
import { test, expect } from "vitest";
import { existsSync } from "node:fs";

test("トップページのソースがある", () => {
  expect(existsSync("app/page.tsx")).toBe(true);
});
