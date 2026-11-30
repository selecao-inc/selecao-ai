// #47 受け入れ確認 1b: 実装前の状態として、わざと失敗する Preview 型（マージ禁止）。
import { test, expect } from "../preview.mts";

test("未実装の見出しが表示される", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "受け入れ確認用の存在しない見出し" })).toBeVisible({ timeout: 5_000 });
});
