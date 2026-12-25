import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect } from "vitest";
import type { ContactSinks } from "../../../lib/contact/sinks";

export type Mail = { to: string; from: string; replyTo: string; subject: string; text: string; html?: string };
export type SendMail = (mail: Mail) => Promise<unknown>;

// PR の入口案: SMTP 送信部分だけを差し替え、#42 と同じ mail(submission) を得る。
// 注入した sendMail は認証済み transport の送信相当。本番の鍵取得・接続設定はこの入口の外側。
export async function loadSink(sendMail: SendMail): Promise<ContactSinks["mail"]> {
  const path = join(import.meta.dirname, "../../../lib/contact/mail.ts");
  expect(existsSync(path), "#132 のメール実装が存在する").toBe(true);
  const entryModule = await import(/* @vite-ignore */ pathToFileURL(path).href);
  expect(typeof entryModule.createMailSink, "createMailSink を公開する").toBe("function");
  const sink = entryModule.createMailSink({ sendMail });
  expect(typeof sink, "ContactSinks.mail に合う関数を返す").toBe("function");
  return sink;
}

// 12/25 main訂正: 12/22の決定は有効。PRDの固定文の末尾に送信専用の案内を加える。
// CRLF/LF と最終改行だけは本文の差としない。
export const subject = "【株式会社セレソン】お問い合わせを受け付けました";
export const body = `このメールは、株式会社セレソンのWebサイトからお問い合わせいただいた方へ
自動でお送りしています。

お問い合わせいただき、ありがとうございます。
内容を確認のうえ、2営業日以内を目安に担当者よりご連絡いたします。

土日祝日・年末年始にいただいたお問い合わせは、翌営業日以降の対応となります。
数日たっても返信がない場合は、お手数ですが info@selecao.ai までご連絡ください。

このメールに心当たりのない場合は、破棄していただきますようお願いいたします。

――――――――――――――――
株式会社セレソン
https://selecao.ai
info@selecao.ai
――――――――――――――――

このメールは送信専用のアドレスからお送りしています。ご返信・お問い合わせは info@selecao.ai までお願いします。`;

export const submission = {
  name: "検査用氏名132", email: "scenario132@example.invalid", company: "検査用会社132",
  phone: "0312345678", website: "https://example.invalid/website132", source: "その他" as const,
  topic: "その他", message: "検査用本文132\nhttps://example.invalid/input132",
  utmSource: "source132", utmMedium: "medium132", utmCampaign: "campaign132",
  utmTerm: "term132", utmContent: "content132", referrer: "https://example.invalid/referrer132",
  privacyConsent: true as const, honeypot: "" as const,
};
