import { expect, test } from "vitest";
import { getConsults, getServices, getTags } from "./entry";

// 確定デザイン docs/design/canvas/Services.dc.html の「よくあるご相談」18件。
// タグの表示名と、カードのリンク先（ServiceAi.dc.html → ai など）を案内先サービスの ID に置き換えたもの。
// 並び順は #120・#135 の合格条件に無いので検査しない。タグ・ご相談の ID の値も例示のみなので固定しない。
const expected: [title: string, tag: string, service: string][] = [
  ["Excelの転記や集計に毎月時間がかかる", "業務改善", "ai"],
  ["紙やメールでの申請・承認を楽にしたい", "業務改善", "ai"],
  ["AIを業務に使いたいが、何から始めればいいか分からない", "AI活用", "ai"],
  ["社員のアカウントやパスワードの管理がバラバラ", "社内IT", "it"],
  ["入社・退社のたびのアカウント発行や削除が大変", "社内IT", "it"],
  ["社内にITが分かる人がいない", "社内IT", "it"],
  ["スマホで見づらいホームページを直したい", "Web", "web"],
  ["ホームページを自分たちで更新できるようにしたい", "Web", "web"],
  ["前の制作会社と連絡が取れず、サイトを触れない", "Web", "web"],
  ["予約や顧客の管理を一つにまとめたい", "システム", "web"],
  ["古いシステムを使い続けていて不安", "システム", "web"],
  ["社員が生成AIに社内の情報を入力していないか心配", "セキュリティ", "security"],
  ["AIを使うときの社内ルールを作りたい", "セキュリティ", "security"],
  ["取引先からセキュリティのチェックシートを求められた", "セキュリティ", "security"],
  ["パスワードの使い回しや、退職者のアカウントが残っていないか不安", "セキュリティ", "security"],
  ["どのツールを入れればいいか分からない", "IT相談", "advisor"],
  ["業者の見積もりや提案が妥当か判断できない", "IT相談", "advisor"],
  ["開発の人手や、まとめ役が足りない", "開発チーム", "team"],
];

const byTitle = (a: [string, string, string], b: [string, string, string]) => a[0].localeCompare(b[0]);

test("ご相談18件がタグと案内先サービスを持つ", async () => {
  const [consults, tags, services] = await Promise.all([getConsults(), getTags(), getServices()]);
  // 相談タグ8種と、それぞれの案内先サービス（#120 本文・確定デザイン）。
  expect(Object.fromEntries(tags.map((tag) => [tag.label, tag.service]))).toEqual({
    業務改善: "ai", AI活用: "ai", 社内IT: "it", Web: "web", システム: "web", セキュリティ: "security", IT相談: "advisor", 開発チーム: "team",
  });
  expect(tags).toHaveLength(8);
  const serviceIds = new Set(services.map((service) => service.id));
  for (const tag of tags) expect(serviceIds.has(tag.service), `タグ ${tag.id} の案内先がサービスにある`).toBe(true);

  expect(consults).toHaveLength(18);
  const tagById = new Map(tags.map((tag) => [tag.id, tag]));
  const actual = consults.map((consult): [string, string, string] => {
    const tag = tagById.get(consult.tag);
    expect(tag, `ご相談 ${consult.id} のタグ ${consult.tag} がタグにある`).toBeDefined();
    return [consult.title, tag!.label, tag!.service];
  });
  expect(actual.sort(byTitle)).toEqual([...expected].sort(byTitle));
});
