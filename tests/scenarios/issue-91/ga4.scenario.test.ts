import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { runInNewContext } from "node:vm";
import { afterEach, expect, test, vi } from "vitest";

// フォント生成と Next の script 配信だけを置換し、タグの条件・本文は layout から読む。
vi.mock("next/font/google", () => ({ Noto_Sans_JP: () => ({ variable: "scenario-font" }) }));
vi.mock("next/script", () => ({
  default: ({ src, children, dangerouslySetInnerHTML }: ComponentProps<"script">) =>
    createElement("script", { src, dangerouslySetInnerHTML }, children),
}));

const measurementId = "G-TEST12345";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function renderLayout(environment: string | undefined, id: string | undefined) {
  vi.stubEnv("VERCEL_ENV", environment);
  vi.stubEnv("GA4_MEASUREMENT_ID", id);
  // モジュール評価時に環境変数を読む実装にも、ビルドごとの独立した条件を与える。
  vi.resetModules();
  const { default: Layout } = await import("../../../app/layout");
  return renderToStaticMarkup(await Layout({
    children: createElement("main", null, "scenario"), params: Promise.resolve({}),
  }));
}

function scripts(html: string) {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
}

function loaders(html: string) {
  return scripts(html).filter(([, attributes]) => /src=["'][^"']*googletagmanager\.com\/gtag\/js\?/.test(attributes));
}

test("正しい ID の本番だけに GA4 タグを1つ出す", async () => {
  const production = await renderLayout("production", measurementId);
  expect(loaders(production)).toHaveLength(1);
  expect(loaders(production)[0][1]).toContain(measurementId);

  const excluded: [string | undefined, string | undefined][] = [
    ["production", undefined], ["production", ""],
    ["production", "G-"], ["production", "UA-123456-1"],
    ["production", "g-test12345"], ["production", "G-TEST12345\"<script>"],
    ["production", " G-TEST12345 "],
    ["preview", measurementId], ["development", measurementId],
    ["test", measurementId], [undefined, measurementId],
  ];
  for (const [environment, id] of excluded) {
    const html = await renderLayout(environment, id);
    expect(loaders(html)).toHaveLength(0);
    expect(html).not.toMatch(/googletagmanager\.com|google-analytics\.com|gtag\s*\(/);
  }
});

test("GA4 に渡す location と referrer はクエリ・フラグメントを除く", async () => {
  const html = await renderLayout("production", measurementId);
  expect(loaders(html)).toHaveLength(1);
  for (const referrer of ["https://referrer.example/path?email=synthetic#private", ""]) {
    const dataLayer: unknown[] = [];
    const location = new URL("https://selecao.example/privacy?utm_source=scenario&email=synthetic#private");
    const sandbox: Record<string, unknown> = {
      URL, Date, location, document: { referrer }, dataLayer,
    };
    // window.document とグローバル gtag も、ブラウザ同様に同じ global を参照させる。
    sandbox.window = sandbox;
    // 外部 script は取得せず、出力された初期化コードだけをネットワークの無い VM で実行する。
    for (const [, attributes, body] of scripts(html)) {
      if (!/\bsrc=/.test(attributes) && !/type=["']application\//.test(attributes)) {
        runInNewContext(body, sandbox, { timeout: 1000 });
      }
    }
    const commands = dataLayer.map((entry) => Array.from(entry as ArrayLike<unknown>));
    const config = commands.filter(([command, id]) => command === "config" && id === measurementId);
    expect(config).toHaveLength(1);
    expect(config[0][2]).toMatchObject({
      page_location: "https://selecao.example/privacy",
      page_referrer: referrer ? "https://referrer.example/path" : "",
    });
    // config が安全でも、event / set で元の URL を送る抜け道を許さない。
    const allCommands = JSON.stringify(commands);
    for (const privatePart of ["utm_source", "synthetic", "#private"]) {
      expect(allCommands).not.toContain(privatePart);
    }
  }
});
