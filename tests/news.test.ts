// @vitest-environment node
import { afterEach, describe, expect, test, vi } from "vitest";
import { safeHref, toBlocks, toJst, toMeta } from "@/lib/news/convert";
import { createNewsReader } from "@/lib/news";
import { notionSource } from "@/lib/news/notion";

const rt = (content: string) => [{ plain_text: content }];
const page = (overrides: Record<string, unknown> = {}) => ({
  id: "p1",
  properties: {
    タイトル: { title: rt("タイトル") }, スラッグ: { rich_text: rt("ok-slug-1") },
    公開日: { date: { start: "2026-12-25" } }, カテゴリ: { select: { name: "お知らせ" } },
    公開: { checkbox: true }, 概要: { rich_text: rt("") }, ...overrides,
  },
});

describe("変換", () => {
  test("日付だけの公開日は JST の 0 時にする", () => {
    expect(toJst("2026-12-25")).toBe("2026-12-25T00:00:00+09:00");
    expect(toJst("2026-13-40")).toBeUndefined();
  });

  test("スラッグの形式・タイトル・日付・カテゴリが欠けた行は出さない", () => {
    expect(toMeta(page())?.slug).toBe("ok-slug-1");
    for (const bad of [
      { スラッグ: { rich_text: rt("Bad_Slug") } }, { スラッグ: { rich_text: rt("../x") } },
      { タイトル: { title: rt(" ") } }, { 公開日: { date: null } }, { カテゴリ: { select: { name: "その他" } } },
    ]) expect(toMeta(page(bad))).toBeNull();
  });

  test("http と mailto のリンクは残し、相対パスなどは捨てる", () => {
    expect(safeHref("http://example.com")).toBe("http://example.com/");
    expect(safeHref("mailto:info@example.com")).toBe("mailto:info@example.com");
    expect(safeHref("/relative")).toBeUndefined();
  });

  test("メンションと数式は本文・タイトルに出さない", () => {
    const rich = [{ type: "text", plain_text: "本文" }, { type: "mention", plain_text: "@社内の人" }, { type: "equation", plain_text: "x^2" }];
    expect(toBlocks([{ type: "paragraph", paragraph: { rich_text: rich } }])).toEqual([{ type: "paragraph", richText: [{ text: "本文", bold: false }] }]);
    expect(toMeta(page({ タイトル: { title: [...rt("タイトル"), { type: "mention", plain_text: "@社内の人" }] } }))?.title).toBe("タイトル");
  });

  test("rich_text の無い許可ブロックは捨てる", () => {
    expect(toBlocks([{ type: "paragraph", paragraph: {} }, { type: "paragraph" }])).toEqual([]);
  });
});

describe("読み手", () => {
  const blocks = [{ type: "paragraph", paragraph: { rich_text: [{ plain_text: "本文の冒頭" }] } }];

  test("概要が空なら本文の冒頭を120字までで使う", async () => {
    const long = "あ".repeat(130);
    const source = { listPages: async () => [page(), page({ スラッグ: { rich_text: rt("b") }, 概要: { rich_text: rt(long) } })], listBlocks: async () => blocks };
    const items = await createNewsReader({ environment: "production", token: "t", source }).listNews();
    expect(items.map((i) => i.summary)).toEqual(["本文の冒頭", "あ".repeat(120)]);
  });

  test("概要の120字は絵文字を途中で切らない", async () => {
    const source = { listPages: async () => [page({ 概要: { rich_text: rt("あ".repeat(119) + "😀😀") } })], listBlocks: async () => [] };
    const [item] = await createNewsReader({ environment: "production", token: "t", source }).listNews();
    expect(item.summary).toBe("あ".repeat(119) + "😀");
  });

  test("同じスラッグは新しいほうだけを残す", async () => {
    const older = page({ 公開日: { date: { start: "2026-01-01" } } });
    const source = { listPages: async () => [older, { ...page(), id: "p2" }], listBlocks: async () => [] };
    const items = await createNewsReader({ environment: "production", token: "t", source }).listNews();
    expect(items).toHaveLength(1);
    expect(items[0].date).toBe("2026-12-25T00:00:00+09:00");
  });

  test("鍵なしのモックは12件で、新しい順・異なる日付・UTC では前日になる記事を含む", async () => {
    const items = await createNewsReader({ environment: "preview", source: { listPages: async () => [], listBlocks: async () => [] } }).listNews();
    expect(items).toHaveLength(12);
    expect(new Set(items.map((i) => i.date.slice(0, 10))).size).toBe(12);
    expect(items.every((i) => i.title.startsWith("【仮】") && i.blocks.length > 0)).toBe(true);
    expect(items.some((i) => new Date(i.date).toISOString().slice(0, 10) !== i.date.slice(0, 10))).toBe(true);
  });
});

describe("Notion の取得元", () => {
  afterEach(() => vi.unstubAllGlobals());

  test("カーソルをたどって全件を取り、公開の絞り込みと版を送る", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      return Response.json(body.start_cursor
        ? { results: [{ id: "b" }], has_more: false, next_cursor: null }
        : { results: [{ id: "a" }], has_more: true, next_cursor: "c1" });
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(await notionSource("secret-token", "ds").listPages()).toEqual([{ id: "a" }, { id: "b" }]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.notion.com/v1/data_sources/ds/query");
    expect(JSON.parse(String(init?.body)).filter).toEqual({ property: "公開", checkbox: { equals: true } });
    expect(new Headers(init?.headers).get("Notion-Version")).toBe("2025-09-03");
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body)).start_cursor).toBe("c1");
  });

  test("本文ブロックもカーソルをたどる", async () => {
    const fetchMock = vi.fn(async (url: string) => Response.json(url.includes("start_cursor=c2")
      ? { results: [2], has_more: false, next_cursor: null }
      : { results: [1], has_more: true, next_cursor: "c2" }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await notionSource("t").listBlocks("page-1")).toEqual([1, 2]);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.notion.com/v1/blocks/page-1/children?page_size=100");
  });

  test("失敗は例外にし、鍵を文言に含めない", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("unauthorized", { status: 401 })));
    const error = await notionSource("secret-token").listPages().catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).toContain("401");
    expect(String(error)).not.toContain("secret-token");
  });

  test("途中に改行がある鍵は通信せず、鍵を含まない文言で止める", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const error = await notionSource("dummy\nSECRETPART").listPages().catch((e: Error) => e);
    expect(String(error)).toContain("NOTION_TOKEN の形式");
    expect(String(error)).not.toContain("SECRETPART");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
