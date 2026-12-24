import { expect, test } from "vitest";
import { getServices } from "./entry";

// 並び順と ID は #120 本文、名前は確定デザイン docs/design/canvas/Services.dc.html の「サービス一覧」。
test("サービス6件が決まった順で取得できる", async () => {
  const services = await getServices();
  expect(services.map(({ id, name }) => ({ id, name }))).toEqual([
    { id: "ai", name: "AI導入・業務自動化・効率化" },
    { id: "it", name: "社内システム対応" },
    { id: "web", name: "システム・Web開発" },
    { id: "security", name: "セキュリティ顧問・相談" },
    { id: "advisor", name: "IT顧問・相談" },
    { id: "team", name: "開発チームへの参画" },
  ]);
});
