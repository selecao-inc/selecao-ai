// @vitest-environment node
import { afterEach, expect, test, vi } from "vitest";
import { contactSchema, contactSources, contactTopics } from "../lib/contact/schema";
import { createContactHandler } from "../lib/contact/handler";
import { createMockContactSinks, unavailableSinks } from "../lib/contact/sinks";

const input = { name: "テスト", email: "test@example.com", message: "本文", privacyConsent: true };
const request = () => new Request("https://selecao.ai/api/contact", { method: "POST", headers: { origin: "https://selecao.ai", "content-type": "application/json" }, body: JSON.stringify(input) });
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

test("任意項目の境界、選択肢、HTTP(S)制約を検査する", () => {
  for (const key of ["phone", "company", "utmSource", "utmMedium", "utmCampaign", "utmTerm", "utmContent"]) {
    expect(contactSchema.safeParse({ ...input, [key]: "a".repeat(200) }).success).toBe(true);
    expect(contactSchema.safeParse({ ...input, [key]: "a".repeat(201) }).success).toBe(false);
    expect(contactSchema.safeParse({ ...input, [key]: "a\r\nBcc:test@example.com" }).success).toBe(false);
  }
  for (const key of ["website", "referrer"]) {
    const url = "https://example.com/";
    expect(contactSchema.safeParse({ ...input, [key]: url + "a".repeat(2048 - url.length) }).success).toBe(true);
    expect(contactSchema.safeParse({ ...input, [key]: url + "a".repeat(2049 - url.length) }).success).toBe(false);
    expect(contactSchema.safeParse({ ...input, [key]: "javascript:alert(1)" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...input, [key]: "" }).success).toBe(true);
  }
  for (const source of contactSources) expect(contactSchema.safeParse({ ...input, source }).success).toBe(true);
  for (const topic of contactTopics) expect(contactSchema.safeParse({ ...input, topic }).success).toBe(true);
  expect(contactSchema.safeParse({ ...input, source: "未定義" }).success).toBe(false);
  expect(contactSchema.safeParse({ ...input, topic: "未定義" }).success).toBe(false);
});

test.each([{ isBot: false, bypassed: true }, { isBot: false, isHuman: false }, {}])("BotID のバイパス・判定欠落は登録しない: %j", async result => {
  vi.stubEnv("CONTACT_SEND_ENABLED", "true");
  vi.spyOn(console, "info").mockImplementation(() => {});
  const sinks = createMockContactSinks();
  const notion = vi.spyOn(sinks, "notion");
  const handler = createContactHandler({ allowedOrigins: ["https://selecao.ai"], checkBot: async () => result as { isBot: boolean }, sinks });
  expect((await handler(request())).status).toBe(503);
  expect(notion).not.toHaveBeenCalled();
});

test("Notion の行 URL を Slack に渡し、未知の入力キーを送り先へ渡さない", async () => {
  vi.stubEnv("CONTACT_SEND_ENABLED", "true");
  vi.spyOn(console, "info").mockImplementation(() => {});
  const sinks = createMockContactSinks();
  const slack = vi.spyOn(sinks, "slack");
  const handler = createContactHandler({ allowedOrigins: ["https://selecao.ai"], checkBot: async () => ({ isBot: false }), sinks });
  expect((await handler(request())).status).toBe(200);
  expect(slack).toHaveBeenCalledWith(input, { url: "https://www.notion.so/mock-contact" });
  expect(contactSchema.parse({ ...input, token: "破棄" })).not.toHaveProperty("token");
});

test("未接続の送り先と Preview は成功にしない", async () => {
  vi.stubEnv("CONTACT_SEND_ENABLED", "true");
  vi.spyOn(console, "info").mockImplementation(() => {});
  const checkBot = vi.fn(async () => ({ isBot: false }));
  const handler = createContactHandler({ allowedOrigins: ["https://selecao.ai"], checkBot, sinks: unavailableSinks });
  expect((await handler(request())).status).toBe(503);
  checkBot.mockClear();
  vi.stubEnv("VERCEL_ENV", "preview");
  expect((await handler(request())).status).toBe(503);
  expect(checkBot).not.toHaveBeenCalled();
});
