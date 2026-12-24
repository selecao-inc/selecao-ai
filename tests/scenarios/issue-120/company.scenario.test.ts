import { expect, test } from "vitest";
import { loadFunction } from "./entry";

// #120 本文「資本金・所在地・電話番号・従業員数は載せない」。会社概要のデータの形は固定せず、
// 戻り値全体のキーと文字列を調べる。中身が空の実装を合格にしないよう、確定デザインの会社名があることも確かめる。
const forbiddenText = /資本金|所在地|住所|電話|従業員/;
const forbiddenKey = /capital|address|location|phone|tel|employee|staff|headcount/i;

function collect(value: unknown, keys: string[], texts: string[]) {
  if (typeof value === "string") texts.push(value);
  else if (Array.isArray(value)) for (const item of value) collect(item, keys, texts);
  else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      keys.push(key);
      collect(item, keys, texts);
    }
  }
}

test("会社概要に資本金・所在地・電話番号・従業員数が無い", async () => {
  const company = await (await loadFunction("lib/content/company.ts", "getCompany"))();
  const keys: string[] = [];
  const texts: string[] = [];
  collect(company, keys, texts);
  expect(texts.some((text) => text.includes("株式会社セレソン")), "会社概要に会社名がある").toBe(true);
  // キーには英語名と日本語名（例 { 所在地: "…" }）の両方があり得るので、両方の禁止語を当てる。
  expect(keys.filter((key) => forbiddenKey.test(key) || forbiddenText.test(key))).toEqual([]);
  expect(texts.filter((text) => forbiddenText.test(text))).toEqual([]);
});
