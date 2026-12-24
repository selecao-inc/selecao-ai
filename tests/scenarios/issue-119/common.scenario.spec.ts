import { test, expect } from "../preview.mts";

const services = ["AI導入・業務自動化・効率化", "社内システム対応", "システム・Web開発", "セキュリティ顧問・相談", "IT顧問・相談", "開発チームへの参画"];

test("フッターからサービス6件と主要ページにリンクしている", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  const destinations: string[] = [];
  for (const name of [...services, "会社概要", "お知らせ", "よくある質問", "お問い合わせ", "プライバシーポリシー"]) {
    const link = footer.getByRole("link", { name, exact: true });
    await expect(link).toBeVisible();
    const href = await link.getAttribute("href");
    expect(href).toMatch(/^\/(?!\/)[^#?]+$/);
    destinations.push(href!);
  }
  // slug は未決のため固定しないが、同じ仮リンクを11件並べても通さない。
  expect(new Set(destinations).size).toBe(11);
});

test("SVG と180px PNGのファビコンがページから読み込める", async ({ page }) => {
  await page.goto("/");
  for (const path of ["/favicon.svg", "/favicon-180.png"]) {
    const links = await page.locator('link[rel~="icon"], link[rel="apple-touch-icon"]').evaluateAll((nodes) => nodes.map((node) => (node as HTMLLinkElement).href));
    expect(links.some((href) => new URL(href).pathname === path)).toBe(true);
    // page の通信を使い、共通 fixture の origin 制限を通す。
    const asset = await page.evaluate(async (path) => {
      const response = await fetch(path);
      const blob = await response.blob();
      const bitmap = await createImageBitmap(blob).catch(() => null);
      return { status: response.status, type: blob.type, size: blob.size, width: bitmap?.width, height: bitmap?.height };
    }, path);
    expect(asset.status).toBe(200);
    expect(asset.size).toBeGreaterThan(0);
    expect(asset.type).toContain(path.endsWith("svg") ? "image/svg+xml" : "image/png");
    if (path.endsWith("png")) expect([asset.width, asset.height]).toEqual([180, 180]);
  }
});

test("390pxでドロワーが開閉しaria-expandedとメニュー表示が切り替わる", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const header = page.getByRole("banner");
  const button = header.getByRole("button", { name: /メニュー/ });
  await expect(button).toHaveAttribute("aria-expanded", "false");
  const company = header.getByRole("link", { name: "会社概要", exact: true });
  await expect(company).toBeHidden();
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  for (const name of [...services, "会社概要", "お知らせ", "よくある質問", "プライバシーポリシー"]) {
    await expect(header.getByRole("link", { name, exact: true })).toBeVisible();
  }
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(company).toBeHidden();
});

test("共通ヘッダーとフッターが390pxで横にはみ出さない（ドロワー開閉両方）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  // 旧ページの幅だけを測って先行合格にせず、検査対象の共通部品が載っていることを確認する。
  await expect(page.getByRole("banner").locator('a[href="/contact"]')).toBeVisible();
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "プライバシーポリシー", exact: true })).toBeVisible();
  for (const open of [false, true]) {
    if (open) await page.getByRole("banner").getByRole("button", { name: /メニュー/ }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    for (const role of ["banner", "contentinfo"] as const) {
      const box = await page.getByRole(role).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    }
  }
});

test("動きを減らす設定ではスクロール・ホバー・ドロワーの動きが止まる", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const contact = page.getByRole("banner").locator('a[href="/contact"]');
  await expect(contact).toBeVisible();
  await contact.hover();
  await page.getByRole("banner").getByRole("button", { name: /メニュー/ }).click();
  await page.getByRole("contentinfo").scrollIntoViewIfNeeded();
  const moving = await page.evaluate(() => {
    const active = document.getAnimations().filter((animation) => animation.playState === "running" && Number(animation.effect?.getComputedTiming().duration) > 1);
    const smooth = [...document.querySelectorAll("*")].some((node) => getComputedStyle(node).scrollBehavior === "smooth");
    return { active: active.length, smooth };
  });
  expect(moving).toEqual({ active: 0, smooth: false });
});
