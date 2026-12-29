import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { NewsItem } from "@/lib/news";
import { NewsBody } from "@/app/news/NewsBody";
import { pageHref, paginate } from "@/app/news/paging";

const news = vi.hoisted(() => ({ items: [] as NewsItem[] }));
vi.mock("@/lib/news", () => ({ listNews: async () => news.items }));

const { default: NewsPage } = await import("@/app/news/page");
const { default: NewsDetailPage, generateStaticParams } = await import("@/app/news/[slug]/page");

/** n 件のお知らせ（新しい順）。1件目は 2026-12-01、以降1日ずつ古くなる */
const make = (n: number): NewsItem[] =>
  Array.from({ length: n }, (_, i) => ({
    slug: `n-${i + 1}`,
    title: `タイトル ${i + 1}`,
    date: `2026-11-${String(30 - i).padStart(2, "0")}T00:00:00+09:00`,
    category: "お知らせ",
    summary: "",
    blocks: [{ type: "paragraph", richText: [{ text: `本文 ${i + 1}`, bold: false }] }],
  }));

const list = (page?: string) => NewsPage({ params: Promise.resolve({}), searchParams: Promise.resolve(page ? { page } : {}) });
const detail = (slug: string) => NewsDetailPage({ params: Promise.resolve({ slug }), searchParams: Promise.resolve({}) });
const articleLinks = () => [...document.querySelectorAll('main a[href^="/news/"]')].filter((a) => !a.closest("nav"));

afterEach(cleanup);
beforeEach(() => {
  news.items = make(12);
});

describe("ページ送りの計算", () => {
  test("1ページ10件。指定なしは1ページ目、?page=2 は11件目から", () => {
    const items = make(12);
    expect(paginate(items, undefined)).toMatchObject({ page: 1, total: 2, items: items.slice(0, 10) });
    expect(paginate(items, "2")).toMatchObject({ page: 2, total: 2, items: items.slice(10) });
  });

  test("範囲外・数字でない・複数指定は null", () => {
    for (const raw of ["0", "3", "-1", "1.5", "02", "x", "", ["1", "2"]]) expect(paginate(make(12), raw)).toBeNull();
  });

  test("0件でも1ページ目は空で返す", () => {
    expect(paginate([], undefined)).toEqual({ page: 1, total: 1, items: [] });
  });

  test("1ページ目のリンクは /news、2ページ目以降は ?page=N", () => {
    expect(pageHref(1)).toBe("/news");
    expect(pageHref(3)).toBe("/news?page=3");
  });
});

describe("一覧", () => {
  test("見出しと10件の詳細リンク、ページ送り（2・次へ）を出す", async () => {
    render(await list());
    expect(screen.getByRole("heading", { level: 1, name: "お知らせ" })).toBeTruthy();
    expect(articleLinks().map((a) => a.getAttribute("href"))).toEqual(make(10).map((n) => `/news/${n.slug}`));
    const pager = within(screen.getByRole("navigation", { name: "お知らせのページ送り" }));
    expect(pager.getByText("1").getAttribute("aria-current")).toBe("page");
    expect(pager.getByRole("link", { name: "2" }).getAttribute("href")).toBe("/news?page=2");
    expect(pager.getByRole("link", { name: /次へ/ }).getAttribute("href")).toBe("/news?page=2");
  });

  test("日付は JST の暦日を YYYY.MM.DD で出し、time にタイムゾーン付きの時刻を持つ", async () => {
    news.items = [{ ...make(1)[0], date: "2026-12-20T08:30:00+09:00" }];
    render(await list());
    const time = articleLinks()[0].querySelector("time")!;
    expect(time.textContent).toBe("2026.12.20");
    expect(time.getAttribute("datetime")).toBe("2026-12-20T08:30:00+09:00");
  });

  test("2ページ目は残りの2件で、次へは出さない", async () => {
    render(await list("2"));
    expect(articleLinks().map((a) => a.getAttribute("href"))).toEqual(["/news/n-11", "/news/n-12"]);
    const pager = within(screen.getByRole("navigation", { name: "お知らせのページ送り" }));
    expect(pager.getByRole("link", { name: "1" }).getAttribute("href")).toBe("/news");
    expect(pager.queryByRole("link", { name: /次へ/ })).toBeNull();
  });

  test("10件以下ならページ送りを出さない", async () => {
    news.items = make(10);
    render(await list());
    expect(screen.queryByRole("navigation", { name: "お知らせのページ送り" })).toBeNull();
  });

  test("0件なら「お知らせはまだありません」", async () => {
    news.items = [];
    render(await list());
    expect(screen.getByText("お知らせはまだありません")).toBeTruthy();
    expect(articleLinks()).toHaveLength(0);
  });

  test("範囲外のページは notFound にする", async () => {
    await expect(list("3")).rejects.toThrow();
  });
});

describe("詳細", () => {
  test("タイトル・日付・カテゴリ・本文・一覧への戻り先を出す", async () => {
    render(await detail("n-2"));
    expect(screen.getByRole("heading", { level: 1, name: "タイトル 2" })).toBeTruthy();
    expect(screen.getByRole("main").querySelector("time")?.textContent).toBe("2026.11.29");
    expect(screen.getByText("本文 2")).toBeTruthy();
    expect(screen.getByRole("link", { name: "お知らせ一覧へ" }).getAttribute("href")).toBe("/news");
  });

  test("前は1つ古い記事、次は1つ新しい記事。端では片方だけ出す", async () => {
    render(await detail("n-2"));
    const nav = within(screen.getByRole("navigation", { name: "前後のお知らせ" }));
    expect(nav.getByRole("link", { name: /前のお知らせ/ }).getAttribute("href")).toBe("/news/n-3");
    expect(nav.getByRole("link", { name: /次のお知らせ/ }).getAttribute("href")).toBe("/news/n-1");
    cleanup();
    render(await detail("n-1"));
    expect(screen.queryByRole("link", { name: /次のお知らせ/ })).toBeNull();
    expect(screen.getByRole("link", { name: /前のお知らせ/ })).toBeTruthy();
  });

  test("未知のスラッグは notFound にする", async () => {
    await expect(detail("missing")).rejects.toThrow();
  });

  test("静的生成は公開中の全件。0件でもビルドが通るよう1つ返す", async () => {
    expect(await generateStaticParams()).toEqual(make(12).map(({ slug }) => ({ slug })));
    news.items = [];
    expect(await generateStaticParams()).toHaveLength(1);
  });
});

describe("本文", () => {
  test("見出し・太字・リンク・箇条書き・番号付きを描画し、続いた項目を1つのリストにまとめる", () => {
    render(
      <NewsBody
        blocks={[
          { type: "heading_2", richText: [{ text: "見出し", bold: false }] },
          { type: "paragraph", richText: [{ text: "太字", bold: true }, { text: "リンク", bold: false, href: "https://example.com/" }] },
          { type: "bulleted_list_item", richText: [{ text: "a", bold: false }] },
          { type: "bulleted_list_item", richText: [{ text: "b", bold: false }] },
          { type: "numbered_list_item", richText: [{ text: "c", bold: false }] },
        ]}
      />,
    );
    expect(screen.getByRole("heading", { level: 2, name: "見出し" })).toBeTruthy();
    expect(screen.getByText("太字").tagName).toBe("STRONG");
    expect(screen.getByRole("link", { name: "リンク" }).getAttribute("href")).toBe("https://example.com/");
    expect(document.querySelectorAll("ul")).toHaveLength(1);
    expect(document.querySelectorAll("ul > li")).toHaveLength(2);
    expect(document.querySelectorAll("ol > li")).toHaveLength(1);
  });

  test("HTML の文字列はタグとして解釈せず、そのまま文字で出す", () => {
    render(<NewsBody blocks={[{ type: "paragraph", richText: [{ text: "<img src=x onerror=alert(1)>", bold: false }] }]} />);
    expect(document.querySelector("img")).toBeNull();
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeTruthy();
  });
});
