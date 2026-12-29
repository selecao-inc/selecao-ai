import nodemailer from "nodemailer";
import type { ContactSinks } from "./sinks";

export type Mail = { to: string; from: string; replyTo: string; subject: string; text: string };
export type SendMail = (mail: Mail) => Promise<unknown>;

// 接続・挨拶・無通信・DNS の待ちをそれぞれ打ち切り、受付の応答が SMTP 待ちで止まらないようにする。
const SMTP_TIMEOUT_MS = 10_000;

// 2026-12-22 大野決定（Issue #132）: 表示名は会社名、返信は info@ で受ける。
const FROM = "株式会社セレソン <no-reply@selecao.ai>";
const REPLY_TO = "info@selecao.ai";

// PRD「自動返信メール」の固定文と、2026-12-22 決定の送信専用の案内（2026-12-25 訂正）。
// 送信者が書いた内容（お名前を含む）は載せない。
const SUBJECT = "【株式会社セレソン】お問い合わせを受け付けました";
const BODY = `このメールは、株式会社セレソンのWebサイトからお問い合わせいただいた方へ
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

このメールは送信専用のアドレスからお送りしています。ご返信・お問い合わせは info@selecao.ai までお願いします。
`;

// Gmail SMTP（465・接続時から TLS・証明書検証あり）。鍵が片方でも未設定なら送信手段を作らない。
// 環境変数の名前と実ルートへの結線は #133 の範囲。
export function createGmailSendMail(auth: { user: string | undefined; pass: string | undefined }): SendMail | undefined {
  if (!auth.user || !auth.pass) return undefined;
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: auth.user, pass: auth.pass },
    tls: { rejectUnauthorized: true, servername: "smtp.gmail.com", minVersion: "TLSv1.2" },
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS,
    dnsTimeout: SMTP_TIMEOUT_MS,
    // SMTP の通信内容（宛先・認証）をログに出さない。
    logger: false,
    debug: false,
    transactionLog: false,
  });
  // 宛先を住所オブジェクトで渡し、文字列の解釈で宛先が増えないようにする。
  return mail => transport.sendMail({ ...mail, to: { name: "", address: mail.to } });
}

export function createMailSink(options: { sendMail: SendMail | undefined }): ContactSinks["mail"] {
  return async submission => {
    if (!options.sendMail) return;
    try {
      await options.sendMail({ to: submission.email, from: FROM, replyTo: REPLY_TO, subject: SUBJECT, text: BODY });
    } catch {
      // SMTP の例外には宛先や認証の応答が含まれ得るため、原因を外に渡さない。再送もしない。
      throw new Error("自動返信メール送信失敗");
    }
  };
}
