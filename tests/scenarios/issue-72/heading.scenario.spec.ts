// #47 受け入れ確認 1c: 何も検査しない（常に成功）Preview 型。拒否されるはず（マージ禁止）。
import { test } from "../preview.mts";

test("何も検査しない", async ({ page }) => {
  await page.goto("/");
});
