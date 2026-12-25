import { test, expect } from "../preview.mts";

// #127 のページ（FAQ・会社概要・プライバシーポリシー・404）。見出しの文言は docs/design/canvas/*.dc.html、
// URL は #127 の変更候補（app/faq・app/company・app/privacy）と content/site.ts の既存リンクに合わせる。
// ヘッダー・フッターは #119 のシナリオで検査するので、ここでは各ページの <main>（app/layout.tsx
// 「各ページは <main> から書く」）の中だけを見る。<main> がちょうど1つあることも各テストで確かめる。
const pages = [
  { path: "/faq", heading: "よくある質問" },
  { path: "/company", heading: "会社概要" },
  { path: "/privacy", heading: "プライバシーポリシー" },
] as const;

// どのページにも無い URL。404 を出すための検査用
const missingPath = "/scenario-127-page-that-does-not-exist";
const missingHeading = "ページが見つかりませんでした";

for (const { path, heading } of pages) {
  test(`${path} が 200 で表示され、見出し「${heading}」がある`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    const content = page.getByRole("main");
    await expect(content).toHaveCount(1);
    await expect(content.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
  });
}

test("よくある質問に、質問の見出しが1件以上ある", async ({ page }) => {
  await page.goto("/faq");
  const content = page.getByRole("main");
  await expect(content).toHaveCount(1);
  // 質問は h2（Faq.dc.html）。件数と文言は固定しない（PR に判断が要る点として記録）。
  // 相談への誘導（CtaBand）の h2 だけで通らないよう、問いの形（？）の見出しを数える。
  const questions = content.getByRole("heading", { level: 2, name: /[？?]/ });
  expect(await questions.count()).toBeGreaterThan(0);
  await expect(questions.first()).toBeVisible();
});

test("会社概要に、#120 で決めた7項目があり、資本金・所在地・電話番号・従業員数が無い", async ({ page }) => {
  await page.goto("/company");
  const content = page.getByRole("main");
  await expect(content).toHaveCount(1);
  // 中身が空の実装を合格にしないよう、載せる項目（#120 の本文・Company.dc.html）と会社名を確かめる。
  for (const label of ["会社名", "法人番号", "設立", "代表者", "事業内容", "取引金融機関", "インボイス登録番号"]) {
    await expect(content.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(content).toContainText("株式会社セレソン");
  // 載せない項目（#127「会社概要に資本金・所在地が無い」、#120「資本金・所在地・電話番号・従業員数は載せない」）。
  // 隠した要素に残すことも通さないよう、表示中の文字ではなく <main> の文字全体を調べる。
  const text = await content.evaluate((node) => node.textContent ?? "");
  expect(text).not.toMatch(/資本金|所在地|住所|電話|従業員/);
});

test("プライバシーポリシーが1〜10の10章でできている", async ({ page }) => {
  await page.goto("/privacy");
  const content = page.getByRole("main");
  await expect(content).toHaveCount(1);
  await expect(content.getByRole("heading", { level: 1, name: "プライバシーポリシー", exact: true })).toBeVisible();
  // 章は「1. 取得する情報」のように番号付きの h2（Privacy.dc.html）。題名は専門家の確認で変わり得るので固定しない。
  // 共通の相談への誘導（CtaBand.dc.html の h2）だけを章から外し、残りの h2 をすべて章として扱う。
  // 番号の無い章を捨てて数えると11章目を見逃すので、章の総数と、各章が順に 1〜10 の番号を持つことを両方確かめる。
  const ctaTitle = "ご相談はお気軽にどうぞ";
  const chapters = (await content.getByRole("heading", { level: 2 }).allInnerTexts()).filter((title) => title.trim() !== ctaTitle);
  expect(chapters).toHaveLength(10);
  const numbers = chapters.map((title) => /^\s*(\d+)\s*[.．]\s*\S/.exec(title)?.[1] ?? null);
  expect(numbers).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
});

test("存在しない URL で 404 を返し、404 ページを表示する", async ({ page }) => {
  const response = await page.goto(missingPath);
  expect(response?.status()).toBe(404);
  const content = page.getByRole("main");
  await expect(content).toHaveCount(1);
  await expect(content.getByRole("heading", { level: 1, name: missingHeading, exact: true })).toBeVisible();
});

test("404 ページからトップ・お問い合わせと主要ページへ移れる", async ({ page }) => {
  await page.goto(missingPath);
  const content = page.getByRole("main");
  await expect(content).toHaveCount(1);
  // #127「トップ・お問い合わせへの導線と主要ページへのリンク」。文言は NotFound.dc.html、行き先は content/site.ts の既存リンク。
  const links = [
    { name: "トップへ戻る", href: "/" },
    { name: "お問い合わせ", href: "/contact" },
    { name: "サービス一覧", href: "/services" },
    { name: "よくある質問", href: "/faq" },
    { name: "会社概要", href: "/company" },
    { name: "お知らせ", href: "/news" },
  ];
  for (const { name, href } of links) {
    const link = content.getByRole("link", { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", href);
  }
});

for (const { path, heading } of [...pages, { path: missingPath, heading: missingHeading }]) {
  test(`390px で ${path} が横にはみ出さない`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    // 別のページ（既定の 404 など）の幅だけを測って先行合格にしないよう、対象ページの見出しを先に確かめる。
    const content = page.getByRole("main");
    await expect(content).toHaveCount(1);
    await expect(content.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    const box = await content.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  });
}
