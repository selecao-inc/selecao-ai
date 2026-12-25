import { test, expect } from "../preview.mts";

const ids = ["ai", "it", "web", "security", "advisor", "team"];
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
  // #126 の確定 URL と #120 の名前・ID 対応を独立した期待値にする。
  for (const [index, name] of names.entries()) {
    const card = section.getByRole("link").filter({ has: page.getByRole("heading", { name, exact: true }) });
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute("href", `/services/${ids[index]}`);
  }
});

test("390pxでトップ本文が横にはみ出さず背景の会計ソフト画面が隠れる", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const background = page.locator("#top").getByText("会計ソフト", { exact: true });
  await expect(background).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  // 旧トップが狭いだけで先行合格しないよう、新ヒーローの存在も検査する。
  await expect(page.locator("#top").getByRole("heading", { level: 1 })).toHaveText("ITの「困った」を、直接聞いて、一緒に直す。");
  await expect(page.locator("#top").getByText("会計ソフト", { exact: true })).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
