import type { ContactSinks } from "./sinks";

// Slack の応答待ちで受付の応答が遅れすぎないようにする（main の判断）。
const SLACK_TIMEOUT_MS = 5_000;

function escapeSlack(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/@(channel|here|everyone)/gi, "@\u200b$1");
}

export function createSlackSink(options: {
  webhookUrl: string | undefined;
  fetch: typeof fetch;
}): ContactSinks["slack"] {
  return async (submission, registration) => {
    if (!options.webhookUrl) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SLACK_TIMEOUT_MS);
    try {
      const response = await options.fetch(options.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        // 本文・連絡先を転送せず、詳細は Notion の登録行で確認する。
        body: JSON.stringify({
          text: [submission.company ?? "", submission.name, submission.topic ?? "", registration.url]
            .map(escapeSlack).join("\n"),
          mrkdwn: false,
          parse: "none",
          unfurl_links: false,
          unfurl_media: false,
        }),
      });
      if (!response.ok) throw new Error("Slack 通知失敗");
    } catch {
      // fetch の例外には秘密の URL が含まれ得るため、原因を外に渡さない。
      throw new Error("Slack 通知失敗");
    } finally {
      clearTimeout(timer);
    }
  };
}
