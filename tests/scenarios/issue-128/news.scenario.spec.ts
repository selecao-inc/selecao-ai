import { test, expect } from "../preview.mts";
import type { Page } from "@playwright/test";

test.use({ timezoneId: "UTC" });

// デザインにあるページ送りの領域だけを除き、日付欠けの記事も検査対象に残す。
const articleLinks = 'main a[href^="/news/"]:not(nav[aria-label="お知らせのページ送り"] a)';

async function newsLinks(page: Page) {
  await page.goto("/news");
  await expect(page.getByRole("heading", { name: "お知らせ", exact: true, level: 1 })).toBeVisible();
  const links = page.locator(articleLinks);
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
  let hasBoundaryDate = false;
  for (const path of ["/news", ...hrefs]) {
    await page.goto(path);
    // 2026-12-25 大野決定: 各記事の表示日はタイムゾーン付きISO時刻を持つ。
    const entries = path === "/news" ? page.locator(articleLinks) : page.locator("main");
    await expect(entries).toHaveCount(path === "/news" ? hrefs.length : 1);
    const times = entries.locator("time[datetime]");
    for (const entry of await entries.all()) await expect(entry.locator("time[datetime]")).toHaveCount(1);
    for (const time of await times.all()) {
      const source = (await time.getAttribute("datetime"))!;
      expect(source).toMatch(/T.*(?:Z|[+-]\d{2}:\d{2})$/);
      const instant = new Date(source);
      expect(Number.isFinite(instant.getTime())).toBe(true);
      const parts = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(instant);
      const value = (type: string) => parts.find((part) => part.type === type)!.value;
      const jstDay = `${value("year")}.${value("month")}.${value("day")}`;
      const utcDay = instant.toISOString().slice(0, 10).replaceAll("-", ".");
      if (path === "/news" && jstDay !== utcDay) hasBoundaryDate = true;
      await expect(time).toHaveText(jstDay);
    }
  }
  // UTC表示の誤りを必ず検出できるよう、一覧の検証データに境界記事を要求する。
  expect(hasBoundaryDate).toBe(true);
});
