import { checkBotId } from "botid/server";
import { createContactHandler } from "@/lib/contact/handler";
import { unavailableSinks } from "@/lib/contact/sinks";

// cacheComponents 使用時は runtime 指定を置かず、既定の Node 環境で実行する。
export const POST = createContactHandler({
  allowedOrigins: ["https://selecao.ai"],
  checkBot: () => checkBotId({ advancedOptions: { checkLevel: "basic" } }),
  sinks: unavailableSinks,
});
