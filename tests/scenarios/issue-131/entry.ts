import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { inspect } from "node:util";
import { expect, vi } from "vitest";

// #131 の Slack 通知の入口（本 PR で提案する契約。PR 本文の「入口の契約」に同じ内容を書く）。
//
//   lib/contact/slack.ts
//     export function createSlackSink(options: {
//       webhookUrl: string | undefined;  // Incoming Webhook の URL（秘密値）。未設定・空なら送らない
//       fetch: typeof fetch;             // 送信に使う fetch。シナリオはモックを渡す
//     }): (submission, registration: { url: string }) => Promise<void>;
//
//   戻り値は #42 の差し替え口 ContactSinks["slack"]（lib/contact/sinks.ts）にそのまま渡せる関数。
//   送信の失敗（通信の失敗・2xx 以外の応答）は reject で表す（#42 の契約）。自動で送り直さない。
//   環境変数の名前と route への配線は #133 で決めるので、このシナリオでは固定しない。
//
// 実装前は存在しないので、静的 import ではなく existsSync の検査失敗として表す（verification.md）。
const root = join(import.meta.dirname, "../../..");
const slackPath = "lib/contact/slack.ts";

// 秘密値・外部エラーの原文。ログに出たら不合格。実在しないドメインにして、誤って実送信しない。
export const WEBHOOK = "https://hooks.scenario-131.invalid/services/dummy-webhook-131-do-not-leak";
export const UPSTREAM = "upstream-raw-error-131-do-not-leak";

// Notion の行の URL（#130 が返す registration.url のダミー）。
export const ROW_URL = "https://www.notion.so/scenario131row0123456789abcdef0123456789";

export const markers = {
  name: "山田シナリオ百三十一",
  email: "scenario-131-marker@example.com",
  phone: "03-1310-1310",
  company: "株式会社シナリオ百三十一",
  website: "https://scenario-131-marker.example.com/",
  // 本文の全文。記号・改行を含めない（エスケープや改行の置き換えで、全文の検査をすり抜けさせない）。
  message: "シナリオ百三十一の本文マーカーです。予算と納期について相談したい内容がここに入ります。",
} as const;
// お問い合わせ種別。lib/contact/schema.ts の contactTopics の1つ。
export const TOPIC = "パートナーシップのご提案";

export function submission(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: markers.name,
    email: markers.email,
    phone: markers.phone,
    company: markers.company,
    website: markers.website,
    topic: TOPIC,
    message: markers.message,
    privacyConsent: true,
    honeypot: "",
    ...overrides,
  };
}

type Sink = (submission: unknown, registration: { url: string }) => Promise<void>;

export async function loadFactory() {
  const path = join(root, slackPath);
  expect(existsSync(path), `${slackPath} が存在する`).toBe(true);
  vi.resetModules();
  const entryModule = await import(/* @vite-ignore */ pathToFileURL(path).href);
  expect(typeof entryModule.createSlackSink, `${slackPath} が createSlackSink を export する`).toBe("function");
  return entryModule.createSlackSink as (options: { webhookUrl: string | undefined; fetch: typeof fetch }) => Sink;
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

export type Sent = { url: string; method: string; body: string };

// respond を省略すると Slack の成功応答（200 "ok"）を返す。
export async function setup(options: { webhookUrl?: string | undefined; respond?: () => Promise<Response> } = {}) {
  const createSlackSink = await loadFactory();
  // 注入した fetch を使わず、グローバルの fetch で実送信しようとしたら検出する。
  const globalFetch = vi.fn(async () => { throw new Error("グローバルの fetch は使わない"); });
  vi.stubGlobal("fetch", globalFetch);
  const sent: Sent[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    sent.push({ url: request.url, method: request.method, body: await request.text() });
    return options.respond ? options.respond() : new Response("ok", { status: 200 });
  });
  const logs = captureLogs();
  const webhookUrl = "webhookUrl" in options ? options.webhookUrl : WEBHOOK;
  const sink = createSlackSink({ webhookUrl, fetch: fetchMock as unknown as typeof fetch });
  return { sink, fetchMock, globalFetch, sent, logs };
}

// 1回だけ送ったことを確かめ、送った JSON の中の文字列をすべて返す（text・blocks などの形は固定しない）。
export function sentStrings(sent: Sent[]) {
  expect(sent.length, "Slack に1回だけ送る").toBe(1);
  expect(sent[0].url).toBe(WEBHOOK);
  expect(sent[0].method).toBe("POST");
  let payload: unknown;
  expect(() => { payload = JSON.parse(sent[0].body); }, "本文は JSON").not.toThrow();
  expect(typeof payload === "object" && payload !== null && !Array.isArray(payload), "本文は JSON のオブジェクト").toBe(true);
  const strings: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === "string") strings.push(value);
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  walk(payload);
  const message = payload as Record<string, unknown>;
  return { payload: message, strings, displayed: displayedStrings(message), raw: sent[0].body };
}

// Slack に表示される文字列だけを集める。必要な項目（会社名・お名前・種別・リンク）はここで検査し、
// metadata など表示されない場所にだけ入れた実装を合格させない。
// 表示対象: 最上位の text と、blocks の中のキー text・url の文字列（section・context・header・
// rich_text の text、ボタンや rich_text のリンクの url）。attachments（旧形式）は数えない。
// 特殊記法・全文の検査は、表示されない場所も含めて strings（JSON 全体）で行う。
export function displayedStrings(payload: Record<string, unknown>) {
  const shown: string[] = [];
  if (typeof payload.text === "string") shown.push(payload.text);
  const walk = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") {
      for (const [key, child] of Object.entries(value)) {
        if (typeof child === "string") { if (key === "text" || key === "url") shown.push(child); }
        else walk(child);
      }
    }
  };
  walk(payload.blocks);
  return shown;
}
