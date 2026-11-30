// #47 受け入れ確認 1d: 存在しないモジュールの import（収集エラー）Preview 型。拒否されるはず（マージ禁止）。
import { test, expect } from "../preview.mts";
import { missing } from "./does-not-exist";

test("存在しないモジュールを使う", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(String(missing))).toBeVisible();
});
