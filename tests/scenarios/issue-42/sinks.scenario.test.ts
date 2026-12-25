import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { leakMarkers, request, setup, upstreamError, withEnabled } from "./entry";
import { markers } from "./input";

// 成功の定義（大野の決定 2026-12-25、Issue #42・#50）:
// - 200 を返すのは Notion への登録が成功したときだけ
// - Slack 通知と自動返信は登録の後に実行し、失敗しても利用者には成功を返す。ログには結果の分類だけを残す
// - 自動で送り直さない。Notion の障害は 503
beforeEach(() => withEnabled("true"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test("Notion への登録が終わるまで応答せず、Slack 通知・自動返信も呼ばない。登録の成功後に 200 を返す", async () => {
  let finish!: (value: { url: string }) => void;
  const { handler, checkBot, notion, slack, mail } = await setup({ notion: () => new Promise((resolve) => { finish = resolve; }) });
  let settled = false;
  const pending = handler(request()).finally(() => { settled = true; });
  await vi.waitFor(() => expect(notion).toHaveBeenCalledTimes(1));
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(settled, "登録の完了前に応答しない").toBe(false);
  // 呼び出しの開始順だけでなく、登録の完了を待ってから後続を実行することを確かめる。
  expect(slack, "登録の完了前に Slack 通知を呼ばない").toHaveBeenCalledTimes(0);
  expect(mail, "登録の完了前に自動返信を呼ばない").toHaveBeenCalledTimes(0);
  finish({ url: "https://www.notion.so/dummy-row-50" });
  expect((await pending).status).toBe(200);
  expect(slack).toHaveBeenCalledTimes(1);
  expect(mail).toHaveBeenCalledTimes(1);
  // 登録するのは利用者の入力で、BotID の検証を先に通す。
  const registered = JSON.stringify(notion.mock.calls[0]);
  expect(registered).toContain(markers.email);
  expect(registered).toContain(markers.message);
  expect(checkBot.mock.invocationCallOrder[0]).toBeLessThan(notion.mock.invocationCallOrder[0]);
});

test("Slack 通知と自動返信は、Notion への登録の後に1回ずつ実行する", async () => {
  const { handler, notion, slack, mail } = await setup();
  expect((await handler(request())).status).toBe(200);
  expect(notion).toHaveBeenCalledTimes(1);
  expect(slack).toHaveBeenCalledTimes(1);
  expect(mail).toHaveBeenCalledTimes(1);
  expect(notion.mock.invocationCallOrder[0]).toBeLessThan(slack.mock.invocationCallOrder[0]);
  expect(notion.mock.invocationCallOrder[0]).toBeLessThan(mail.mock.invocationCallOrder[0]);
});

test("Notion への登録に失敗したら 503 で、登録を送り直さない", async () => {
  const { handler, notion } = await setup({ notion: async () => { throw upstreamError(); } });
  expect((await handler(request())).status).toBe(503);
  expect(notion).toHaveBeenCalledTimes(1);
});

// 後続の失敗が「結果の分類」としてログに出ることを、全成功時のログとの違いで確かめる。
// 分類の名前は固定しない。入力値・秘密値・外部エラーの原文は含めない。
// request ID・時刻・所要時間は毎回変わるので、それだけを伏せてから比べる
// （伏せないと、分類が無くても毎回ログが違って合格してしまう）。
// 数字を一律には消さない。`slack:200` と `slack:503` のような数字の分類を区別できなくなるため。
// 伏せる書き方（PR の「入口の契約」に記載）:
//   ID = UUID、または数字を4個以上含む20字以上の英数字列／時刻 = ISO 8601、または10桁以上の数字
//   所要時間 = 「<数値>ms」、またはキー名が ms・duration・elapsed・latency・took・time で始まる値
function normalize(text: string) {
  return text
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<id>")
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})?/g, "<time>")
    .replace(/\b[0-9a-z_-]{20,}\b/gi, (word) => ((word.match(/\d/g)?.length ?? 0) >= 4 ? "<id>" : word))
    .replace(/\b\d{10,}\b/g, "<time>")
    .replace(/\b\d+(\.\d+)?\s*ms\b/gi, "<n>ms")
    .replace(/(["']?\b(?:ms|duration|elapsed|latency|took|time)\w*["']?\s*[:=]\s*)\d+(\.\d+)?/gi, "$1<n>");
}

async function successLogs() {
  const { handler, logs } = await setup();
  expect((await handler(request())).status).toBe(200);
  const text = normalize(logs());
  vi.restoreAllMocks();
  return text;
}

test.each([
  ["Slack 通知", "slack"],
  ["自動返信", "mail"],
] as const)("%sに失敗しても 200 のままで、送り直さず、結果の分類をログに残す", async (_name, failing) => {
  const baseline = await successLogs();
  const context = await setup({ [failing]: async () => { throw upstreamError(); } });
  expect((await context.handler(request())).status).toBe(200);
  expect(context.notion).toHaveBeenCalledTimes(1);
  expect(context.slack).toHaveBeenCalledTimes(1);
  expect(context.mail).toHaveBeenCalledTimes(1);
  const text = context.logs();
  expect(normalize(text), "失敗の分類が全成功時と区別できる").not.toBe(baseline);
  for (const marker of leakMarkers) expect(text.includes(marker), "ログに入力値・秘密値・外部エラーの原文がない").toBe(false);
});
