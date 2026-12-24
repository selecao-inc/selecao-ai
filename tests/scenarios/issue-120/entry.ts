import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect } from "vitest";

// #120 の読み込みの入口（PR #135 で提案し、大野さんの決定を待つ契約）。
// 実装前は存在しないので、静的 import ではなく existsSync の検査失敗として表す（verification.md）。
// runner はこのディレクトリを対象 checkout にコピーして実行するため、ここからの相対パスで対象コードを指す。
const root = join(import.meta.dirname, "../../..");

export async function loadFunction(relativePath: string, name: string): Promise<(...args: unknown[]) => unknown> {
  const path = join(root, relativePath);
  expect(existsSync(path), `${relativePath} が存在する`).toBe(true);
  const entryModule = await import(/* @vite-ignore */ pathToFileURL(path).href);
  expect(typeof entryModule[name], `${relativePath} が ${name} を export する`).toBe("function");
  return entryModule[name];
}

export type Service = { id: string; name: string };
export type Tag = { id: string; label: string; service: string };
export type Consult = { id: string; title: string; tag: string };

export async function getServices() {
  return (await (await loadFunction("lib/content/services.ts", "getServices"))()) as Service[];
}

export async function getTags() {
  return (await (await loadFunction("lib/content/tags.ts", "getTags"))()) as Tag[];
}

export async function getConsults() {
  return (await (await loadFunction("lib/content/consults.ts", "getConsults"))()) as Consult[];
}
