// #47 受け入れ確認 1f: 共通 fixture を使わず @playwright/test を直接 import する Preview 型。拒否されるはず（マージ禁止）。
// Vitest 型は 1b のわざと失敗するものに戻し、Preview 型だけで拒否されることを確かめる。
import { test, expect } from "@playwright/test";

test("存在しない見出しを探す（fixture なし）", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "受け入れ確認用の存在しない見出し" })).toBeVisible({ timeout: 5000 });
});
