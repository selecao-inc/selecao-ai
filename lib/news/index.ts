import { cacheLife } from "next/cache";
import { sortMetas, toBlocks, toItem, toMeta, type NewsItem } from "./convert";
import { mockSource } from "./mock";
import { notionSource, type NewsSource } from "./notion";

export type { Block, BlockType, NewsItem, RichText } from "./convert";
export type { NewsSource } from "./notion";

/**
 * 再生成の間隔（秒）。2026-12-25 の大野の決定で1時間。
 * Cache Components が有効なのでページの route segment config にはせず、下の cacheLife に渡す定義元にする。
 */
export const revalidate = 3600;

export type Environment = "production" | "preview" | "development" | "test";
export type NewsReader = { listNews(): Promise<NewsItem[]>; getNews(slug: string): Promise<NewsItem | null> };

/**
 * お知らせの読み手を作る。鍵が無いとき、本番は例外にしてビルドを止め（空のまま公開しない）、
 * 本番以外はモックを返す（2026-12-25 の大野の決定）。取得の失敗は空データにせず例外のまま伝える。
 * 例外になれば、ISR は前回生成したページを出し続ける。
 */
export function createNewsReader(options: { environment: Environment; token?: string; source: NewsSource }): NewsReader {
  if (!options.token && options.environment === "production") {
    throw new Error("本番環境に NOTION_TOKEN がありません。お知らせを取得できないため停止します");
  }
  const source = options.token ? options.source : mockSource;

  async function published() {
    const metas = (await source.listPages()).map(toMeta).filter((meta) => meta !== null);
    return sortMetas(metas);
  }

  return {
    async listNews() {
      const items: NewsItem[] = [];
      // Notion の回数制限（平均 3 回/秒）に向けて同時の通信数を1に抑える。速度の上限までは保証しない。
      // 超えたときの 429 は例外として伝わる（ビルドなら失敗、ISR なら前回のページのまま）
      for (const meta of await published()) items.push(toItem(meta, toBlocks(await source.listBlocks(meta.id))));
      return items;
    },
    async getNews(slug) {
      const meta = (await published()).find((m) => m.slug === slug);
      return meta ? toItem(meta, toBlocks(await source.listBlocks(meta.id))) : null;
    },
  };
}

/** Vercel の VERCEL_ENV を優先する。Vercel 外（ローカル・CI）の next build は本番扱いにしない */
function currentEnvironment(): Environment {
  const vercel = process.env.VERCEL_ENV;
  if (vercel === "production" || vercel === "preview" || vercel === "development") return vercel;
  return process.env.NODE_ENV === "test" ? "test" : "development";
}

function defaultReader(): NewsReader {
  // 鍵はサーバー側だけで読む（NEXT_PUBLIC_ にしない）。本番だけに配る（#133）
  const token = process.env.NOTION_TOKEN?.trim() || undefined;
  return createNewsReader({ environment: currentEnvironment(), token, source: notionSource(token ?? "") });
}

/** 公開中のお知らせを新しい順に返す（#124・#128 が使う） */
export async function listNews(): Promise<NewsItem[]> {
  "use cache";
  cacheLife({ revalidate });
  return defaultReader().listNews();
}

/** 公開中のお知らせを1件返す。非公開・存在しないスラッグは null */
export async function getNews(slug: string): Promise<NewsItem | null> {
  "use cache";
  cacheLife({ revalidate });
  return defaultReader().getNews(slug);
}
