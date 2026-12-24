import { test, expect } from "../preview.mts";
import type { Page } from "@playwright/test";

test.use({ timezoneId: "UTC" });

async function newsLinks(page: Page) {
  await page.goto("/news");
  await expect(page.getByRole("heading", { name: "お知らせ", exact: true, level: 1 })).toBeVisible();
  // ページ送りのURL形式は未決。日付を持つ記事リンクだけを検査する。
  const links = page.locator('main a[href^="/news/"]').filter({ hasText: /\d{4}\.\d{2}\.\d{2}/ });
  expect(await links.count()).toBeGreaterThan(0);
  return links;
}

test("一覧の日付が新しい順に並ぶ", async ({ page }) => {
  const links = await newsLinks(page);
  // 件数の仕様ではなく、並び順を判定するため異なる日付が必要。
  const dates = await links.evaluateAll((nodes) => nodes.map((node) => node.textContent?.match(/\d{4}\.\d{2}\.\d{2}/)?.[0] ?? ""));
  expect(dates.every((date) => /^\d{4}\.\d{2}\.\d{2}$/.test(date))).toBe(true);
  expect(new Set(dates).size).toBeGreaterThan(1);
  expect(dates).toEqual([...dates].sort().reverse());
});

test("一覧の各項目から /news/<slug> の詳細と一覧への戻り先を開ける", async ({ page }) => {
  const links = await newsLinks(page);
  const entries = await links.evaluateAll((nodes) => nodes.map((node) => ({ href: node.getAttribute("href")!, text: node.textContent! })));
  expect(new Set(entries.map((entry) => entry.href)).size).toBe(entries.length);
  for (const entry of entries) {
    expect(entry.href).toMatch(/^\/news\/[a-z0-9-]+$/);
    const response = await page.goto(entry.href);
    expect(response?.status()).toBe(200);
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toBeVisible();
    const title = (await heading.innerText()).trim();
    expect(title.length).toBeGreaterThan(0);
    expect(entry.text).toContain(title);
    await expect(page.getByRole("link", { name: "お知らせ一覧へ", exact: true })).toHaveAttribute("href", "/news");
  }
});

test("有効な詳細が存在し、未知スラッグは HTTP 404 になる", async ({ page }) => {
  // 全ての /news/* が404の未実装状態を合格させない。
  const links = await newsLinks(page);
  const valid = await page.goto((await links.first().getAttribute("href"))!);
  expect(valid?.status()).toBe(200);
  const missing = await page.goto("/news/scenario-missing-128-7e643d90");
  expect(missing?.status()).toBe(404);
});

test("一覧と詳細の日付が JST の暦日で表示される", async ({ page }) => {
  // ブラウザのローカル日付への依存も検出する。
  const links = await newsLinks(page);
  const hrefs = await links.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")!));
  for (const path of ["/news", ...hrefs]) {
    await page.goto(path);
    // 入口案: 表示日付に対応する time[datetime]。採用は大野の照合対象。
    const times = page.locator("main time[datetime]");
    expect(await times.count()).toBeGreaterThan(0);
    for (const time of await times.all()) {
      const source = (await time.getAttribute("datetime"))!;
      expect(source).toMatch(/T.*(?:Z|[+-]\d{2}:\d{2})$/);
      const instant = new Date(source);
      expect(Number.isFinite(instant.getTime())).toBe(true);
      const parts = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(instant);
      const value = (type: string) => parts.find((part) => part.type === type)!.value;
      await expect(time).toHaveText(`${value("year")}.${value("month")}.${value("day")}`);
    }
  }
});
