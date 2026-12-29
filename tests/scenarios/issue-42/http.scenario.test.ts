import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { bot, json, LIMIT, padded, request, setup, withEnabled } from "./entry";
import { validInput } from "./input";

// HTTP 契約（#42）: JSON 不正 400、origin/bot 403、本文過大 413、content-type 415、入力 422、
// 送信無効/検証不能 503。どの拒否でも送り先（Notion・Slack・自動返信）を1回も呼ばない。
// 送信を有効・BotID を人と判定した状態を既定にして、拒否の理由を1つずつ作る。
// Preview では送信無効・BotID の状態が固定され、拒否の順番も決めていないため、
// 状態を差し替えられる Vitest 型で確かめる（Preview 型は preview.scenario.spec.ts）。
beforeEach(() => withEnabled("true"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test("有効な入力は 200 になる（拒否の検査の対照）", async () => {
  const { handler, notion } = await setup();
  expect((await handler(request())).status).toBe(200);
  expect(notion).toHaveBeenCalledTimes(1);
});

test.each([
  ["閉じていない JSON", '{"name":"山田シナリオ五十"'],
  ["空の本文", ""],
  ["JSON でない文字列", "name=山田シナリオ五十"],
])("JSON として読めない本文は 400 で、送り先を呼ばない: %s", async (_name, body) => {
  const { handler, sinkCalls } = await setup();
  expect((await handler(request({ body }))).status).toBe(400);
  expect(sinkCalls()).toBe(0);
});

test.each([
  ["text/plain", "text/plain;charset=UTF-8"],
  ["フォーム形式", "application/x-www-form-urlencoded"],
  ["multipart", "multipart/form-data; boundary=scenario50"],
  ["指定なし", null],
])("JSON 以外の content-type は、本文が正しい JSON でも 415 で、送り先を呼ばない: %s", async (_name, contentType) => {
  const { handler, sinkCalls } = await setup();
  // 文字列の本文は Request が text/plain を補うため、バイト列で渡して「指定なし」を作る。
  const body = new TextEncoder().encode(json(validInput()));
  expect((await handler(request({ body, contentType }))).status).toBe(415);
  expect(sinkCalls()).toBe(0);
});

test("本文がちょうど 32 KiB なら受け付け、1 バイトでも超えると 413 で、送り先を呼ばない", async () => {
  const input = validInput();
  const atLimit = await setup();
  expect((await atLimit.handler(request({ body: padded(input, LIMIT) }))).status).toBe(200);
  const over = await setup();
  expect((await over.handler(request({ body: padded(input, LIMIT + 1) }))).status).toBe(413);
  expect(over.sinkCalls()).toBe(0);
});

test("本文の大きさは文字数でなく UTF-8 のバイト数で数える", async () => {
  // 文字数は 32768 未満のまま、バイト数だけ上限を超える本文。
  const input = { ...validInput(), message: "あ".repeat(2000) };
  const body = padded(input, LIMIT + 1);
  expect(body.length).toBeLessThan(LIMIT);
  const { handler, sinkCalls } = await setup();
  expect((await handler(request({ body }))).status).toBe(413);
  expect(sinkCalls()).toBe(0);
});

test("content-length を付けない本文（ストリーム）でも、32 KiB を超えたら 413 で、送り先を呼ばない", async () => {
  const bytes = new TextEncoder().encode(padded(validInput(), LIMIT * 4));
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (let offset = 0; offset < bytes.length; offset += 4096) controller.enqueue(bytes.slice(offset, offset + 4096));
      controller.close();
    },
  });
  const { handler, sinkCalls } = await setup();
  const response = await handler(request({ body }));
  expect(response.status).toBe(413);
  expect(sinkCalls()).toBe(0);
});

test("本文を 32 KiB で打ち切り、終わりまで読まずに 413 を返す", async () => {
  // 上限を超えた後も閉じないストリーム。全量を読んでから大きさを調べる実装は応答できない。
  const chunk = new TextEncoder().encode(" ".repeat(4096));
  let sent = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent > LIMIT * 4) return new Promise<void>(() => {});
      controller.enqueue(chunk);
      sent += chunk.length;
    },
  });
  const { handler, sinkCalls } = await setup();
  const timeout = new Promise<"timeout">((resolve) => setTimeout(() => resolve("timeout"), 2_000));
  const result = await Promise.race([handler(request({ body })), timeout]);
  expect(result, "本文の終わりを待たずに応答する").not.toBe("timeout");
  expect((result as Response).status).toBe(413);
  expect(sinkCalls()).toBe(0);
});

test("content-length が実際より小さく申告されていても、実際の本文で 413 にする", async () => {
  const { handler, sinkCalls } = await setup();
  const response = await handler(request({ body: padded(validInput(), LIMIT * 2), headers: { "content-length": "100" } }));
  expect(response.status).toBe(413);
  expect(sinkCalls()).toBe(0);
});

test.each([
  ["別のサイト", "https://evil.example"],
  ["http", "http://selecao.ai"],
  ["前方一致だけ", "https://selecao.ai.evil.example"],
  ["サブドメイン", "https://www.selecao.ai"],
  ["null", "null"],
  ["origin なし", null],
])("origin が許可リストと完全一致しなければ 403 で、送り先を呼ばない: %s", async (_name, origin) => {
  const { handler, sinkCalls } = await setup();
  expect((await handler(request({ origin }))).status).toBe(403);
  expect(sinkCalls()).toBe(0);
});

const invalid: [string, Record<string, unknown>][] = [
  ["お名前がない", { name: undefined }],
  ["お名前が空", { name: "" }],
  ["お名前が101字", { name: "あ".repeat(101) }],
  ["お名前に CRLF", { name: "山田\r\nBcc: attacker@example.com" }],
  ["お名前に LF", { name: "山田\nBcc: attacker@example.com" }],
  ["メールがない", { email: undefined }],
  ["メールの形式が不正", { email: "not-an-email" }],
  ["メールが255字", { email: `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(59)}.jp` }],
  ["メールに CRLF", { email: "scenario@example.com\r\nBcc: attacker@example.com" }],
  ["会社名が201字", { company: "あ".repeat(201) }],
  ["Webサイトが URL でない", { website: "not a url" }],
  ["お問い合わせ内容がない", { message: undefined }],
  ["お問い合わせ内容が空", { message: "" }],
  ["お問い合わせ内容が2001字", { message: "あ".repeat(2001) }],
  ["同意がない", { privacyConsent: undefined }],
  ["同意が false", { privacyConsent: false }],
  ["お名前が文字列でない", { name: 123 }],
];

test.each(invalid)("入力が不正なら 422 で、送り先を呼ばない: %s", async (_name, change) => {
  const input = { ...validInput(), ...change };
  for (const [key, value] of Object.entries(change)) if (value === undefined) delete input[key];
  const { handler, sinkCalls } = await setup();
  expect((await handler(request({ body: json(input) }))).status).toBe(422);
  expect(sinkCalls()).toBe(0);
});

test("境界値ちょうどの入力と、任意項目の省略は受け付ける", async () => {
  // 255字の検査と対にして、254字を拒否する実装を見逃さない。
  const email = `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(58)}.jp`;
  expect(email.length).toBe(254);
  const cases: Record<string, unknown>[] = [
    { ...validInput(), name: "あ".repeat(100), company: "あ".repeat(200), message: "あ".repeat(2000) },
    { ...validInput(), email },
    // お問い合わせ内容は複数行の入力欄なので、改行を含めても受け付ける。
    { ...validInput(), message: "1行目\n2行目\r\n3行目" },
    { name: "山田", email: "scenario@example.com", message: "本文", privacyConsent: true },
  ];
  for (const input of cases) {
    const { handler } = await setup();
    expect((await handler(request({ body: json(input) }))).status).toBe(200);
  }
});

test.each([
  ["未設定", undefined],
  ["空文字", ""],
  ["false", "false"],
  ["大文字の TRUE", "TRUE"],
  ["1", "1"],
  ["前後に空白", " true "],
])("CONTACT_SEND_ENABLED が文字列 true 以外なら 503 で、送り先を呼ばない: %s", async (_name, value) => {
  withEnabled(value);
  const { handler, sinkCalls } = await setup();
  expect((await handler(request())).status).toBe(503);
  expect(sinkCalls()).toBe(0);
});

test("BotID が bot と判定したら 403 で、送り先を呼ばない", async () => {
  const { handler, checkBot, sinkCalls } = await setup({ checkBot: async () => bot() });
  expect((await handler(request())).status).toBe(403);
  expect(checkBot).toHaveBeenCalled();
  expect(sinkCalls()).toBe(0);
});

test("BotID で判定できなければ 503 で、送り先を呼ばない", async () => {
  const { handler, checkBot, sinkCalls } = await setup({ checkBot: async () => { throw new Error("botid unavailable"); } });
  expect((await handler(request())).status).toBe(503);
  expect(checkBot).toHaveBeenCalled();
  expect(sinkCalls()).toBe(0);
});

test.each([
  ["文字列", "spam"],
  ["URL", "https://spam.example"],
])("ハニーポットに値があると送り先を呼ばず、200 を返さない: %s", async (_name, honeypot) => {
  const { handler, sinkCalls } = await setup();
  const response = await handler(request({ body: json({ ...validInput(), honeypot }) }));
  expect(response.status).not.toBe(200);
  expect(sinkCalls()).toBe(0);
});
