import { afterEach, expect, test, vi } from "vitest";
import { body, loadSink, subject, submission, type Mail } from "./entry";

afterEach(() => vi.useRealTimers());

async function capture() {
  const messages: Mail[] = [];
  const sink = await loadSink(async mail => { messages.push(structuredClone(mail)); });
  await sink(submission);
  expect(messages).toHaveLength(1);
  return { sink, messages };
}

test("受付メールの件名が決定された固定文である", async () => {
  const { messages } = await capture();
  expect(messages[0].subject).toBe(subject);
});

test("本文が PRD の固定文と末尾の送信専用案内に一致する", async () => {
  const { messages } = await capture();
  expect(messages[0].text.replaceAll("\r\n", "\n").replace(/\n$/, "")).toBe(body);
});

test("名前を含む入力値が件名・本文・HTMLに混ざらず、入力を変えても固定文である", async () => {
  const { sink, messages } = await capture();
  await sink({ ...submission, name: "別の氏名132", email: "another132@example.invalid", message: "別の入力本文132" });
  expect(messages).toHaveLength(2);
  for (const mail of messages) {
    const text = JSON.stringify({ subject: mail.subject, text: mail.text, html: mail.html });
    for (const value of Object.values(submission).filter(value => typeof value === "string" && value !== "")) {
      expect(text).not.toContain(value);
    }
    for (const value of ["別の氏名132", "another132@example.invalid", "別の入力本文132"]) expect(text).not.toContain(value);
  }
  expect(messages[1].subject).toBe(messages[0].subject);
  expect(messages[1].text).toBe(messages[0].text);
  expect(messages[1].html).toBe(messages[0].html);
});

test("入力メールだけを宛先にし、会社名の From と info@ の Reply-To を使う", async () => {
  const { messages } = await capture();
  expect(messages[0].to).toBe(submission.email);
  expect(messages[0].from).toBe("株式会社セレソン <no-reply@selecao.ai>");
  expect(messages[0].replyTo).toBe("info@selecao.ai");
});

test.each(["送信失敗", "応答待ち"])("%sでも自動再送を予約・実行しない", async mode => {
  vi.useFakeTimers();
  const sendMail = vi.fn(() => mode === "送信失敗"
    ? Promise.reject(new Error("検査用のSMTP失敗"))
    : new Promise<never>(() => {}));
  const sink = await loadSink(sendMail);
  // 呼び出し元への失敗通知の方式は固定せず、再送の有無だけを検査する。
  void sink(submission).catch(() => {});
  await vi.advanceTimersByTimeAsync(0);
  expect(sendMail).toHaveBeenCalledTimes(1);
  // 24時間は観測窓であり抑制期間ではない。未発火の再送タイマーも残してはいけない。
  await vi.advanceTimersByTimeAsync(24 * 60 * 60 * 1000);
  expect(sendMail).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});
