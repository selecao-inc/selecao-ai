import { afterEach, expect, test, vi } from "vitest";
import { markers, ROW_URL, setup, submission, UPSTREAM, WEBHOOK } from "./entry";

// #131 の完了条件: 鍵未設定で送らない／入力値・秘密値がログに出ない／モックでの正常系・異常系。
// 失敗は reject で表し、自動で送り直さない（#42 の差し替え口の契約と、2026-12-25 の大野の決定）。
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// ログに出てはいけない文字列。Webhook の URL は秘密値として扱う。
const leakMarkers = [...Object.values(markers), WEBHOOK, "dummy-webhook-131-do-not-leak", UPSTREAM];

function expectNoLeak(logged: string) {
  for (const marker of leakMarkers) expect(logged.includes(marker), "ログに入力値・秘密値・外部エラーの原文がない").toBe(false);
}

test("Slack が 200 を返したら resolve し、1回だけ送る", async () => {
  const { sink, fetchMock, logs } = await setup();
  await expect(sink(submission(), { url: ROW_URL })).resolves.toBeUndefined();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expectNoLeak(logs());
});

// resolve か reject かは固定しない（受付 API はどちらでも利用者に成功を返す）。送らないことだけを検査する。
test.each([
  ["未設定", undefined],
  ["空文字", ""],
] as const)("Webhook の URL が%sなら送らない", async (_name, webhookUrl) => {
  const { sink, fetchMock, globalFetch, logs } = await setup({ webhookUrl });
  await Promise.allSettled([sink(submission(), { url: ROW_URL })]);
  expect(fetchMock, "注入した fetch を呼ばない").toHaveBeenCalledTimes(0);
  expect(globalFetch, "グローバルの fetch も呼ばない").toHaveBeenCalledTimes(0);
  expectNoLeak(logs());
});

const failures: [string, () => Promise<Response>][] = [
  ["通信の失敗", async () => { throw new Error(`${UPSTREAM} ${WEBHOOK}`); }],
  ["HTTP 400（invalid_payload）", async () => new Response(`invalid_payload ${UPSTREAM}`, { status: 400 })],
  ["HTTP 403（invalid_token）", async () => new Response(`invalid_token ${UPSTREAM}`, { status: 403 })],
  ["HTTP 404（no_service）", async () => new Response(`no_service ${UPSTREAM}`, { status: 404 })],
  ["HTTP 500", async () => new Response(`internal ${UPSTREAM}`, { status: 500 })],
];

test.each(failures)("%s は reject し、送り直さず、ログに入力値・秘密値・外部エラーの原文を出さない", async (_name, respond) => {
  const { sink, fetchMock, logs } = await setup({ respond });
  const result = await Promise.allSettled([sink(submission(), { url: ROW_URL })]);
  expect(result[0].status, "失敗は reject で表す").toBe("rejected");
  expect(fetchMock, "自動で送り直さない").toHaveBeenCalledTimes(1);
  expectNoLeak(logs());
});
