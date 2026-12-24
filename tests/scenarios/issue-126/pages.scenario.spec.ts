import { test, expect } from "../preview.mts";

const services = {
  ai: "AI導入・業務自動化・効率化",
  it: "社内システム対応",
  web: "システム・Web開発",
  security: "セキュリティ顧問・相談",
  advisor: "IT顧問・相談",
  team: "開発チームへの参画",
};

// URL・文言・クラスは #126 と確定デザインの入口を使う。
// 共通 Header/Footer のリンクや Scroller 単体の実装はここでは検査しない。
for (const [id, name] of Object.entries(services)) {
  test(`${id}: 固有の見出しと主要セクションが表示される`, async ({ page }) => {
    expect((await page.goto(`/services/${id}`))?.status()).toBe(200);
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
    for (const title of ["ご依頼の前と後", "主な対応内容", "ご依頼の流れ", "料金の目安", "ほかのサービス"]) {
      await expect(main.getByRole("heading", { name: title, exact: true })).toBeVisible();
    }
  });

  test(`${id}: PCの比較はいま・これからの2列`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    expect((await page.goto(`/services/${id}`))?.status()).toBe(200);
    const comparison = page.getByRole("main").locator(".ds-ba");
    const before = comparison.locator(".ds-ba__col--before");
    const after = comparison.locator(".ds-ba__col--after");
    await expect(before.getByText("いま", { exact: true })).toBeVisible();
    await expect(after.getByText("これから", { exact: true })).toBeVisible();
    const left = await before.boundingBox();
    const right = await after.boundingBox();
    expect(left).not.toBeNull();
    expect(right).not.toBeNull();
    expect(left!.x + left!.width).toBeLessThanOrEqual(right!.x + 1);
    expect(Math.abs(left!.y - right!.y)).toBeLessThanOrEqual(1);
  });

  test(`${id}: ページ固有の問い合わせリンクにservice IDが付く`, async ({ page }) => {
    expect((await page.goto(`/services/${id}`))?.status()).toBe(200);
    const links = page.getByRole("main").locator('a[href^="/contact"]');
    expect(await links.count()).toBeGreaterThan(0);
    for (const link of await links.all()) {
      const url = new URL((await link.getAttribute("href"))!, page.url());
      expect(url.pathname).toBe("/contact");
      expect(url.searchParams.getAll("service")).toEqual([id]);
    }
  });

  for (const side of ["before", "after"]) {
    test(`${id}: 390pxの${side}を矢印で送り端で無効になる`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      expect((await page.goto(`/services/${id}`))?.status()).toBe(200);
      const col = page.getByRole("main").locator(`.ds-ba__col--${side}`);
      await expect(col).toBeVisible();
      const track = col.locator(".ds-scroller__track");
      const cards = col.locator(".ds-ba__card");
      const count = await cards.count();
      expect(count).toBeGreaterThan(1);
      await expect(col.locator(".ds-ba__card-label")).toHaveCount(count);
      for (const label of await col.locator(".ds-ba__card-label").all()) {
        await expect(label).toBeVisible();
        await expect(label).not.toHaveText("");
      }
      const prev = col.getByRole("button", { name: "前へ", exact: true });
      const next = col.getByRole("button", { name: "次へ", exact: true });
      await expect(prev).toBeDisabled();
      for (let index = 1; index < count; index++) {
        const target = await cards.nth(index).evaluate((card) => {
          const track = card.parentElement!;
          return Math.min((card as HTMLElement).offsetLeft - (track.firstElementChild as HTMLElement).offsetLeft, track.scrollWidth - track.clientWidth);
        });
        await expect(next).toBeEnabled();
        await next.click();
        // smooth scroll の途中で次を押すと同じカードを再び目標にするため、到達を待つ。
        await expect.poll(async () => Math.abs(await track.evaluate((node) => node.scrollLeft) - target)).toBeLessThanOrEqual(2);
      }
      await expect(next).toBeDisabled();
      for (let index = 1; index < count; index++) {
        const target = await cards.nth(count - index - 1).evaluate((card) => {
          const track = card.parentElement!;
          return Math.min((card as HTMLElement).offsetLeft - (track.firstElementChild as HTMLElement).offsetLeft, track.scrollWidth - track.clientWidth);
        });
        await prev.click();
        await expect.poll(async () => Math.abs(await track.evaluate((node) => node.scrollLeft) - target)).toBeLessThanOrEqual(2);
      }
      await expect(prev).toBeDisabled();
      // Chromium の実タッチ入力で横スワイプし、DOMイベントの擬似発火で代用しない。
      await track.scrollIntoViewIfNeeded();
      const box = await track.boundingBox();
      expect(box).not.toBeNull();
      const session = await page.context().newCDPSession(page);
      const x = box!.x + box!.width * 0.85;
      const y = box!.y + Math.min(box!.height / 2, 80);
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (let step = 1; step <= 10; step++) {
        await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - box!.width * 0.7 * step / 10, y }] });
      }
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await session.detach();
      await expect.poll(() => track.evaluate((node) => node.scrollLeft)).toBeGreaterThan(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    });
  }

  test(`${id}: 動きを減らす設定で比較画面の動きが止まる`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    expect((await page.goto(`/services/${id}`))?.status()).toBe(200);
    const comparison = page.getByRole("main").locator(".ds-ba");
    await expect(comparison).toBeVisible();
    await comparison.scrollIntoViewIfNeeded();
    expect(await comparison.evaluate((root) => ({
      active: root.getAnimations({ subtree: true }).filter((animation) => animation.playState === "running" && Number(animation.effect?.getComputedTiming().duration) > 1).length,
      smooth: [root, ...root.querySelectorAll("*")].some((node) => getComputedStyle(node).scrollBehavior === "smooth"),
    }))).toEqual({ active: 0, smooth: false });
  });
}
