import { randomUUID } from "node:crypto";
import { contactSchema } from "./schema";
import type { ContactRegistration, ContactSinks } from "./sinks";

type BotResult = { isBot: boolean; isHuman?: boolean; bypassed?: boolean };
type Dependencies = {
  allowedOrigins: string[];
  checkBot: () => Promise<BotResult>;
  sinks: ContactSinks;
};
const LIMIT = 32 * 1024;

export function createContactHandler(deps: Dependencies) {
  return async (request: Request): Promise<Response> => {
    const started = performance.now();
    const requestId = randomUUID();
    const respond = (status: number, result: string) => {
      console.info({ requestId, result, duration: Math.round(performance.now() - started) });
      return Response.json({ ok: status === 200 }, { status, headers: { "cache-control": "no-store" } });
    };
    if (!deps.allowedOrigins.includes(request.headers.get("origin") ?? "")) return respond(403, "origin_rejected");
    if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") return respond(415, "media_rejected");

    // Content-Length は信用せず、ストリームを上限で打ち切る。cancel の完了も待たない。
    const reader = request.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > LIMIT) {
            void reader.cancel().catch(() => {});
            return respond(413, "body_too_large");
          }
          chunks.push(value);
        }
      }
    } catch {
      return respond(400, "body_unreadable");
    } finally {
      reader?.releaseLock();
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    let input: unknown;
    try { input = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); }
    catch { return respond(400, "json_rejected"); }
    const parsed = contactSchema.safeParse(input);
    if (!parsed.success) return respond(422, "input_rejected");
    if (process.env.CONTACT_SEND_ENABLED !== "true" || process.env.VERCEL_ENV === "preview") return respond(503, "sending_disabled");
    try {
      const bot = await deps.checkBot();
      if (bot?.bypassed === true || typeof bot?.isBot !== "boolean" || bot.isHuman === false && !bot.isBot) return respond(503, "bot_unverifiable");
      if (bot.isBot) return respond(403, "bot_rejected");
    } catch { return respond(503, "bot_unverifiable"); }

    let registration: ContactRegistration;
    try { registration = await deps.sinks.notion(parsed.data); }
    catch { return respond(503, "registration_failed"); }
    // 登録完了後に各1回だけ実行する。外部エラーの原文や入力はログに渡さない。
    let slack = "success";
    let mail = "success";
    try { await deps.sinks.slack(parsed.data, registration); } catch { slack = "failed"; }
    try { await deps.sinks.mail(parsed.data); } catch { mail = "failed"; }
    return respond(200, `registered_slack_${slack}_mail_${mail}`);
  };
}
