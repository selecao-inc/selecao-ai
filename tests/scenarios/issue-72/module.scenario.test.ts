// #47 受け入れ確認 1e: 終わらない待機（timeout）Vitest 型。拒否されるはず（マージ禁止）。
import { test, expect } from "vitest";

test("終わらない待機", async () => {
  await new Promise(() => {});
  expect(true).toBe(false);
});
