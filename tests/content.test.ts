import { expect, test } from "vitest";
import { getContent, getCompany, getFaq, parseContent } from "../lib/content/index";

test("取得結果の変更は次回へ漏れず、FAQ と会社概要も検証される", () => {
  const data = getContent();
  data.services.reverse();
  expect(getContent().services[0].id).toBe("ai");
  expect(getFaq()).toHaveLength(7);
  expect(getCompany().invoiceNumber).toBe("T1011701024203");
});

test.each(["offerings", "steps", "prices", "beforeAfter"] as const)("サービスの %s の欠落を拒否する", key => {
  const data = getContent();
  const broken: Record<string, unknown> = { ...data.services[0] };
  delete broken[key];
  expect(() => parseContent({ ...data, services: [broken, ...data.services.slice(1)] })).toThrow();
});

test("タグの未知のサービス参照を拒否する", () => {
  const data = getContent();
  expect(() => parseContent({ ...data, tags: [{ ...data.tags[0], service: "unknown" }, ...data.tags.slice(1)] })).toThrow();
});
