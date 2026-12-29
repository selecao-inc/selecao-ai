import { test, expect } from "../preview.mts";

const ids = ["ai", "it", "web", "security", "advisor", "team"];

// 入口は #126 と同じ URL と比較の枠 .ds-ba。#205 の直し方（CSS モジュールを直すか、通常の CSS に替えるか）に
// 左右されないよう、クラス名の付け方ではなく「undefined が出ない」「画面イメージの動きが実際に効く」で判定する。
for (const id of ids) {
  test(`${id}: 配信された HTML と描画後の class に undefined が出ない`, async ({ page }) => {
    const response = await page.goto(`/services/${id}`);
    expect(response?.status()).toBe(200);
    // 配信された HTML（build の出力）の class 属性を、属性の値の単位で検査する。
    const html = await response!.text();
    const served = [...html.matchAll(/\sclass="([^"]*)"/g)].filter(([, value]) => value.split(/\s+/).includes("undefined"));
    expect(served.length).toBe(0);
    await expect(page.getByRole("main").locator(".ds-ba")).toBeVisible();
    // 描画後の DOM も、要素ごとの class の語を検査する（hydration 後に付くクラスを含む）。
    expect(await page.evaluate(() => [...document.querySelectorAll("[class]")].filter((node) => node.classList.contains("undefined")).length)).toBe(0);
  });

  test(`${id}: 画面イメージの動きのスタイルが効いている`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1280, height: 900 });
    expect((await page.goto(`/services/${id}`))?.status()).toBe(200);
    const comparison = page.getByRole("main").locator(".ds-ba");
    await expect(comparison).toBeVisible();
    await comparison.scrollIntoViewIfNeeded();
    // 画面イメージ（現れる順・点滅・入力中の文字など）には CSS の animation が付く。
    // スタイルが当たらなければ、計算後の animation-name は既定値 none のままで、動きは0件になる。
    await expect.poll(() => comparison.evaluate((root) => root.getAnimations({ subtree: true })
      .filter((animation) => animation instanceof CSSAnimation && animation.playState === "running" && Number(animation.effect?.getComputedTiming().duration) > 1).length)).toBeGreaterThan(0);
  });
}
