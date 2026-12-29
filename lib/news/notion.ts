/**
 * Notion API から「お知らせ」DB のページと本文ブロックを取る。
 * 使う API は2本だけなので SDK は入れず fetch で呼ぶ（docs/DECISIONS.md の Issue #121）。
 * 形の検証は convert.ts が行い、ここでは通信とカーソル処理だけを持つ。
 */
export type NewsSource = {
  listPages(): Promise<unknown[]>;
  listBlocks(pageId: string): Promise<unknown[]>;
};

/** Notion「お知らせ」のデータソース ID（Issue #121 のコメント、2026-12-22）。秘密情報ではない */
export const NEWS_DATA_SOURCE_ID = "43ea3f4b-617d-8178-b04f-000bf610cab1";
const NOTION_VERSION = "2025-09-03";
const API = "https://api.notion.com/v1";

type Paged = { results: unknown[]; has_more: boolean; next_cursor: string | null };

export function notionSource(token: string, dataSourceId = NEWS_DATA_SOURCE_ID): NewsSource {
  async function call(path: string, init?: RequestInit): Promise<Paged> {
    // 改行などが混じった鍵を fetch に渡すと、ヘッダー検証の例外文言に鍵がそのまま入る。先に固定の文言で止める
    if (!/^[\x21-\x7e]+$/.test(token)) throw new Error("NOTION_TOKEN の形式が正しくありません（空白・改行・制御文字を含めない）");
    const response = await fetch(`${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, "Notion-Version": NOTION_VERSION, "Content-Type": "application/json" },
    });
    // 本文に鍵は含まれないが、応答本文は出さず状態コードだけを伝える
    if (!response.ok) throw new Error(`Notion API の取得に失敗しました（${response.status} ${path.split("?")[0]}）`);
    return (await response.json()) as Paged;
  }

  async function all(fetchPage: (cursor?: string) => Promise<Paged>): Promise<unknown[]> {
    const results: unknown[] = [];
    let cursor: string | undefined;
    do {
      const paged = await fetchPage(cursor);
      results.push(...paged.results);
      cursor = paged.has_more && paged.next_cursor ? paged.next_cursor : undefined;
    } while (cursor);
    return results;
  }

  return {
    // 公開の絞り込みは通信先でも行うが、convert.ts でも必ず除く
    listPages: () => all((cursor) => call(`/data_sources/${dataSourceId}/query`, {
      method: "POST",
      body: JSON.stringify({ filter: { property: "公開", checkbox: { equals: true } }, page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) }),
    })),
    listBlocks: (pageId) => all((cursor) => call(
      `/blocks/${encodeURIComponent(pageId)}/children?page_size=100${cursor ? `&start_cursor=${encodeURIComponent(cursor)}` : ""}`,
    )),
  };
}
