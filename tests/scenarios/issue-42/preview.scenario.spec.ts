import { test, expect } from "../preview.mts";
import { markers, validInput } from "./input";

// Preview では送信を無効にしている（#40 の設定契約。大野の決定 2026-12-25）ので、
// 有効な入力を同じ origin のページから送っても 200 を返さない。
// 拒否の理由は、送信無効の 503 か、BotID・origin の 403 のどちらか（順番は固定しない）。
// 404・405・500 など、受け口が無い・壊れている状態は合格にしない。
test("Preview では有効な入力でも 200 を返さず、no-store で入力値を返さない", async ({ page }) => {
  await page.goto("/");
  const result = await page.evaluate(async (body) => {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: response.status, cacheControl: response.headers.get("cache-control") ?? "", text: await response.text() };
  }, validInput());
  expect([403, 503]).toContain(result.status);
  expect(result.cacheControl).toMatch(/(^|,)\s*no-store\s*(,|$)/i);
  for (const marker of Object.values(markers)) expect(result.text.includes(marker)).toBe(false);
});
