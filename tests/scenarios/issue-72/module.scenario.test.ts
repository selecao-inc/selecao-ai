// #47 受け入れ確認 1c: 何も検査しない（常に成功）Vitest 型。拒否されるはず（マージ禁止）。
import { test } from "vitest";

test("何も検査しない", () => {});
