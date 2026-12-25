import { test, expect } from "../preview.mts";
import type { Page, Response } from "@playwright/test";

// 2026-12-25 大野決定（Issue #122・#137）: nonce は使わず、next.config.ts の headers() で
// 全ページに固定のヘッダーを付ける。script-src は 'self' と Vercel BotID の読み込み元だけで、
// Next.js のインラインスクリプトは 'unsafe-inline' で許す。
// 同日の2回目の決定（Issue #122・#137、PR #182）で、合否に使う値を次のとおり確定した。
// 1 全ページ = "/" からリンクでたどれるページすべてと 404（上限40ページ）
// 2 HSTS の max-age は1年以上（includeSubDomains は求めない）
// 3 Referrer-Policy は no-referrer・same-origin・strict-origin・strict-origin-when-cross-origin のいずれか
// 4 frame-ancestors は 'none' か 'self' だけ
// 5 Permissions-Policy は付いていることだけを求め、値は固定しない
// 6 BotID は外部ホストを許さず 'self' で満たす

// 未知のパスは 404 ページとして全ページに含める（ヘッダーは応答の状態によらず付ける）。
const missingPath = "/scenario-missing-122-5b1f0c7e";
// ページが増えても時間内に終わる上限。超えたら検査不足として失敗させる。
const maxPages = 40;

// 自サイトの <a> を "/" からたどり、到達できるページをすべて集める。
async function eachPage(page: Page, check: (path: string, response: Response) => void) {
  const queue = ["/", missingPath];
  const seen = new Set(queue);
  while (queue.length > 0) {
    const path = queue.shift()!;
    const response = await page.goto(path, { waitUntil: "domcontentloaded" });
    expect(response, path).not.toBeNull();
    // ほかの Issue で作るページへのリンクが先にあるため、たどったページの状態は問わない。
    if (path === "/") expect(response!.status(), path).toBe(200);
    if (path === missingPath) expect(response!.status(), path).toBe(404);
    check(path, response!);
    const origin = new URL(page.url()).origin;
    const hrefs = await page.locator("a[href]").evaluateAll((nodes) => nodes.map((node) => (node as HTMLAnchorElement).href));
    for (const href of hrefs) {
      const url = new URL(href);
      if (url.origin !== origin || seen.has(url.pathname)) continue;
      seen.add(url.pathname);
      queue.push(url.pathname);
    }
  }
  expect(seen.size).toBeLessThanOrEqual(maxPages);
}

// 応答の CSP を、方針（カンマ区切り）ごとのディレクティブ表にする。Report-Only は数えない。
function policies(response: Response) {
  const header = response.headers()["content-security-policy"];
  expect(header, "Content-Security-Policy が無い").toBeTruthy();
  return header!.split(",").map((policy) => {
    const directives = new Map<string, string[]>();
    for (const [name, ...values] of policy.split(";").map((part) => part.trim().split(/\s+/)).filter((tokens) => tokens[0] !== "")) {
      // CSP の仕様では同じディレクティブが重なると最初のものだけが効く。ブラウザと同じく先勝ちにする。
      if (!directives.has(name.toLowerCase())) directives.set(name.toLowerCase(), values);
    }
    return directives;
  });
}

// BotID は Vercel 上では自サイトの経路で配信される（botid の README:
// "On Vercel, BotID challenge and detection requests are routed automatically"）。
// そのため「自サイトと BotID」は 'self' で満たし、外部ホストは1つも許さない。
const allowedScriptSource = (source: string) => source === "'self'" || source === "'unsafe-inline'";

test("全ページの応答に HSTS・frame-ancestors・Referrer-Policy・Permissions-Policy・X-Content-Type-Options・CSP が付く", async ({ page }) => {
  test.setTimeout(90_000);
  await eachPage(page, (path, response) => {
    const headers = response.headers();
    // 1年以上。Vercel が既定で付ける値（2年）も満たす。
    const maxAge = Number(headers["strict-transport-security"]?.match(/(?:^|;)\s*max-age=(\d+)/i)?.[1]);
    expect(maxAge, `${path} HSTS`).toBeGreaterThanOrEqual(31_536_000);
    expect(headers["x-content-type-options"], `${path} X-Content-Type-Options`).toBe("nosniff");
    expect(["no-referrer", "same-origin", "strict-origin", "strict-origin-when-cross-origin"], `${path} Referrer-Policy`).toContain(headers["referrer-policy"]);
    // 決定5: ヘッダーが付いていることだけを求め、値は固定しない。
    expect(headers["permissions-policy"]?.trim() ?? "", `${path} Permissions-Policy`).not.toBe("");
    // 他サイトの枠内に表示させない。許すのは自サイトだけ。
    const frameAncestors = policies(response).map((policy) => policy.get("frame-ancestors")).filter((values) => values !== undefined);
    expect(frameAncestors.length, `${path} frame-ancestors`).toBeGreaterThan(0);
    expect(frameAncestors.some((values) => values!.length > 0 && values!.every((value) => value === "'none'" || value === "'self'")), `${path} frame-ancestors`).toBe(true);
  });
});

test("全ページの CSP が、スクリプトの読み込み元を自サイトと BotID に限る", async ({ page }) => {
  test.setTimeout(90_000);
  await eachPage(page, (path, response) => {
    // script-src を明示させる。default-src への依存や、script-src-elem での拡大も許さない。
    const restricted = policies(response).some((policy) => {
      const scriptSrc = policy.get("script-src");
      if (!scriptSrc || scriptSrc.length === 0) return false;
      const elem = policy.get("script-src-elem");
      return [scriptSrc, ...(elem ? [elem] : [])].every((sources) => sources.every(allowedScriptSource));
    });
    expect(restricted, `${path} script-src`).toBe(true);
  });
});

test("許可していない外部のスクリプトはブラウザで実行されず、自サイトのスクリプトは止まらない", async ({ page }) => {
  // 実在しない外部ホスト。CSP が通してしまった場合も外部へは出さず、ここで応答する。
  const external = "https://scenario-122-blocked.example/inject.js";
  await page.route("https://scenario-122-blocked.example/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/javascript", body: "window.__scenario122Executed = true;" }));
  await page.addInitScript(() => {
    const violations: { directive: string; blocked: string }[] = [];
    (window as unknown as { __scenario122Violations: typeof violations }).__scenario122Violations = violations;
    document.addEventListener("securitypolicyviolation", (event) => violations.push({ directive: event.effectiveDirective, blocked: event.blockedURI }));
  });
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  expect(response?.headers()["content-security-policy"], "Content-Security-Policy が無い").toBeTruthy();
  await page.waitForLoadState("load");

  // 自サイトのスクリプトが読み込まれ、通常の表示でスクリプトの違反が起きていない。
  const ownScripts = await page.locator('script[src^="/_next/"]').count();
  expect(ownScripts).toBeGreaterThan(0);
  const before = await page.evaluate(() => (window as unknown as { __scenario122Violations: { directive: string }[] }).__scenario122Violations);
  expect(before.filter((violation) => violation.directive.startsWith("script-src"))).toEqual([]);

  const result = await page.evaluate((src) => new Promise<string>((resolve) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve("loaded");
    script.onerror = () => resolve("error");
    document.head.append(script);
  }), external);
  expect(result).toBe("error");
  expect(await page.evaluate(() => (window as unknown as { __scenario122Executed?: boolean }).__scenario122Executed)).toBeUndefined();
  await expect.poll(() => page.evaluate((src) => (window as unknown as { __scenario122Violations: { directive: string; blocked: string }[] }).__scenario122Violations
    .some((violation) => violation.directive.startsWith("script-src") && violation.blocked.startsWith(new URL(src).origin)), external)).toBe(true);
});
