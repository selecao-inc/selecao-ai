import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, vi } from "vitest";

export type Item = { slug: string; title: string; date: string; category: string; blocks: unknown[] };
export type Options = { environment: "production" | "preview" | "development" | "test"; token?: string; source: ReturnType<typeof source> };
export type Reader = { listNews(): Promise<Item[]>; getNews(slug: string): Promise<Item | null> };

export async function entry() {
  const path = join(import.meta.dirname, "../../../lib/news/index.ts");
  // 未実装を収集エラーにせず、各条件の検査失敗にする。import 自体の例外は隠さない。
  expect(existsSync(path), "lib/news/index.ts が存在する").toBe(true);
  const newsModule = await import(/* @vite-ignore */ pathToFileURL(path).href);
  expect(typeof newsModule.createNewsReader).toBe("function");
  return newsModule as { createNewsReader(options: Options): Reader; revalidate: number };
}

export function page(slug: string, published: boolean | undefined, date = "2026-12-25") {
  return { id: `page-${slug}`, properties: {
    タイトル: { title: [{ plain_text: `記事 ${slug}`, text: { content: `記事 ${slug}` } }] },
    スラッグ: { rich_text: [{ plain_text: slug, text: { content: slug } }] },
    公開日: { date: { start: date } }, カテゴリ: { select: { name: "お知らせ" } },
    ...(published === undefined ? {} : { 公開: { checkbox: published } }),
  } };
}

export function source(pages = [page("visible", true)], blocks: unknown[] = []) {
  return { listPages: vi.fn(async () => pages), listBlocks: vi.fn(async (...ids: string[]) => { void ids; return blocks; }) };
}

export async function reader(input = source()) {
  return (await entry()).createNewsReader({ environment: "test", token: "scenario-dummy", source: input });
}
