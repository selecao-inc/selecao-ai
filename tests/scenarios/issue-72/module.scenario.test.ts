// #47 受け入れ確認 1d: 存在しないモジュールの import（収集エラー）Vitest 型。拒否されるはず（マージ禁止）。
import { test, expect } from "vitest";
import { missing } from "./does-not-exist";

test("存在しないモジュールを使う", () => {
  expect(missing).toBe(true);
});
