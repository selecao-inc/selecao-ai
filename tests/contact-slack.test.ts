import { afterEach, expect, test, vi } from "vitest";
import { createSlackSink } from "../lib/contact/slack";
import type { ContactSubmission } from "../lib/contact/schema";

const submission: ContactSubmission = { name: "テスト", email: "test@example.invalid", message: "本文", privacyConsent: true };
afterEach(() => vi.useRealTimers());

test("5秒で abort して reject し、再送せずタイマーを片付ける", async () => {
  vi.useFakeTimers();
  let signal: AbortSignal | undefined;
  const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
    signal = init?.signal as AbortSignal;
    return new Promise<Response>((_resolve, reject) => {
      signal!.addEventListener("abort", () => reject(new Error("秘密の外部エラー")));
    });
  });
  const sink = createSlackSink({ webhookUrl: "https://slack.invalid/secret", fetch: fetchMock });
  const result = expect(sink(submission, { url: "https://www.notion.so/test" })).rejects.toThrow("Slack 通知失敗");
  await vi.advanceTimersByTimeAsync(4_999);
  expect(signal?.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  await result;
  expect(signal?.aborted).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

test("成功後はタイマーを残さず、本文と連絡先を送らない", async () => {
  vi.useFakeTimers();
  const fetchMock = vi.fn(async () => new Response("ok"));
  const sink = createSlackSink({ webhookUrl: "https://slack.invalid/secret", fetch: fetchMock });
  await sink(submission, { url: "https://www.notion.so/test" });
  expect(vi.getTimerCount()).toBe(0);
});
