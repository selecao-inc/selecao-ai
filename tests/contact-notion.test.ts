import { expect, test, vi } from "vitest";
import { createNotionSink } from "@/lib/contact/notion";
import { contactSchema, type ContactSubmission } from "@/lib/contact/schema";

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

// 受付が通す長さで作る（スキーマで検証してから送る）。
const email = (length: number) => {
  const domain = `${"b".repeat(63)}.${"c".repeat(63)}.example.jp`;
  return `${"a".repeat(length - domain.length - 1)}@${domain}`;
};
const website = (length: number) => `https://example.invalid/${"p".repeat(length - 24)}`;

test("Notion の上限ちょうどのメール・Webサイトは項目に入れる", async () => {
  const { send, properties } = setup();
  const input = contactSchema.parse({ ...base, email: email(200), website: website(2000) });
  await send(input);
  const p = await properties();
  expect(p["メール"]).toEqual({ email: input.email });
  expect(p["Webサイト"]).toEqual({ url: input.website });
  expect(p["備考"].rich_text.map((part: { text: { content: string } }) => part.text.content).join("")).toBe("本文");
});

test("Notion の上限を超えたメール・Webサイトは項目に入れず、備考の末尾に残して成功する", async () => {
  const { send, properties } = setup();
  const input = contactSchema.parse({ ...base, email: email(254), website: website(2048) });
  expect(await send(input)).toEqual({ url: "https://www.notion.so/page" });
  const p = await properties();
  expect(p).not.toHaveProperty("メール");
  expect(p).not.toHaveProperty("Webサイト");
  const note = p["備考"].rich_text.map((part: { text: { content: string } }) => part.text.content).join("");
  expect(note).toBe(`本文\n\nメール: ${input.email}\nWebサイト: ${input.website}`);
  for (const part of p["備考"].rich_text) expect(part.text.content.length).toBeLessThanOrEqual(2000);
});

test("片方だけ超えたときは、超えた値だけを備考に残す", async () => {
  const { send, properties } = setup();
  const input = contactSchema.parse({ ...base, email: email(201), website: website(100) });
  await send(input);
  const p = await properties();
  expect(p).not.toHaveProperty("メール");
  expect(p["Webサイト"]).toEqual({ url: input.website });
  expect(p["備考"].rich_text.map((part: { text: { content: string } }) => part.text.content).join("")).toBe(`本文\n\nメール: ${input.email}`);
});

test("フォームにない選択肢は送らない", async () => {
  const { send, transport } = setup();
  await expect(send({ ...base, topic: "存在しない" })).rejects.toThrow();
  expect(transport).not.toHaveBeenCalled();
});
