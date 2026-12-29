import { contactSources, contactTopics, type ContactSubmission } from "./schema";
import type { ContactSinks } from "./sinks";

type Options = {
  token: string | undefined;
  dataSourceId: string | undefined;
  fetch?: typeof fetch;
  now?: () => Date;
};

// data_source_id を親に指定できるのは 2025-09-03 以降の API 版。
const NOTION_VERSION = "2025-09-03";
const TIMEOUT_MS = 10_000;
// Notion の rich_text は1要素あたり2000文字まで。
const TEXT_LIMIT = 2000;
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
// Notion の email・url 項目の上限。受付（254・2048文字）より短いので、超えた値は備考に残す（Issue #42 の大野決定・4回目）。
const EMAIL_LIMIT = 200;
const URL_LIMIT = 2000;

// 入力は text.content にだけ入れ、Markdown・メンション等として解釈させない。
// サロゲートペア（絵文字など）の途中では切らない。
const text = (value: string) => {
  const parts = [];
  for (let i = 0; i < value.length;) {
    let end = Math.min(i + TEXT_LIMIT, value.length);
    const last = value.charCodeAt(end - 1);
    if (end < value.length && last >= 0xd800 && last <= 0xdbff) end -= 1;
    parts.push({ type: "text", text: { content: value.slice(i, end) } });
    i = end;
  }
  return parts;
};

// 同じ時刻を +09:00 で表す（ミリ秒は落とす）。
const jst = (date: Date) => `${new Date(date.getTime() + JST_OFFSET_MS).toISOString().slice(0, 19)}+09:00`;

// フォームにない名前を送ると Notion に新しい選択肢ができるため、送る前に照合する。
function select(value: string | undefined, allowed: readonly string[]) {
  if (!value) return undefined;
  if (!allowed.includes(value)) throw new Error("選択肢が一致しません");
  return { select: { name: value } };
}

function properties(submission: ContactSubmission, now: Date) {
  const company = submission.company ?? "";
  const origin = [
    ["utm_source", submission.utmSource],
    ["utm_medium", submission.utmMedium],
    ["utm_campaign", submission.utmCampaign],
    ["utm_term", submission.utmTerm],
    ["utm_content", submission.utmContent],
    ["referrer", submission.referrer],
  ].filter(([, value]) => value).map(([key, value]) => `${key}: ${value}`).join("\n");
  const emailFits = submission.email.length <= EMAIL_LIMIT;
  const website = submission.website ?? "";
  const websiteFits = website.length <= URL_LIMIT;
  // 項目に入らない値は、流入元と同じ「項目名: 値」の行で備考の末尾に残す。
  const overflow = [
    emailFits ? "" : `メール: ${submission.email}`,
    websiteFits ? "" : `Webサイト: ${website}`,
  ].filter(Boolean).join("\n");
  const note = overflow ? `${submission.message}\n\n${overflow}` : submission.message;
  const entries: Record<string, unknown> = {
    "名称": { title: text(`【Web】${company || submission.name}`) },
    "プラットフォーム": { select: { name: "Webサイト" } },
    "ステータス": { select: { name: "問い合わせ" } },
    "クライアント名": company ? { rich_text: text(company) } : undefined,
    "備考": { rich_text: text(note) },
    "相談サービス": select(submission.topic, contactTopics),
    "メール": emailFits ? { email: submission.email } : undefined,
    "担当者名": { rich_text: text(submission.name) },
    "電話番号": submission.phone ? { phone_number: submission.phone } : undefined,
    "Webサイト": website && websiteFits ? { url: website } : undefined,
    "きっかけ": select(submission.source, contactSources),
    "問い合わせ日": { date: { start: jst(now) } },
    "流入元": origin ? { rich_text: text(origin) } : undefined,
  };
  // 空の任意項目は送らない（空の email・url は Notion が拒否するため）。
  return Object.fromEntries(Object.entries(entries).filter(([, value]) => value !== undefined));
}

// 失敗時は外部エラーの原文や入力を含めない固定の Error だけを投げる。ログは出さない。再送もしない。
export function createNotionSink(options: Options): ContactSinks["notion"] {
  const transport = options.fetch ?? fetch;
  const now = options.now ?? (() => new Date());
  return async (submission) => {
    if (!options.token || !options.dataSourceId) throw new Error("Notion の設定がありません");
    const body = JSON.stringify({ parent: { data_source_id: options.dataSourceId }, properties: properties(submission, now()) });
    let response: Response;
    try {
      response = await transport("https://api.notion.com/v1/pages", {
        method: "POST",
        headers: {
          authorization: `Bearer ${options.token}`,
          "content-type": "application/json",
          "notion-version": NOTION_VERSION,
        },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new Error("Notion に接続できません");
    }
    if (!response.ok) throw new Error("Notion の登録に失敗しました");
    let page: unknown;
    try { page = await response.json(); } catch { throw new Error("Notion の応答が不正です"); }
    const url = (page as { url?: unknown } | null)?.url;
    if (typeof url !== "string" || !url.startsWith("https://")) throw new Error("Notion の応答が不正です");
    return { url };
  };
}
