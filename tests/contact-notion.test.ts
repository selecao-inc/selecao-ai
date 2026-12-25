import { expect, test, vi } from "vitest";
import { createNotionSink } from "@/lib/contact/notion";
import type { ContactSubmission } from "@/lib/contact/schema";

const base: ContactSubmission = { name: "検査担当", email: "test@example.invalid", message: "本文", privacyConsent: true };

function setup() {
  const transport = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ url: "https://www.notion.so/page" }));
  const send = createNotionSink({ token: "t", dataSourceId: "d", fetch: transport, now: () => new Date("2026-12-24T16:02:03.456Z") });
  const properties = async () => JSON.parse(String(transport.mock.calls[0][1]?.body)).properties;
  return { send, transport, properties };
}

test("空の任意項目は送らない", async () => {
  const { send, properties } = setup();
  await send({ ...base, company: "", phone: "", website: "", topic: "", source: "", referrer: "" });
  const p = await properties();
  for (const key of ["クライアント名", "電話番号", "Webサイト", "相談サービス", "きっかけ", "流入元"]) expect(p).not.toHaveProperty(key);
  expect(p["問い合わせ日"]).toEqual({ date: { start: "2026-12-25T01:02:03+09:00" } });
});

test("2000文字を超える文字列は分割して渡す", async () => {
  const { send, properties } = setup();
  const long = `${"あ".repeat(2000)}い`;
  await send({ ...base, utmSource: "a".repeat(200), referrer: `https://example.invalid/${"b".repeat(2000)}`, message: long });
  const p = await properties();
  expect(p["備考"].rich_text.map((part: { text: { content: string } }) => part.text.content)).toEqual(["あ".repeat(2000), "い"]);
  for (const part of p["流入元"].rich_text) expect(part.text.content.length).toBeLessThanOrEqual(2000);
});

test("分割で絵文字（サロゲートペア）を切らない", async () => {
  const { send, properties } = setup();
  const message = `${"a".repeat(1999)}😀b`;
  await send({ ...base, message });
  const parts = (await properties())["備考"].rich_text.map((part: { text: { content: string } }) => part.text.content);
  expect(parts).toEqual(["a".repeat(1999), "😀b"]);
});

test("フォームにない選択肢は送らない", async () => {
  const { send, transport } = setup();
  await expect(send({ ...base, topic: "存在しない" })).rejects.toThrow();
  expect(transport).not.toHaveBeenCalled();
});
