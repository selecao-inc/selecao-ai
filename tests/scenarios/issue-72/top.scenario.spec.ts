// #47 受け入れ確認用（テスト用 base のみ。main には入れない）。常に成功する Preview 型。
import { test, expect } from "../preview.mts";

test("トップの見出しが表示される", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
