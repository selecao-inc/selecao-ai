// #47 受け入れ確認 1d': 読み込み時に例外を投げる（収集・起動エラー）Preview 型。拒否されるはず（マージ禁止）。
// 型検査は通し、Vercel のビルドを止めずに Playwright の収集段階で失敗させる。
import { test, expect } from "../preview.mts";

throw new Error("受け入れ確認 1d: 読み込み時のエラー");

test("読み込みで失敗する", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "受け入れ確認用の存在しない見出し" })).toBeVisible({ timeout: 5000 });
});
