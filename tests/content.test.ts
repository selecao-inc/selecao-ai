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

test("スマホ先頭5件が大野決定と一致する", () => {
  expect(getContent().consults.filter(c => c.isPick).map(c => c.id)).toEqual(["c01", "c03", "c06", "c07", "c12"]);
});

test.each([undefined, "true", 1])("isPick の欠落・型不正を拒否する: %s", isPick => {
  const data = getContent();
  expect(() => parseContent({ ...data, consults: [{ ...data.consults[0], isPick }, ...data.consults.slice(1)] })).toThrow();
});

test.each([4, 6])("スマホ先頭が5件でない場合を拒否する: %s件", count => {
  const data = getContent();
  expect(() => parseContent({ ...data, consults: data.consults.map((c, i) => ({ ...c, isPick: i < count })) })).toThrow();
});
