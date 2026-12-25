import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { inspect } from "node:util";
import { expect, vi } from "vitest";
import { markers, validInput } from "./input";

// #42 の受付処理の入口（本 PR で提案する契約。PR 本文の「入口の契約」に同じ内容を書く）。
//
//   lib/contact/handler.ts
//     export function createContactHandler(deps: {
//       allowedOrigins: string[];                       // origin の許可リスト（完全一致）
//       checkBot: () => Promise<{ isBot: boolean }>;    // BotID のサーバー検証。判定できないときは reject
//       sinks: {
//         notion: (submission) => Promise<{ url: string }>;  // Notion 登録。失敗は reject
//         slack: (submission, registration) => Promise<void>; // Slack 通知。失敗は reject
//         mail: (submission) => Promise<void>;                 // 自動返信。失敗は reject
//       };
//     }): (request: Request) => Promise<Response>;
//
//   app/api/contact/route.ts の POST は、本番の依存を渡した createContactHandler の戻り値にする。
//   CONTACT_SEND_ENABLED（#40 の設定契約）は process.env から読む。
//
// 実装前は存在しないので、静的 import ではなく existsSync の検査失敗として表す（verification.md）。
const root = join(import.meta.dirname, "../../..");
const handlerPath = "lib/contact/handler.ts";

export const ORIGIN = "https://selecao.ai";
export const ENDPOINT = `${ORIGIN}/api/contact`;
export const LIMIT = 32 * 1024;

// 送り先の失敗に含める秘密値・外部エラーの原文。応答・ログに出たら不合格。
export const SECRET = "dummy-secret-50-do-not-leak";
export const UPSTREAM = "upstream-raw-error-50-do-not-leak";
export const leakMarkers = [...Object.values(markers), SECRET, UPSTREAM];

export const human = () => ({ isBot: false, isHuman: true, isVerifiedBot: false, bypassed: false });
export const bot = () => ({ isBot: true, isHuman: false, isVerifiedBot: false, bypassed: false });
export const upstreamError = () => new Error(`${UPSTREAM} token=${SECRET}`);

type Handler = (request: Request) => Promise<Response>;

export async function loadFactory() {
  const path = join(root, handlerPath);
  expect(existsSync(path), `${handlerPath} が存在する`).toBe(true);
  vi.resetModules();
  const entryModule = await import(/* @vite-ignore */ pathToFileURL(path).href);
  expect(typeof entryModule.createContactHandler, `${handlerPath} が createContactHandler を export する`).toBe("function");
  return entryModule.createContactHandler as (deps: unknown) => Handler;
}

// ログは console と標準出力・標準エラーのどこに出ても拾う。
export function captureLogs() {
  const lines: string[] = [];
  for (const method of ["log", "info", "warn", "error", "debug", "trace"] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      lines.push(args.map((arg) => (typeof arg === "string" ? arg : inspect(arg, { depth: 10 }))).join(" "));
    });
  }
  for (const stream of [process.stdout, process.stderr]) {
    vi.spyOn(stream, "write").mockImplementation(((chunk: unknown) => {
      lines.push(String(chunk));
      return true;
    }) as typeof stream.write);
  }
  return () => lines.join("\n");
}

export type Setup = {
  checkBot?: () => Promise<unknown>;
  notion?: () => Promise<unknown>;
  slack?: () => Promise<unknown>;
  mail?: () => Promise<unknown>;
};

export async function setup(options: Setup = {}) {
  const createContactHandler = await loadFactory();
  const checkBot = vi.fn(options.checkBot ?? (async () => human()));
  const notion = vi.fn(options.notion ?? (async () => ({ url: "https://www.notion.so/dummy-row-50" })));
  const slack = vi.fn(options.slack ?? (async () => undefined));
  const mail = vi.fn(options.mail ?? (async () => undefined));
  const logs = captureLogs();
  const handler = createContactHandler({ allowedOrigins: [ORIGIN], checkBot, sinks: { notion, slack, mail } });
  const sinkCalls = () => notion.mock.calls.length + slack.mock.calls.length + mail.mock.calls.length;
  return { handler, checkBot, notion, slack, mail, logs, sinkCalls };
}

export type RequestOptions = {
  body?: BodyInit | null;
  contentType?: string | null;
  origin?: string | null;
  headers?: Record<string, string>;
};

export function request(options: RequestOptions = {}) {
  const headers = new Headers(options.headers);
  const contentType = options.contentType === undefined ? "application/json" : options.contentType;
  if (contentType !== null) headers.set("content-type", contentType);
  const origin = options.origin === undefined ? ORIGIN : options.origin;
  if (origin !== null) headers.set("origin", origin);
  const body = options.body === undefined ? JSON.stringify(validInput()) : options.body;
  return new Request(ENDPOINT, { method: "POST", headers, body, duplex: "half" } as RequestInit);
}

export function json(input: Record<string, unknown>) {
  return JSON.stringify(input);
}

// 空白で埋めて、UTF-8 でちょうど bytes バイトの JSON にする（JSON として同じ値のまま）。
export function padded(input: Record<string, unknown>, bytes: number) {
  const text = JSON.stringify(input);
  const size = new TextEncoder().encode(text).length;
  expect(size, "埋める前の本文が目標の大きさ以下").toBeLessThanOrEqual(bytes);
  return text.slice(0, -1) + " ".repeat(bytes - size) + "}";
}

// undefined は未設定（環境変数を消す）を表す。stubEnv に元の値を記録させてから消し、
// vi.unstubAllEnvs() で元に戻せるようにする。既定値は置かない（undefined が既定値に化けるため）。
export function withEnabled(value: string | undefined) {
  vi.stubEnv("CONTACT_SEND_ENABLED", value ?? "");
  if (value === undefined) delete process.env.CONTACT_SEND_ENABLED;
}
