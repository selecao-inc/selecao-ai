import { afterEach, expect, test, vi } from "vitest";
import { bot, json, leakMarkers, LIMIT, padded, request, setup, upstreamError, withEnabled, type RequestOptions, type Setup } from "./entry";
import { markers, validInput } from "./input";

// 応答は no-store で、入力値・秘密値・外部エラーの原文を返さない。ログにも残さない（#42）。
// HTTP 契約のすべての分岐（成功と拒否）で確かめる。
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

type Case = { name: string; status: number; enabled?: string; setup?: Setup; request?: RequestOptions };

// 不正な JSON にも目印を入れる。JSON の構文エラーの文は本文の一部を引用するため
// （例: Unexpected token '山', "山田シナリオ五十 ..." is not valid JSON）。
const cases: Case[] = [
  { name: "登録の成功", status: 200 },
  { name: "Slack 通知の失敗", status: 200, setup: { slack: async () => { throw upstreamError(); } } },
  { name: "自動返信の失敗", status: 200, setup: { mail: async () => { throw upstreamError(); } } },
  { name: "不正な JSON", status: 400, request: { body: `${markers.name} ${markers.email}` } },
  { name: "content-type が JSON でない", status: 415, request: { contentType: "text/plain", body: new TextEncoder().encode(json(validInput())) } },
  { name: "本文過大", status: 413, request: { body: padded(validInput(), LIMIT + 1) } },
  { name: "origin 不一致", status: 403, request: { origin: "https://evil.example" } },
  { name: "入力不正", status: 422, request: { body: json({ ...validInput(), email: `${markers.name}-not-an-email` }) } },
  { name: "送信無効", status: 503, enabled: "false" },
  { name: "BotID が bot", status: 403, setup: { checkBot: async () => bot() } },
  { name: "BotID で判定できない", status: 503, setup: { checkBot: async () => { throw upstreamError(); } } },
  { name: "Notion の障害", status: 503, setup: { notion: async () => { throw upstreamError(); } } },
];

test.each(cases)("$name: 応答は no-store", async (item) => {
  withEnabled(item.enabled ?? "true");
  const { handler } = await setup(item.setup);
  const response = await handler(request(item.request));
  expect(response.status).toBe(item.status);
  expect(response.headers.get("cache-control") ?? "").toMatch(/(^|,)\s*no-store\s*(,|$)/i);
});

test.each(cases)("$name: 応答とログに入力値・秘密値・外部エラーの原文を含まない", async (item) => {
  withEnabled(item.enabled ?? "true");
  const { handler, logs } = await setup(item.setup);
  const response = await handler(request(item.request));
  expect(response.status).toBe(item.status);
  const headers = JSON.stringify([...response.headers]);
  const body = await response.text();
  const logged = logs();
  for (const marker of leakMarkers) {
    expect(body.includes(marker), "応答の本文に含まない").toBe(false);
    expect(headers.includes(marker), "応答のヘッダーに含まない").toBe(false);
    expect(logged.includes(marker), "ログに含まない").toBe(false);
  }
});
