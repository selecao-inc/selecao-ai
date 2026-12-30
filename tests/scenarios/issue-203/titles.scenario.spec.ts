import type { Page } from "@playwright/test";
import { test, expect } from "../preview.mts";

// 「いま」「これから」の題名（content/services.json の beforeAfter の title）。Preview 型はアプリのソースを import しないので書き写す。
const titles = {
  ai: { before: "毎月、手で転記して集計している", after: "集計は自動。届いたら確認するだけ" },
  it: { before: "社内のITのことを聞ける人がいない", after: "社内のITを、まとめて任せられる" },
  web: { before: "古いサイトや手作業の仕組みが、そのまま", after: "使いやすい画面と、自動で回る仕組みに" },
  security: { before: "対策が人任せで、あいまい", after: "やることが決まって、守れる" },
  advisor: { before: "何を選べばいいか分からない", after: "比べて、納得して決められる" },
  team: { before: "開発の手が足りない", after: "チームの一員として、一緒に進める" },
};

// 入口は #126 と同じ URL と比較の列 .ds-ba__col--before / --after。#203 の直し方（Scroller への指定の足し方）に
// 左右されないよう、指定の名前や DOM の並びではなく、題名の文字列で要素を探し「題名が使える横幅」と「折り返しの結果」で判定する。
async function open(page: Page, id: string) {
  await page.setViewportSize({ width: 390, height: 844 });
  expect((await page.goto(`/services/${id}`))?.status()).toBe(200);
}

function heading(page: Page, side: "before" | "after", text: string) {
  return page.getByRole("main").locator(`.ds-ba__col--${side}`).getByText(text, { exact: true });
}

for (const [id, sides] of Object.entries(titles)) {
  test(`${id}: 390pxで「いま」「これから」の題名が列の幅いっぱいを使える`, async ({ page }) => {
    await open(page, id);
    for (const [side, text] of Object.entries(sides) as ["before" | "after", string][]) {
      const col = page.getByRole("main").locator(`.ds-ba__col--${side}`);
      const title = heading(page, side, text);
      await expect(title).toBeVisible();
      const c = await col.boundingBox();
      const t = await title.boundingBox();
      expect(c).not.toBeNull();
      expect(t).not.toBeNull();
      // 題名の箱の幅が列の幅に届いているか。今の main は矢印分の余白 88px と左右の px-1（4px×2）で約96px 削られる。
      // キャンバスの .ds-ba__head の padding 0 4px 程度の差までは許し、矢印分の余白は許さない。
      expect(c!.width - t!.width).toBeLessThanOrEqual(12);
    }
  });
}

test("ai: 390pxで「毎月、手で転記して集計している」が1行に収まる", async ({ page }) => {
  await open(page, "ai");
  const title = heading(page, "before", titles.ai.before);
  await expect(title).toBeVisible();
  const lines = await title.evaluate((node: HTMLElement) => Math.round(node.getBoundingClientRect().height / parseFloat(getComputedStyle(node).lineHeight)));
  expect(lines).toBe(1);
});
