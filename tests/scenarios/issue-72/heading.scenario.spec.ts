// #47 受け入れ確認 1e: 終わらない待機（timeout）Preview 型。拒否されるはず（マージ禁止）。
import { test, expect } from "../preview.mts";

test("終わらない待機", async ({ page }) => {
  await page.goto("/");
  await new Promise(() => {});
  expect(true).toBe(false);
});
