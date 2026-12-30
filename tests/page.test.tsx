import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import Home from "@/app/page";
import { NewsRow } from "@/components/news/NewsRow";
import { getServices } from "@/lib/content/services";
import type { NewsItem } from "@/lib/news";
import { formatNewsDate } from "@/lib/news/date";

// 取得層（"use cache"・Notion）は通さず、既定では並び済みの4件を返す。トップは先頭の3件だけを出す
const item = (n: number, date: string): NewsItem => ({ slug: `news-${n}`, title: `お知らせ ${n}`, date, category: "お知らせ", summary: "", blocks: [] });
const FOUR = [
  item(1, "2026-12-20T08:30:00+09:00"),
  item(2, "2026-12-18T00:00:00+09:00"),
  item(3, "2026-12-15T00:00:00+09:00"),
  item(4, "2026-12-12T00:00:00+09:00"),
];
const { listNews } = vi.hoisted(() => ({ listNews: vi.fn<() => Promise<NewsItem[]>>() }));
vi.mock("@/lib/news", () => ({ listNews }));

beforeEach(() => {
  listNews.mockResolvedValue(FOUR);
});
afterEach(cleanup);

async function renderHome() {
  render(await Home());
}

test("ヒーローに見出しと相談・サービスへのボタンがあり、背景の画面は読み上げない", async () => {
  await renderHome();
  const hero = within(document.getElementById("top")!);
  expect(hero.getByRole("heading", { level: 1 }).textContent).toBe("ITの「困った」を、直接聞いて、一緒に直す。");
  expect(hero.getByRole("link", { name: "相談してみる" }).getAttribute("href")).toBe("/contact");
  expect(hero.getByRole("link", { name: "サービスを見る" }).getAttribute("href")).toBe("#service");
  expect(hero.getByText("会計ソフト").closest("[aria-hidden='true']")).not.toBeNull();
});

test("サービスは文章データの6件を順に並べ、それぞれの詳細へリンクする", async () => {
  await renderHome();
  const section = within(document.getElementById("service")!);
  const services = getServices();
  expect(section.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(services.map((s) => s.name));
  for (const s of services) {
    expect(section.getByRole("link", { name: new RegExp(`^${s.name}`) }).getAttribute("href")).toBe(`/services/${s.id}`);
  }
  expect(section.getByRole("link", { name: "よくあるご相談を見る" }).getAttribute("href")).toBe("/services");
});

test("お知らせは新しい3件を出し、詳細と一覧へリンクする", async () => {
  await renderHome();
  const news = within(screen.getByRole("region", { name: "お知らせ" }));
  const rows = news.getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("/news/"));
  expect(rows.map((a) => a.getAttribute("href"))).toEqual(["/news/news-1", "/news/news-2", "/news/news-3"]);
  expect(news.getByRole("link", { name: "一覧を見る →" }).getAttribute("href")).toBe("/news");
});

test("お知らせが0件なら、一覧と同じ文面を出す", async () => {
  listNews.mockResolvedValue([]);
  await renderHome();
  const news = within(screen.getByRole("region", { name: "お知らせ" }));
  expect(news.getByText("お知らせはまだありません")).toBeTruthy();
  expect(news.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/news"]);
});

test("お知らせの行は日付・カテゴリ・タイトルを出す", () => {
  render(<NewsRow item={{ slug: "a", title: "タイトル", date: "2026-12-01T00:00:00+09:00", category: "お知らせ" }} />);
  const row = screen.getByRole("link");
  expect(row.getAttribute("href")).toBe("/news/a");
  expect(row.textContent).toBe("2026.12.01お知らせタイトル");
  expect(row.querySelector("time")?.getAttribute("datetime")).toBe("2026-12-01T00:00:00+09:00");
});

test("日付は JST の暦日で YYYY.MM.DD にする", () => {
  expect(formatNewsDate("2026-12-20T08:30:00+09:00")).toBe("2026.12.20");
  // UTC では前日でも JST の暦日にする
  expect(formatNewsDate("2026-12-19T23:30:00Z")).toBe("2026.12.20");
  expect(formatNewsDate("2026-12-31T00:00:00+09:00")).toBe("2026.12.31");
  expect(formatNewsDate("不正な値")).toBe("");
});
