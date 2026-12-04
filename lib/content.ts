import "server-only";

import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fromMarkdown } from "mdast-util-from-markdown";
import { parseDocument } from "yaml";

export type ContentItem = {
  id: string;
  title: string;
  summary: string;
  order: number;
  published: boolean;
  bodyMarkdown: string;
};

export type ContentOptions = { contentDir?: string };

export class ContentError extends Error {
  constructor(file: string, reason: string) {
    super(`${file}: ${reason}`);
    this.name = "ContentError";
  }
}

type MarkdownNode = {
  type: string;
  url?: string;
  identifier?: string;
  children?: MarkdownNode[];
};

function walk(node: MarkdownNode, inspect: (node: MarkdownNode) => void) {
  inspect(node);
  node.children?.forEach((child) => walk(child, inspect));
}

function rejectHtml(source: string, file: string) {
  const tree = fromMarkdown(source);
  walk(tree, (node) => {
    if (node.type === "html") throw new ContentError(file, "raw HTML は使用できません");
  });
  return tree;
}

function validateMarkdown(source: string, file: string) {
  const tree = rejectHtml(source, file);
  const definitions = new Map<string, string>();
  walk(tree, (node) => {
    // CommonMark は同じ識別子の最初の定義を使う。未使用の定義はリンクではない。
    if (node.type === "definition" && node.identifier !== undefined && !definitions.has(node.identifier)) {
      definitions.set(node.identifier, node.url!);
    }
  });
  walk(tree, (node) => {
    let url: string | undefined;
    if (node.type === "link" || node.type === "image") url = node.url;
    if (node.type === "linkReference" || node.type === "imageReference") {
      url = definitions.get(node.identifier!);
    }
    if (url === undefined) return;
    // AST の URL は文字参照・Markdown エスケープを解釈済み。
    // ブラウザが authority として扱う //・/\ と、/ 直後の制御文字を拒否する。
    const internalPath = url.startsWith("/") && !/^\/[\/\\\u0000-\u001f\u007f-\u009f]/u.test(url);
    if (!/^(https:|mailto:|tel:|#)/i.test(url) && !internalPath) {
      throw new ContentError(file, "許可されていないリンク・画像 URL です");
    }
  });
}

function parseContent(source: string, file: string): ContentItem {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(source);
  if (!match) throw new ContentError(file, "YAML front matter が必要です");
  let fields: unknown;
  try {
    const document = parseDocument(match[1]);
    if (document.errors.length) throw new Error("invalid YAML");
    fields = document.toJS({ maxAliasCount: 100 });
  } catch {
    // パーサーの例外には原稿そのものが含まれ得るため、ファイル名と理由だけを返す。
    throw new ContentError(file, "YAML front matter が不正です");
  }
  if (typeof fields !== "object" || fields === null || Array.isArray(fields)) {
    throw new ContentError(file, "front matter は項目のマップにしてください");
  }
  const data = fields as Record<string, unknown>;
  const allowed = ["id", "title", "summary", "order", "published", "dummy"];
  if (Object.keys(data).some((key) => !allowed.includes(key))) {
    throw new ContentError(file, "未知の front matter 項目があります");
  }
  const { id, title, summary, order, published = false, dummy = false } = data;
  if (typeof id !== "string" || !/^[a-z0-9-]+$/.test(id)) {
    throw new ContentError(file, "id は半角小文字・数字・ハイフンが必要です");
  }
  if (typeof title !== "string" || title.length === 0 || typeof summary !== "string" || summary.length === 0) {
    throw new ContentError(file, "title・summary は空でない文字列が必要です");
  }
  if (typeof order !== "number" || !Number.isInteger(order) || order < 0) {
    throw new ContentError(file, "order は0以上の整数が必要です");
  }
  if (typeof published !== "boolean" || typeof dummy !== "boolean") {
    throw new ContentError(file, "published・dummy は真偽値が必要です");
  }
  if (published && dummy) throw new ContentError(file, "ダミーは公開できません");
  const bodyMarkdown = match[2];
  if (!bodyMarkdown.trim()) throw new ContentError(file, "本文が必要です");
  rejectHtml(title, file);
  rejectHtml(summary, file);
  validateMarkdown(bodyMarkdown, file);
  return { id, title, summary, order, published, bodyMarkdown };
}

async function getItems(kind: "services" | "cases", options: ContentOptions): Promise<ContentItem[]> {
  const directory = join(options.contentDir ?? join(process.cwd(), "content"), kind);
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw new ContentError(directory, "フォルダを読み込めません");
  }
  const items: ContentItem[] = [];
  const ids = new Set<string>();
  const orders = new Set<number>();
  for (const entry of entries.filter((entry) => entry.isFile() && entry.name.endsWith(".md")).sort((a, b) => a.name.localeCompare(b.name))) {
    const file = join(directory, entry.name);
    let source: string;
    try {
      source = await readFile(file, "utf8");
    } catch {
      throw new ContentError(file, "ファイルを読み込めません");
    }
    const item = parseContent(source, file);
    // 非公開の原稿も含めて検証してから公開フィルタを適用する。
    if (ids.has(item.id) || orders.has(item.order)) throw new ContentError(file, "id または order が重複しています");
    ids.add(item.id);
    orders.add(item.order);
    items.push(item);
  }
  return items.filter((item) => item.published).sort((a, b) => a.order - b.order);
}

export function getServices(options: ContentOptions = {}): Promise<ContentItem[]> {
  return getItems("services", options);
}

export async function getService(id: string, options: ContentOptions = {}): Promise<ContentItem | null> {
  return (await getServices(options)).find((item) => item.id === id) ?? null;
}

export function getCases(options: ContentOptions = {}): Promise<ContentItem[]> {
  return getItems("cases", options);
}
