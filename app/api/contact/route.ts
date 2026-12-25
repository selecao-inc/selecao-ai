import { checkBotId } from "botid/server";
import { createContactHandler } from "@/lib/contact/handler";
import { unavailableSinks } from "@/lib/contact/sinks";
import { createNotionSink } from "@/lib/contact/notion";
import { createSlackSink } from "@/lib/contact/slack";
import { createGmailSendMail, createMailSink } from "@/lib/contact/mail";

// cacheComponents 使用時は runtime 指定を置かず、既定の Node 環境で実行する。
export async function POST(request: Request): Promise<Response> {
  // Preview・送信無効時は SMTP transport も作らない。handler 側の503判定も維持する。
  const enabled = process.env.CONTACT_SEND_ENABLED === "true" && process.env.VERCEL_ENV !== "preview";
  const sinks = enabled ? {
    notion: createNotionSink({ token: process.env.NOTION_TOKEN, dataSourceId: process.env.CONTACT_NOTION_DATA_SOURCE_ID }),
    slack: createSlackSink({ webhookUrl: process.env.SLACK_WEBHOOK_URL, fetch }),
    mail: createMailSink({ sendMail: createGmailSendMail({ user: process.env.SMTP_USER, pass: process.env.SMTP_APP_PASSWORD }) }),
  } : unavailableSinks;
  return createContactHandler({
    allowedOrigins: ["https://selecao.ai"],
    checkBot: () => checkBotId({ advancedOptions: { checkLevel: "basic" } }),
    sinks,
  })(request);
}
