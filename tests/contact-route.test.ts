// @vitest-environment node
import { afterEach, expect, test, vi } from "vitest";

vi.mock("botid/server", () => ({ checkBotId: vi.fn(async () => ({ isBot: false, isHuman: true, bypassed: false })) }));
vi.mock("botid/client/core", () => ({ initBotId: vi.fn() }));
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

test("実ルートも送信無効では BotID・外部送信を呼ばず、同じ origin の Preview 要求に no-store を返す", async () => {
  vi.stubEnv("CONTACT_SEND_ENABLED", "false");
  vi.spyOn(console, "info").mockImplementation(() => {});
  const { POST } = await import("../app/api/contact/route");
  const { checkBotId } = await import("botid/server");
  const response = await POST(new Request("https://preview.example/api/contact", { method: "POST", headers: { origin: "https://preview.example", "content-type": "application/json" }, body: "{}" }));
  expect(response.status).toBe(403);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(checkBotId).not.toHaveBeenCalled();
});

test("BotID のブラウザ保護とサーバー検証が同じ POST に対になる", async () => {
  const { initBotId } = await import("botid/client/core");
  await import("../instrumentation-client");
  expect(initBotId).toHaveBeenCalledWith({ protect: [{ path: "/api/contact", method: "POST" }] });
  vi.stubEnv("CONTACT_SEND_ENABLED", "true");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.spyOn(console, "info").mockImplementation(() => {});
  const { POST } = await import("../app/api/contact/route");
  const { checkBotId } = await import("botid/server");
  const response = await POST(new Request("https://selecao.ai/api/contact", { method: "POST", headers: { origin: "https://selecao.ai", "content-type": "application/json" }, body: JSON.stringify({ name: "テスト", email: "test@example.com", message: "本文", privacyConsent: true }) }));
  expect(checkBotId).toHaveBeenCalledWith({ advancedOptions: { checkLevel: "basic" } });
  expect(response.status).toBe(503);
});
