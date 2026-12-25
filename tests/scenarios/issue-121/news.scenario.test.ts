import { expect, test } from "vitest";
import { entry, page, reader, source } from "./entry";

test("公開 true の記事だけを一覧に返す（false・属性なしを除外）", async () => {
  const input = source([page("hidden", false), page("visible", true), page("missing-flag", undefined)]);
  const news = await reader(input);
  const items = await news.listNews();
  expect(input.listPages).toHaveBeenCalled();
  expect(items.map((item) => item.slug)).toEqual(["visible"]);
  expect(items[0]).toMatchObject({ title: "記事 visible", category: "お知らせ" });
  expect(items[0].date).toMatch(/^2026-12-25T.*\+09:00$/);
});

test("非公開と属性なしと未知スラッグの詳細は null、公開詳細は取得できる", async () => {
  const news = await reader(source([page("hidden", false), page("visible", true), page("missing-flag", undefined)]));
  expect(await news.getNews("visible")).toMatchObject({ slug: "visible", title: "記事 visible" });
  for (const slug of ["hidden", "missing-flag", "unknown"]) expect(await news.getNews(slug)).toBeNull();
});

test("入力順によらず日付の新しい順で返す", async () => {
  const news = await reader(source([page("middle", true, "2026-12-24"), page("old", true, "2026-01-01"), page("new", true, "2026-12-25")]));
  expect((await news.listNews()).map((item) => item.slug)).toEqual(["new", "middle", "old"]);
});

test("生 HTML と未知ブロックを除外し、対応する本文を保持する", async () => {
  const rich = [{ type: "text", plain_text: "安全な本文", text: { content: "安全な本文", link: null }, annotations: { bold: true } }];
  const blocks = ["paragraph", "heading_1", "bulleted_list_item", "numbered_list_item"].map((type) => ({ type, [type]: { rich_text: rich } }));
  const input = source(undefined, [...blocks, { type: "html", html: "<script>RAW_HTML_121</script>" }, { type: "future_unknown", future_unknown: { text: "UNKNOWN_121" } }]);
  const item = await (await reader(input)).getNews("visible");
  expect(input.listBlocks).toHaveBeenCalledWith("page-visible");
  expect(item?.blocks).toHaveLength(4);
  const body = JSON.stringify(item?.blocks);
  expect(body).toContain("安全な本文");
  expect(body).toContain('"bold":true');
  expect(body).not.toMatch(/RAW_HTML_121|UNKNOWN_121|<script>/);
});

test("危険なリンクを除き、安全な https リンクとテキストを保持する", async () => {
  const urls = ["javascript:alert(121)", "JaVaScRiPt:alert(121)", "data:text/html,evil121", "vbscript:evil121", " javascript:alert(121)", "java\tscript:evil121", "https://example.com/news"];
  const input = source(undefined, [{ type: "paragraph", paragraph: { rich_text: urls.map((url, i) => ({ type: "text", plain_text: `リンク${i}`, text: { content: `リンク${i}`, link: { url } }, annotations: { bold: false } })) } }]);
  const body = JSON.stringify((await (await reader(input)).getNews("visible"))?.blocks);
  expect(body).toContain("https://example.com/news");
  expect(body).toContain("リンク6");
  expect(body).not.toMatch(/javascript:|data:text|vbscript:|evil121|alert\(121\)/i);
});

for (const environment of ["preview", "development", "test"] as const) {
  test(`鍵なし ${environment} は通信せずモックの一覧と詳細を返す`, async () => {
    const input = source();
    input.listPages.mockRejectedValue(new Error("外部通信は禁止"));
    input.listBlocks.mockRejectedValue(new Error("外部通信は禁止"));
    const news = (await entry()).createNewsReader({ environment, source: input });
    const items = await news.listNews();
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.slug.length).toBeGreaterThan(0);
      expect(await news.getNews(item.slug)).toEqual(item);
    }
    expect(input.listPages).not.toHaveBeenCalled();
    expect(input.listBlocks).not.toHaveBeenCalled();
  });
}

test("本番の鍵なしはモックや空一覧で成功させない", async () => {
  const newsModule = await entry();
  // 同期生成時・非同期取得時のどちらで拒否してもよい。
  await expect(Promise.resolve().then(() => newsModule.createNewsReader({ environment: "production", source: source() }).listNews())).rejects.toThrow();
});

test("本番の鍵ありはモックではなく注入元の公開記事を返す", async () => {
  const input = source([page("production-only", true)]);
  const news = (await entry()).createNewsReader({ environment: "production", token: "scenario-dummy", source: input });
  expect((await news.listNews()).map((item) => item.slug)).toEqual(["production-only"]);
  expect(await news.getNews("production-only")).toMatchObject({ slug: "production-only", title: "記事 production-only" });
  expect(input.listPages).toHaveBeenCalled();
});

test("時刻付き公開日は同じ瞬間を JST の +09:00 で返す", async () => {
  const instant = "2026-12-24T20:00:00.000Z";
  const news = await reader(source([page("boundary", true, instant)]));
  const item = await news.getNews("boundary");
  expect(item?.date).toMatch(/^2026-12-25T05:00:00(?:\.000)?\+09:00$/);
  expect(Date.parse(item!.date)).toBe(Date.parse(instant));
});

test("公開0件は空一覧になり、詳細を捏造しない", async () => {
  const news = await reader(source([page("hidden", false)]));
  expect(await news.listNews()).toEqual([]);
  expect(await news.getNews("hidden")).toBeNull();
});

test("再生成間隔は3600秒、取得失敗を空データ成功に変換しない", async () => {
  const newsModule = await entry();
  expect(newsModule.revalidate).toBe(3600);
  const input = source();
  input.listPages.mockRejectedValue(new Error("ダミー取得障害"));
  const news = newsModule.createNewsReader({ environment: "test", token: "scenario-dummy", source: input });
  await expect(news.listNews()).rejects.toThrow();
  await expect(news.getNews("visible")).rejects.toThrow();
});
