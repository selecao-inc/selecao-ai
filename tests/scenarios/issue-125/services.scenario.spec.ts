import type { Page } from "@playwright/test";
import { test, expect } from "../preview.mts";

// サービス詳細の URL は /services/<ID>（#119 の引き継ぎ、2026-12-24 大野さん決定。#125 のコメントに記録）。
// 名前と並び順は確定デザイン docs/design/canvas/Services.dc.html と #120 の services シナリオ。
const services: [name: string, id: string][] = [
  ["AI導入・業務自動化・効率化", "ai"],
  ["社内システム対応", "it"],
  ["システム・Web開発", "web"],
  ["セキュリティ顧問・相談", "security"],
  ["IT顧問・相談", "advisor"],
  ["開発チームへの参画", "team"],
];

// 確定デザインの「よくあるご相談」18件と、カードのリンク先サービス（issue-120 の consults シナリオと同じ表）。
const consults: [title: string, tag: string, service: string][] = [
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

// ご相談カードはリンク自体に追跡用の data 属性を持つ（#125 本文の data-track="consult_click"）。
// ヘッダー・フッターのリンクと混ざらないよう、ページ本文（main）の中だけを数える。
const consultCards = (page: Page) => page.getByRole("main").locator('a[data-track="consult_click"]');
const moreButton = (page: Page) => page.getByRole("main").getByRole("button", { name: /すべてのご相談を見る|閉じる/ });

test("サービス一覧に6件が順に並び、各サービスの詳細ページへリンクする", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/services");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "サービス一覧", exact: true })).toBeVisible();
  const cards = services.map(([name]) => main.getByRole("link").filter({ has: page.getByRole("heading", { name, exact: true }) }));
  for (const [index, [name, id]] of services.entries()) {
    await expect(cards[index], `${name} のカードが1件ある`).toHaveCount(1);
    await expect(cards[index]).toBeVisible();
    await expect(cards[index]).toHaveAttribute("href", `/services/${id}`);
  }
  // 並び順は文書内の順序で確かめる（グリッドの折り返しに左右されない）。
  const positions = await Promise.all(cards.map((card) => card.evaluate((node) => [...document.querySelectorAll("a")].indexOf(node as HTMLAnchorElement))));
  expect(positions).toEqual([...positions].sort((a, b) => a - b));
});

test("PCではご相談18件がすべて表示され、各カードがタグに対応するサービスへリンクする", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/services");
  await expect(page.getByRole("main").getByRole("heading", { name: "よくあるご相談", exact: true })).toBeVisible();
  const cards = consultCards(page);
  await expect(cards).toHaveCount(18);
  await expect(cards.filter({ visible: true })).toHaveCount(18);
  for (const [title, tag, service] of consults) {
    const card = cards.filter({ hasText: title });
    await expect(card, `「${title}」のカードが1件ある`).toHaveCount(1);
    await expect(card).toContainText(tag);
    await expect(card).toHaveAttribute("href", `/services/${service}`);
  }
  // 開閉ボタンはスマホだけ（デザインの .ds-consult-more は PC で非表示）。
  await expect(moreButton(page)).toBeHidden();
});

test("ご相談カードに追跡用の data 属性（data-track と一意の data-consult）が付く", async ({ page }) => {
  await page.goto("/services");
  const cards = consultCards(page);
  await expect(cards).toHaveCount(18);
  // data-consult の値の形（例 c07）は #125 本文で例示のみなので固定せず、空でなく一意であることを確かめる。
  const ids = await cards.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-consult")));
  for (const id of ids) expect(id?.trim(), "data-consult が空でない").toBeTruthy();
  expect(new Set(ids).size).toBe(18);
});

test("390pxでは最初に5件だけ先頭に出し、ボタンで18件に開閉でき aria-expanded が切り替わる", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/services");
  // 閉じた13件を DOM に置くか（CSS で隠すか、開いたときに描画するか）は決まっていないので、表示件数だけを見る。
  const cards = consultCards(page);
  const visible = cards.filter({ visible: true });
  await expect(visible).toHaveCount(5);
  const picks = await visible.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-consult")));

  const button = moreButton(page);
  await expect(button).toHaveText("すべてのご相談を見る（18件）");
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await expect(button).toHaveText("閉じる");
  await expect(cards).toHaveCount(18);
  await expect(visible).toHaveCount(18);

  // 開いた後も、最初の5件が残り13件より上（先頭）に並ぶ。
  const tops = await cards.evaluateAll((nodes) => nodes.map((node) => ({ id: node.getAttribute("data-consult"), top: node.getBoundingClientRect().top })));
  const pickTops = tops.filter(({ id }) => picks.includes(id)).map(({ top }) => top);
  const restTops = tops.filter(({ id }) => !picks.includes(id)).map(({ top }) => top);
  expect(pickTops).toHaveLength(5);
  expect(Math.max(...pickTops)).toBeLessThan(Math.min(...restTops));

  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(button).toHaveText("すべてのご相談を見る（18件）");
  await expect(visible).toHaveCount(5);
  expect(await visible.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-consult")))).toEqual(picks);
});

test("390pxでサービス一覧のページが横にはみ出さない（ご相談の開閉両方）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/services");
  // 未作成ページ（404）の幅だけを測って先行合格にしないよう、検査対象の中身が載っていることを先に確かめる。
  await expect(consultCards(page).filter({ visible: true })).toHaveCount(5);
  for (const [name] of services) {
    await expect(page.getByRole("main").getByRole("heading", { name, exact: true })).toBeVisible();
  }
  for (const open of [false, true]) {
    if (open) await moreButton(page).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    const main = await page.getByRole("main").boundingBox();
    expect(main).not.toBeNull();
    expect(main!.x).toBeGreaterThanOrEqual(0);
    expect(main!.x + main!.width).toBeLessThanOrEqual(390);
  }
});
