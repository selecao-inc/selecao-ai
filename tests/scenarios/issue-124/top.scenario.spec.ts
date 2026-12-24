import { test, expect } from "../preview.mts";

const names = ["AI導入・業務自動化・効率化", "社内システム対応", "システム・Web開発", "セキュリティ顧問・相談", "IT顧問・相談", "開発チームへの参画"];

test("ヒーローに確定見出しと相談・サービスへのボタンがある", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator("#top");
  await expect(hero.getByRole("heading", { level: 1 })).toHaveText("ITの「困った」を、直接聞いて、一緒に直す。");
  await expect(hero.getByRole("link", { name: "相談してみる", exact: true })).toHaveAttribute("href", "/contact");
  await expect(hero.getByRole("link", { name: "相談してみる", exact: true })).toBeVisible();
  await expect(hero.getByRole("link", { name: "サービスを見る", exact: true })).toHaveAttribute("href", "#service");
  await expect(hero.getByRole("link", { name: "サービスを見る", exact: true })).toBeVisible();
});

test("サービス6件がデザインの順序で並び異なる詳細へリンクする", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("#service");
  await expect(section.getByRole("heading", { level: 2 })).toHaveText("サービス");
  await expect(section.getByRole("heading", { level: 3 })).toHaveText(names);
  const destinations: string[] = [];
  for (const name of names) {
    const card = section.getByRole("link").filter({ has: page.getByRole("heading", { name, exact: true }) });
    await expect(card).toBeVisible();
    const href = await card.getAttribute("href");
    // 詳細 slug は未確定。共有の仮リンクや外部リンクは認めない。
    expect(href).toMatch(/^\/services\/[^/#?]+$/);
    destinations.push(href!);
  }
  expect(new Set(destinations).size).toBe(6);
});

test("390pxでトップ本文が横にはみ出さず背景の会計ソフト画面が隠れる", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  // 旧トップが狭いだけで先行合格しないよう、新ヒーローの存在も検査する。
  await expect(page.locator("#top").getByRole("heading", { level: 1 })).toHaveText("ITの「困った」を、直接聞いて、一緒に直す。");
  await expect(page.locator("#top").getByText("会計ソフト", { exact: true })).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
