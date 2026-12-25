import { afterEach, expect, test, vi } from "vitest";
import type { ContactSubmission } from "../lib/contact/schema";

const { createTransport, sendMail } = vi.hoisted(() => {
  const sendMail = vi.fn(async () => ({}));
  return { sendMail, createTransport: vi.fn(() => ({ sendMail })) };
});
vi.mock("nodemailer", () => ({ default: { createTransport } }));

const { createGmailSendMail, createMailSink } = await import("../lib/contact/mail");

const submission: ContactSubmission = { name: "テスト氏名", email: "test@example.invalid", message: "テスト本文", privacyConsent: true };
afterEach(() => vi.clearAllMocks());

test.each([
  { user: undefined, pass: "secret-pass" },
  { user: "sender@example.invalid", pass: undefined },
  { user: "", pass: "" },
])("鍵が未設定なら送信手段を作らず、送らない（%o）", async auth => {
  const send = createGmailSendMail(auth);
  expect(send).toBeUndefined();
  await expect(createMailSink({ sendMail: send })(submission)).resolves.toBeUndefined();
  expect(createTransport).not.toHaveBeenCalled();
  expect(sendMail).not.toHaveBeenCalled();
});

test("Gmail SMTP に 465・TLS・証明書検証・有限の timeout・ログなしで接続する", async () => {
  const send = createGmailSendMail({ user: "sender@example.invalid", pass: "secret-pass" });
  expect(createTransport).toHaveBeenCalledTimes(1);
  expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: "sender@example.invalid", pass: "secret-pass" },
    tls: expect.objectContaining({ rejectUnauthorized: true }),
    logger: false,
    debug: false,
  }));
  const [options] = createTransport.mock.calls[0] as unknown as [Record<string, number>];
  for (const key of ["connectionTimeout", "greetingTimeout", "socketTimeout", "dnsTimeout"]) {
    expect(Number.isFinite(options[key]) && options[key] > 0, key).toBe(true);
  }

  await createMailSink({ sendMail: send })(submission);
  expect(sendMail).toHaveBeenCalledTimes(1);
  expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
    to: { name: "", address: "test@example.invalid" },
    from: "株式会社セレソン <no-reply@selecao.ai>",
    replyTo: "info@selecao.ai",
  }));
});

test("送信失敗では秘密値・入力・原文を含まないエラーで reject し、ログに出さない", async () => {
  const spies = (["log", "info", "warn", "error", "debug"] as const).map(method => vi.spyOn(console, method).mockImplementation(() => {}));
  const failing = vi.fn(async () => { throw new Error("535 secret-pass test@example.invalid テスト本文"); });
  const error = await createMailSink({ sendMail: failing })(submission).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(Error);
  expect((error as Error).message).toBe("自動返信メール送信失敗");
  expect((error as Error).cause).toBeUndefined();
  expect(failing).toHaveBeenCalledTimes(1);
  for (const spy of spies) { expect(spy).not.toHaveBeenCalled(); spy.mockRestore(); }
});
