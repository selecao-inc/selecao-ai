import { test, expect } from "../preview.mts";
import type { Page, Route } from "@playwright/test";

// #129 の入口の約束（本 PR で提案する。Issue #129・キャンバス・#42 の実装に合わせる）
// - URL: 入力 /contact、確認 /contact/confirm、完了 /contact/thanks
// - 各ページの h1: 「お問い合わせ」「入力内容の確認」「お問い合わせを受け付けました」
// - 項目はラベルで特定する: お名前・メールアドレス・お問い合わせ内容・お問い合わせ種別（select）、
//   ラベルに「プライバシーポリシー」を含む同意のチェックボックス
// - ボタン: 「入力内容を確認する」「送信する」
// - 送信はブラウザから POST /api/contact に JSON で送る（キー名は #42 の lib/contact/schema.ts）。
//   成功は HTTP 200 だけ（#42 の大野の決定 2026-12-25）
//
// Preview は送信を無効にしているので 200 を返さない（#40・#42）。完了までの流れは、
// ブラウザの中で /api/contact の応答だけを差し替えて確かめる。実際の送信は行わない。
// 失敗の側は、差し替えない実際の Preview の応答でも確かめる。

const input = {
  name: "山田シナリオ百二十九",
  email: "scenario-129@example.com",
  message: "シナリオ本文百二十九",
} as const;

// content/site.ts の SERVICE_LINKS と content/services.json の id の対応。
// Preview 型はアプリのソースを import しないので、ここに書き写す。
const services = {
  ai: "AI導入・業務自動化・効率化",
  it: "社内システム対応",
  web: "システム・Web開発",
  security: "セキュリティ顧問・相談",
  advisor: "IT顧問・相談",
  team: "開発チームへの参画",
} as const;

type Required = "name" | "email" | "message" | "consent";
const requiredLabels: Record<Required, string> = {
  name: "お名前",
  email: "メールアドレス",
  message: "お問い合わせ内容",
  consent: "プライバシーポリシーへの同意",
};

const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });
const pathname = (page: Page) => new URL(page.url()).pathname;

// 操作の前に必ず expect を置く。要素が無いときに操作の待ちで止まらず、検査の失敗として落とす。
async function openForm(page: Page, path = "/contact") {
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
  await expect(heading(page, "お問い合わせ")).toBeVisible();
}

async function fillRequired(page: Page, skip?: Required) {
  const fields = {
    name: page.getByLabel(requiredLabels.name),
    email: page.getByLabel(requiredLabels.email),
    message: page.getByLabel(requiredLabels.message),
  } as const;
  for (const key of ["name", "email", "message"] as const) {
    await expect(fields[key]).toBeVisible();
    if (key !== skip) await fields[key].fill(input[key]);
  }
  const consent = page.getByRole("checkbox", { name: /プライバシーポリシー/ });
  await expect(consent).toBeVisible();
  if (skip !== "consent") await consent.check();
}

// 空欄のまま押せないようにボタンを無効にする実装も「進めない」として認める。
async function pressNext(page: Page, mustProceed: boolean) {
  const next = page.getByRole("button", { name: "入力内容を確認する" });
  await expect(next).toBeVisible();
  if (mustProceed) await expect(next).toBeEnabled();
  if (await next.isEnabled()) await next.click();
}

async function toConfirm(page: Page, path = "/contact") {
  await openForm(page, path);
  await fillRequired(page);
  await pressNext(page, true);
  await expect(heading(page, "入力内容の確認")).toBeVisible();
  await expect.poll(() => pathname(page)).toBe("/contact/confirm");
}

async function pressSend(page: Page) {
  const send = page.getByRole("button", { name: "送信する" });
  await expect(send).toBeVisible();
  await expect(send).toBeEnabled();
  await send.click();
}

async function expectNoThanks(page: Page) {
  // 失敗の後に遅れて完了へ移る実装も検出するため、少し待ってから確かめる。
  await page.waitForTimeout(1_000);
  await expect(heading(page, "お問い合わせを受け付けました")).toHaveCount(0);
  expect(pathname(page)).not.toBe("/contact/thanks");
}

function isContactPost(route: Route) {
  return route.request().method() === "POST";
}

test("入力→確認→完了の順に進み、完了は送信が 200 を返した後にだけ出る", async ({ page }) => {
  const bodies: string[] = [];
  let release = () => {};
  const released = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/contact", async (route) => {
    if (!isContactPost(route)) return route.fallback();
    bodies.push(route.request().postData() ?? "");
    await released;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "cache-control": "no-store" },
      body: JSON.stringify({ ok: true }),
    }).catch(() => {});
  });
  try {
    await toConfirm(page, "/contact?service=security");
    // 確認画面に入力した内容が出て、確認の段階ではまだ送らない。
    const main = page.locator("main");
    for (const value of [input.name, input.email, input.message, services.security]) {
      await expect(main.getByText(value, { exact: true })).toBeVisible();
    }
    expect(bodies).toHaveLength(0);

    await pressSend(page);
    await expect.poll(() => bodies.length).toBe(1);
    // 応答が返る前に完了を出さない。
    await expectNoThanks(page);
    release();

    await expect(heading(page, "お問い合わせを受け付けました")).toBeVisible();
    await expect.poll(() => pathname(page)).toBe("/contact/thanks");
    expect(bodies).toHaveLength(1);
    let body: unknown = null;
    try { body = JSON.parse(bodies[0]); } catch { /* JSON でなければ下の検査で落とす */ }
    expect(body).toMatchObject({
      name: input.name,
      email: input.email,
      message: input.message,
      topic: services.security,
      privacyConsent: true,
    });
  } finally {
    release();
  }
});

for (const missing of ["name", "email", "message", "consent"] as const) {
  test(`必須項目の${requiredLabels[missing]}が空だと確認へ進めない`, async ({ page }) => {
    await openForm(page);
    await fillRequired(page, missing);
    await pressNext(page, false);
    await page.waitForTimeout(1_000);
    await expect(heading(page, "入力内容の確認")).toHaveCount(0);
    expect(pathname(page)).not.toBe("/contact/confirm");
    await expect(heading(page, "お問い合わせ")).toBeVisible();

    // 対照: 空だった項目を埋めれば確認へ進める（どの入力でも進めない実装を合格させない）。
    if (missing === "consent") {
      await page.getByRole("checkbox", { name: /プライバシーポリシー/ }).check();
    } else {
      await page.getByLabel(requiredLabels[missing]).fill(input[missing]);
    }
    await pressNext(page, true);
    await expect(heading(page, "入力内容の確認")).toBeVisible();
    await expect.poll(() => pathname(page)).toBe("/contact/confirm");
  });
}

test("?service=<id> で開くと、その種別が選ばれた状態になる（security を含む全6件）", async ({ page }) => {
  for (const [id, label] of Object.entries(services)) {
    await openForm(page, `/contact?service=${id}`);
    const topic = page.getByRole("combobox", { name: "お問い合わせ種別" });
    await expect(topic).toBeVisible();
    await expect.poll(() => topic.evaluate((select: HTMLSelectElement) => select.selectedOptions[0]?.textContent?.trim() ?? "")).toBe(label);
  }
});

test("送信が失敗すると完了ページを出さない（実際の Preview の応答）", async ({ page }) => {
  // Preview は送信を無効にしているので、差し替えなければ 200 以外が返る。
  const statuses: number[] = [];
  page.on("response", (response) => {
    if (new URL(response.url()).pathname === "/api/contact" && response.request().method() === "POST") statuses.push(response.status());
  });
  await toConfirm(page);
  await pressSend(page);
  await expect.poll(() => statuses.length, { timeout: 10_000 }).toBeGreaterThan(0);
  expect(statuses[0]).not.toBe(200);
  await expectNoThanks(page);
});

const failures: { label: string; respond: (route: Route) => Promise<void> }[] = [
  {
    label: "503 が返る",
    respond: (route) => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ ok: false }) }),
  },
  // 結果不明（通信が途中で切れた）も、未確認の成功として完了を出さない。
  { label: "通信が切れて応答が無い", respond: (route) => route.abort("failed") },
];

for (const failure of failures) {
  test(`送信が失敗すると完了ページを出さない（${failure.label}）`, async ({ page }) => {
    let posts = 0;
    await page.route("**/api/contact", async (route) => {
      if (!isContactPost(route)) return route.fallback();
      posts += 1;
      await failure.respond(route).catch(() => {});
    });
    await toConfirm(page);
    await pressSend(page);
    await expect.poll(() => posts, { timeout: 10_000 }).toBeGreaterThan(0);
    await expectNoThanks(page);
  });
}
