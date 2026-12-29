import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, expect, test, vi } from "vitest";
import type { ContactSubmission } from "../../../lib/contact/schema";
import type { ContactSinks } from "../../../lib/contact/sinks";

// 入口案: 実通信の代わりに fetch と時計を注入。#42 の登録結果の型を維持する。
type Options = { token: string; dataSourceId: string; fetch: typeof fetch; now: () => Date };
type Factory = (options: Options) => ContactSinks["notion"];
let globalFetch: ReturnType<typeof vi.fn> | undefined;
async function setup(token = "scenario-token-only", dataSourceId = "scenario-data-source") {
  const path = join(import.meta.dirname, "../../../lib/contact/notion.ts");
  expect(existsSync(path), "Notion 登録の実装が存在する").toBe(true);
  const entry = await import(/* @vite-ignore */ pathToFileURL(path).href);
  expect(typeof entry.createNotionSink, "createNotionSink を公開する").toBe("function");
  const transport = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ object: "page", id: "scenario-page", url: "https://www.notion.so/scenario-page" }));
  // 注入を使わずに本物のネットワークへ出る実装は失敗させる。
  globalFetch = vi.fn().mockRejectedValue(new Error("実通信禁止"));
  vi.stubGlobal("fetch", globalFetch);
  const send = (entry.createNotionSink as Factory)({ token, dataSourceId, fetch: transport, now: () => new Date("2026-12-24T16:02:03Z") });
  return { send, transport };
}
afterEach(() => {
  try {
    // reject するだけでは、鍵なしで送信を試みる実装や二重送信を見逃す。
    if (globalFetch) expect(globalFetch).not.toHaveBeenCalled();
  } finally {
    globalFetch = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
});
const input: ContactSubmission = {
  name: "検査担当", email: "scenario@example.invalid", company: "検査会社",
  message: '**装飾ではない**\n<script>検査</script>', privacyConsent: true,
  phone: "03-0000-0000", website: "https://example.invalid/",
  topic: "その他", source: "検索エンジン",
  utmSource: "検査流入", utmMedium: "検査媒体", utmCampaign: "検査企画",
  utmTerm: "検査語", utmContent: "検査内容", referrer: "https://example.invalid/ref",
};
async function payload(transport: ReturnType<typeof vi.fn<typeof fetch>>) {
  expect(transport).toHaveBeenCalledTimes(1);
  const request = new Request(...transport.mock.calls[0]);
  expect(request.url).toBe("https://api.notion.com/v1/pages");
  expect(request.method).toBe("POST");
  expect(request.headers.get("authorization")).toBe("Bearer scenario-token-only");
  const body = await request.json();
  expect(body.parent).toEqual({ data_source_id: "scenario-data-source" });
  return body.properties;
}
const text = (value: string) => [{ type: "text", text: { content: value } }];

test("モックで1行作成し、#42 の登録URLを返す", async () => {
  const { send, transport } = await setup();
  expect(await send(input)).toEqual({ url: "https://www.notion.so/scenario-page" });
  await payload(transport);
});
test("プラットフォームとステータスが指定の既存選択肢になる", async () => {
  const { send, transport } = await setup(); await send(input);
  const p = await payload(transport);
  expect(p["プラットフォーム"]).toEqual({ select: { name: "Webサイト" } });
  expect(p["ステータス"]).toEqual({ select: { name: "問い合わせ" } });
});
test("入力をNotionの文字列項目として渡し、選択肢を一致させる", async () => {
  const { send, transport } = await setup(); await send(input);
  const p = await payload(transport);
  expect(p["名称"]).toEqual({ title: text("【Web】検査会社") });
  for (const [key, value] of [["クライアント名", input.company!], ["備考", input.message], ["担当者名", input.name]]) {
    expect(p[key]).toEqual({ rich_text: text(value) });
  }
  expect(p["メール"]).toEqual({ email: input.email });
  expect(p["電話番号"]).toEqual({ phone_number: input.phone });
  expect(p["Webサイト"]).toEqual({ url: input.website });
  expect(p["相談サービス"]).toEqual({ select: { name: input.topic } });
  expect(p["きっかけ"]).toEqual({ select: { name: input.source } });
  const origin = JSON.stringify(p["流入元"]);
  for (const value of [input.utmSource, input.utmMedium, input.utmCampaign, input.utmTerm, input.utmContent, input.referrer]) expect(origin).toContain(value);
});
test("問い合わせ日は同一時刻を +09:00 で表す", async () => {
  const { send, transport } = await setup(); await send(input);
  const p = await payload(transport);
  expect(p["問い合わせ日"]).toEqual({ date: { start: "2026-12-25T01:02:03+09:00" } });
});
for (const company of [undefined, ""]) test(`会社名なしでも登録できる（${String(company)}）`, async () => {
  const { send, transport } = await setup();
  expect(await send({ name: input.name, email: input.email, message: input.message, privacyConsent: true, company })).toHaveProperty("url");
  const p = await payload(transport);
  expect(p["名称"]).toEqual({ title: text("【Web】検査担当") });
});
for (const missing of ["token", "dataSourceId"] as const) test(`${missing} 未設定なら通信せず成功しない`, async () => {
  const { send, transport } = await setup(missing === "token" ? "" : undefined, missing === "dataSourceId" ? "" : undefined);
  await expect(send(input)).rejects.toThrow();
  expect(transport).not.toHaveBeenCalled();
});
for (const status of [400, 429, 500]) test(`Notion HTTP ${status} で成功せず再送しない`, async () => {
  const { send, transport } = await setup();
  transport.mockResolvedValue(new Response("scenario-private-error", { status }));
  await expect(send(input)).rejects.toThrow();
  expect(transport).toHaveBeenCalledTimes(1);
});
test("通信timeoutの失敗で成功せず再送しない", async () => {
  const { send, transport } = await setup();
  transport.mockRejectedValue(new DOMException("scenario-private-error", "TimeoutError"));
  await expect(send(input)).rejects.toThrow();
  expect(transport).toHaveBeenCalledTimes(1);
});
test("登録URLのない応答を成功にしない", async () => {
  const { send, transport } = await setup(); transport.mockResolvedValue(Response.json({ object: "page", id: "scenario-page" }));
  await expect(send(input)).rejects.toThrow();
});
test("正常・障害時に入力値・秘密値・外部エラー原文をログに出さない", async () => {
  const { send, transport } = await setup();
  const logs = ["log", "info", "warn", "error", "debug"] as const;
  const spies = logs.map(key => vi.spyOn(console, key).mockImplementation(() => {}));
  await send(input);
  transport.mockRejectedValue(new Error("scenario-private-error"));
  await expect(send(input)).rejects.toThrow();
  const output = JSON.stringify(spies.flatMap(spy => spy.mock.calls));
  for (const value of [...Object.values(input).filter((v): v is string => typeof v === "string"), "scenario-token-only", "scenario-private-error"]) expect(output).not.toContain(value);
});
