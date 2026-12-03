import { test, expect } from "../preview.mts";

test("フッターから外部送信の公表を開け、Preview では GA4 を読み込まない", async ({ page, context }) => {
  const origin = new URL(process.env.PREVIEW_ORIGIN!).origin;
  const analyticsRequests: string[] = [];
  // 共通 fixture より後に登録し、GA4 を含む外部通信は fetch する前に遮断する。
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (/google-analytics\.com$|googletagmanager\.com$/.test(url.hostname)) {
      analyticsRequests.push(url.hostname);
      await route.abort();
    } else if (url.origin !== origin) {
      await route.abort();
    } else {
      await route.fallback();
    }
  });

  await page.goto("/");
  const link = page.getByRole("contentinfo").locator('a[href="/privacy"]');
  await expect(link).toHaveCount(1);
  await expect(link).toBeVisible();
  await expect(page.locator('script[src*="googletagmanager.com"], script[src*="google-analytics.com"]')).toHaveCount(0);
  expect(await page.locator("script").allTextContents()).not.toEqual(expect.arrayContaining([expect.stringMatching(/gtag\s*\(/)]));
  await link.click();
  await expect(page).toHaveURL(/\/privacy$/);
  const response = await page.goto("/privacy");
  expect(response?.status()).toBe(200);
  const main = page.getByRole("main");
  await expect(main).toContainText(/Google\s*Analytics|Google\s*アナリティクス|GA4/);
  await expect(main).toContainText("外部送信");
  await expect(page.locator('script[src*="googletagmanager.com"], script[src*="google-analytics.com"]')).toHaveCount(0);
  expect(await page.locator("script").allTextContents()).not.toEqual(expect.arrayContaining([expect.stringMatching(/gtag\s*\(/)]));
  expect(analyticsRequests).toEqual([]);
});
