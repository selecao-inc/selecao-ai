import { z } from "zod";

// 本文として表示するブロックはこの6種だけ。生 HTML・埋め込み・未知の種類は捨てる（Issue #121）。
export const blockTypes = ["paragraph", "heading_1", "heading_2", "heading_3", "bulleted_list_item", "numbered_list_item"] as const;
export type BlockType = (typeof blockTypes)[number];
export type RichText = { text: string; bold: boolean; href?: string };
export type Block = { type: BlockType; richText: RichText[] };
export type NewsItem = {
  slug: string;
  title: string;
  /** 公開日。JST の +09:00 付き ISO 8601（例 2026-12-25T00:00:00+09:00） */
  date: string;
  category: "お知らせ";
  /** 一覧・OGP の説明。Notion の「概要」、空なら本文の冒頭。120字まで */
  summary: string;
  blocks: Block[];
};

/** 公開日・並び順は決まったが本文はまだ取っていないページ */
export type NewsMeta = Omit<NewsItem, "blocks" | "summary"> & { id: string; summaryText: string };

const SUMMARY_MAX = 120;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ALLOWED_PROTOCOLS = new Set(["https:", "http:", "mailto:"]);

const richTextItem = z.object({
  type: z.string().optional(),
  plain_text: z.string(),
  annotations: z.object({ bold: z.boolean().optional() }).nullish(),
  text: z.object({ link: z.object({ url: z.string() }).nullish() }).nullish(),
});
const richTexts = z.array(richTextItem);
const page = z.object({
  id: z.string().min(1),
  properties: z.object({
    タイトル: z.object({ title: richTexts }),
    スラッグ: z.object({ rich_text: richTexts }),
    公開日: z.object({ date: z.object({ start: z.string() }).nullable() }),
    カテゴリ: z.object({ select: z.object({ name: z.string() }).nullable() }),
    公開: z.object({ checkbox: z.literal(true) }),
    概要: z.object({ rich_text: richTexts }).optional(),
  }),
});

/**
 * 文字（type: "text"）だけを通す。メンション（人・ページ・日付）と数式は捨てる。
 * メンションの plain_text は社内の人名やページ名になり得て、公開してよいとは限らないため。
 */
const textOnly = (items: z.infer<typeof richTexts>) => items.filter((item) => item.type === undefined || item.type === "text");
const plain = (items: z.infer<typeof richTexts>) => textOnly(items).map((item) => item.plain_text).join("").trim();

/**
 * リンクとして出してよい URL だけを正規化して返す。
 * URL パーサーは前後の空白とタブ・改行を取り除いてから scheme を読むため、
 * " javascript:" や "java\tscript:" も javascript: として判定され、許可リストで落ちる。
 */
export function safeHref(raw: string): string | undefined {
  try {
    const url = new URL(raw);
    return ALLOWED_PROTOCOLS.has(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/** Notion の日付を JST の +09:00 付き ISO 8601 にする。日付だけなら JST の 0 時とする */
export function toJst(start: string): string | undefined {
  const value = /^\d{4}-\d{2}-\d{2}$/.test(start) ? `${start}T00:00:00+09:00` : start;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return undefined;
  return `${new Date(time + 9 * 60 * 60 * 1000).toISOString().slice(0, 19)}+09:00`;
}

/** 公開中で、表示に必要な項目がそろったページだけを返す。それ以外は null（一覧にも詳細にも出さない） */
export function toMeta(raw: unknown): NewsMeta | null {
  const parsed = page.safeParse(raw);
  if (!parsed.success) return null;
  const p = parsed.data.properties;
  const slug = plain(p.スラッグ.rich_text);
  const title = plain(p.タイトル.title);
  const date = p.公開日.date ? toJst(p.公開日.date.start) : undefined;
  if (!SLUG.test(slug) || !title || !date || p.カテゴリ.select?.name !== "お知らせ") return null;
  return { id: parsed.data.id, slug, title, date, category: "お知らせ", summaryText: p.概要 ? plain(p.概要.rich_text) : "" };
}

/** 新しい順に並べ、同じスラッグは新しいほうだけを残す */
export function sortMetas(metas: NewsMeta[]): NewsMeta[] {
  const sorted = [...metas].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const seen = new Set<string>();
  return sorted.filter((meta) => !seen.has(meta.slug) && seen.add(meta.slug));
}

const block = z.object({ type: z.enum(blockTypes) }).catchall(z.unknown());

export function toBlocks(raws: unknown[]): Block[] {
  const blocks: Block[] = [];
  for (const raw of raws) {
    const parsed = block.safeParse(raw);
    if (!parsed.success) continue;
    const body = z.object({ rich_text: richTexts }).safeParse(parsed.data[parsed.data.type]);
    if (!body.success) continue;
    const richText = textOnly(body.data.rich_text).map((item): RichText => {
      const href = item.text?.link ? safeHref(item.text.link.url) : undefined;
      return { text: item.plain_text, bold: item.annotations?.bold === true, ...(href ? { href } : {}) };
    });
    blocks.push({ type: parsed.data.type, richText });
  }
  return blocks;
}

export function toItem(meta: NewsMeta, blocks: Block[]): NewsItem {
  const fallback = blocks.map((b) => b.richText.map((r) => r.text).join("")).join(" ").trim();
  const { slug, title, date, category } = meta;
  // 文字数はコードポイントで数え、絵文字などのサロゲートペアを途中で切らない
  const summary = Array.from(meta.summaryText || fallback).slice(0, SUMMARY_MAX).join("");
  return { slug, title, date, category, summary, blocks };
}
