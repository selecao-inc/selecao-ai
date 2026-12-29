import type { NewsSource } from "./notion";

/**
 * 鍵が無い非本番（Preview・ローカル・CI）で使うモック。本番では使わない（index.ts で拒否）。
 * 本物と同じ変換を通すため、Notion API の応答と同じ形で持つ。文面はすべて仮。
 * 12件あるので 1ページ10件の /news?page=2 を確かめられる。1件目は UTC では前日になる時刻（JST の暦日表示の確認用）。
 */
const text = (content: string, options: { bold?: boolean; url?: string } = {}) => ({
  type: "text",
  plain_text: content,
  text: { content, link: options.url ? { url: options.url } : null },
  annotations: { bold: options.bold === true },
});
const rich = (...items: ReturnType<typeof text>[]) => ({ rich_text: items });

const dates = [
  "2026-12-20T08:30:00.000+09:00",
  "2026-12-18", "2026-12-15", "2026-12-12", "2026-12-10", "2026-12-08",
  "2026-12-05", "2026-12-03", "2026-12-01", "2026-11-27", "2026-11-20", "2026-11-13",
];

const pages = dates.map((start, i) => {
  const n = i + 1;
  return {
    id: `mock-${n}`,
    properties: {
      タイトル: { title: [text(`【仮】お知らせの表示確認 ${n}`)] },
      スラッグ: { rich_text: [text(`mock-news-${n}`)] },
      公開日: { date: { start } },
      カテゴリ: { select: { name: "お知らせ" } },
      公開: { checkbox: true },
      概要: { rich_text: n === 1 ? [] : [text(`【仮】モックのお知らせ ${n} の概要です。`)] },
    },
  };
});

const blocks = [
  { type: "heading_2", heading_2: rich(text("【仮】見出し")) },
  { type: "paragraph", paragraph: rich(text("【仮】鍵が無い環境でだけ表示するモックの本文です。"), text("太字", { bold: true }), text("と"), text("リンク", { url: "https://selecao.ai/" }), text("を含みます。")) },
  { type: "bulleted_list_item", bulleted_list_item: rich(text("【仮】箇条書き 1")) },
  { type: "bulleted_list_item", bulleted_list_item: rich(text("【仮】箇条書き 2")) },
  { type: "numbered_list_item", numbered_list_item: rich(text("【仮】番号付き 1")) },
  { type: "numbered_list_item", numbered_list_item: rich(text("【仮】番号付き 2")) },
];

export const mockSource: NewsSource = {
  listPages: async () => pages,
  listBlocks: async () => blocks,
};
