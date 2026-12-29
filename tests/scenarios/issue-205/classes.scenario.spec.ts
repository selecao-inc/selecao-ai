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
    // 一部のクラスだけ CSS が当たる状態を通さないよう、代表的な部品ごとに計算後のスタイルで検査する。
    // 入口: 入力中の文字は、文字幅を inline style の --w で受け取る要素（#126 の実装。どちらの直し方でも残る）。
    await expect.poll(() => comparison.evaluate((root) => {
      const running = (animation: Animation) => animation instanceof CSSAnimation && animation.playState === "running" && Number(animation.effect?.getComputedTiming().duration) > 1;
      const typing = [...root.querySelectorAll<HTMLElement>('[style*="--w"]')];
      return {
        typing: typing.length > 0,
        // 入力中の文字: 幅 --w で切り取る（inline-block・overflow hidden・折り返さない）。既定の span は inline・visible。
        clipped: typing.every((node) => {
          const style = getComputedStyle(node);
          return style.display === "inline-block" && style.overflow === "hidden" && style.whiteSpace === "nowrap";
        }),
        // 1文字ずつ伸びる動き
        typed: typing.every((node) => node.getAnimations().some(running)),
        // 入力中の文字のカーソル（外側の要素の ::after）が出て点滅する
        caret: typing.every((node) => {
          const after = getComputedStyle(node.parentElement!, "::after");
          return after.content === '""' && after.display === "inline-block" && after.width === "1.5px";
        }),
        blink: root.getAnimations({ subtree: true }).some((animation) => running(animation) && (animation.effect as KeyframeEffect).pseudoElement === "::after"),
        // 現れる順（in1〜in5）・点滅・回転なども含め、異なる動きが5種類以上動く（6ページの最少は5種類）
        kinds: new Set(root.getAnimations({ subtree: true }).filter(running).map((animation) => (animation as CSSAnimation).animationName)).size >= 5,
      };
    })).toEqual({ typing: true, clipped: true, typed: true, caret: true, blink: true, kinds: true });
  });
}
