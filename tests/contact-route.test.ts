// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const { checkBot, sendMail, createTransport } = vi.hoisted(() => {
  const sendMail = vi.fn();
  return { checkBot: vi.fn(), sendMail, createTransport: vi.fn(() => ({ sendMail })) };
});
vi.mock("botid/server", () => ({ checkBotId: checkBot }));
vi.mock("botid/client/core", () => ({ initBotId: vi.fn() }));
vi.mock("nodemailer", () => ({ default: { createTransport } }));
import { POST } from "../app/api/contact/route";

const input = { name: "テスト", email: "fixture@example.invalid", message: "本文", privacyConsent: true };
const request = () => new Request("https://selecao.ai/api/contact", { method: "POST", headers: { origin: "https://selecao.ai", "content-type": "application/json" }, body: JSON.stringify(input) });
let transport: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.stubEnv("CONTACT_SEND_ENABLED", "true");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("NOTION_TOKEN", "dummy-notion");
  vi.stubEnv("CONTACT_NOTION_DATA_SOURCE_ID", "dummy-source");
  vi.stubEnv("SLACK_WEBHOOK_URL", "https://fixture.invalid/slack");
  vi.stubEnv("SMTP_USER", "sender@example.invalid");
  vi.stubEnv("SMTP_APP_PASSWORD", "dummy-password");
  checkBot.mockResolvedValue({ isBot: false });
  sendMail.mockResolvedValue({});
  transport = vi.fn(async () => Response.json({ url: "https://www.notion.so/fixture" }));
  vi.stubGlobal("fetch", transport);
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.clearAllMocks(); });

test("実ルートは環境変数を既存の送り先に渡し、登録後に通知・自動返信する", async () => {
  expect((await POST(request())).status).toBe(200);
  expect(transport).toHaveBeenCalledTimes(2);
  const [url, options] = transport.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe("https://api.notion.com/v1/pages");
  expect(options.headers).toMatchObject({ authorization: "Bearer dummy-notion" });
  expect(JSON.parse(options.body as string).parent).toEqual({ data_source_id: "dummy-source" });
  expect(transport.mock.calls[1][0]).toBe("https://fixture.invalid/slack");
  expect(sendMail).toHaveBeenCalledTimes(1);
  expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: { name: "", address: input.email } }));
});

test.each([undefined, "", "false", "TRUE", " true "])("フラグ %s では外部に送らない", async value => {
  vi.stubEnv("CONTACT_SEND_ENABLED", value);
  expect((await POST(request())).status).toBe(503);
  expect(transport).not.toHaveBeenCalled();
  expect(sendMail).not.toHaveBeenCalled();
  expect(createTransport).not.toHaveBeenCalled();
});
test("Preview はフラグが true でも送らない", async () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  expect((await POST(request())).status).toBe(503);
  expect(transport).not.toHaveBeenCalled();
  expect(sendMail).not.toHaveBeenCalled();
  expect(createTransport).not.toHaveBeenCalled();
});
test.each(["NOTION_TOKEN", "CONTACT_NOTION_DATA_SOURCE_ID"])("%s がなければ登録も後続も送らない", async key => {
  vi.stubEnv(key, "");
  expect((await POST(request())).status).toBe(503);
  expect(transport).not.toHaveBeenCalled();
  expect(sendMail).not.toHaveBeenCalled();
});
test.each(["SLACK_WEBHOOK_URL", "SMTP_USER", "SMTP_APP_PASSWORD"])("%s 不足でも登録成功は維持し、不足した通知は送らない", async key => {
  vi.stubEnv(key, "");
  expect((await POST(request())).status).toBe(200);
  expect(transport).toHaveBeenCalledTimes(key === "SLACK_WEBHOOK_URL" ? 1 : 2);
  expect(sendMail).toHaveBeenCalledTimes(key === "SLACK_WEBHOOK_URL" ? 1 : 0);
});

test("実ルートは Preview の origin を403で拒否し、BotIDを呼ばず no-store を返す", async () => {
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
  expect(response.status).toBe(200);
});
