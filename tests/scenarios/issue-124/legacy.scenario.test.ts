import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { test, expect } from "vitest";

test("旧トップのConversationDemoと専用テスト・homeデータが残っていない", () => {
  // Preview では未使用ファイルの残存を観測できないためファイルシステムで検査する。
  const legacy = ["components/ConversationDemo.tsx", "tests/conversation-demo.test.tsx", "content/home.ts"];
  expect(legacy.filter((path) => existsSync(resolve(process.cwd(), path)))).toEqual([]);
});
