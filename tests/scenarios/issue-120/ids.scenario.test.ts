import { expect, test } from "vitest";
import { getConsults, getServices, getTags } from "./entry";

// 追跡用 ID はサービス・ご相談・タグの3種に振る（#120 本文）。種類ごとに、空でない文字列で重複が無いこと。
test("追跡用 ID が種類ごとに一意", async () => {
  const collections = { services: await getServices(), consults: await getConsults(), tags: await getTags() };
  for (const [kind, items] of Object.entries(collections)) {
    expect(items.length, `${kind} が1件以上ある`).toBeGreaterThan(0);
    const ids = items.map((item) => item.id);
    for (const id of ids) expect(typeof id === "string" && id.length > 0, `${kind} の ID ${String(id)} が空でない文字列`).toBe(true);
    expect(new Set(ids).size, `${kind} の ID に重複が無い`).toBe(ids.length);
  }
});
