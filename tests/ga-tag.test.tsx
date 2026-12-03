import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { GaTag, readMeasurementId } from "@/components/GaTag";

vi.mock("next/script", () => ({ default: ({ src }: { src: string }) => <script async src={src} /> }));

const ID = "G-TEST12345";

test("本番で正しい形の測定 ID のときだけ ID を返す", () => {
  expect(readMeasurementId("production", ID)).toBe(ID);
  for (const env of ["preview", "development", "test", "", undefined]) expect(readMeasurementId(env, ID)).toBeNull();
  for (const id of [undefined, "", "G-", "G-ABC", "UA-123456-1", "g-test12345", ` ${ID} `, `${ID}\n`, `${ID}"<script>`]) {
    expect(readMeasurementId("production", id)).toBeNull();
  }
});

// 読み込みごとに初期化コードを実行し、積まれたコマンドを返す。外部の script は読み込まない
function boot(href: string, referrer: string): unknown[][] {
  const html = renderToStaticMarkup(<GaTag measurementId={ID} />);
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  expect(scripts.filter(([, attrs]) => attrs.includes(`src="https://www.googletagmanager.com/gtag/js?id=${ID}"`))).toHaveLength(1);
  const sandbox: Record<string, unknown> = { URL, Date, location: new URL(href), document: { referrer } };
  sandbox.window = sandbox;
  for (const [, attrs, body] of scripts) if (!attrs.includes("src=")) runInNewContext(body, sandbox);
  return (sandbox.dataLayer as ArrayLike<unknown>[]).map((entry) => Array.from(entry));
}

test("js より前の set と config で、クエリとフラグメントを除いた URL を渡す", () => {
  const page = { page_location: "https://selecao.example/privacy", page_referrer: "https://ref.example/p" };
  const commands = boot("https://selecao.example/privacy?utm_source=x&email=synthetic#private", "https://ref.example/p?email=synthetic#private");
  expect(commands.map(([name]) => name)).toEqual(["set", "js", "config"]);
  expect(commands[0]).toEqual(["set", page]);
  expect(commands[2]).toEqual(["config", ID, page]);
});

test("ページを移動すると、移動先のパスと移動元で初期化し直す", () => {
  boot("https://selecao.example/?utm_source=x", "");
  const [[, page]] = boot("https://selecao.example/privacy", "https://selecao.example/?utm_source=x");
  expect(page).toEqual({ page_location: "https://selecao.example/privacy", page_referrer: "https://selecao.example/" });
});

// next/link や router の画面遷移では、GA4 の拡張計測がクエリ付きの URL を送る
test("画面のコードは next/link と next/navigation を使わない", () => {
  const files = ["app", "components"].flatMap((dir) =>
    readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f)).map((f) => join(dir, f)),
  );
  expect(files).toContain("app/page.tsx");
  expect(files.filter((f) => /["']next\/(link|navigation)["']/.test(readFileSync(f, "utf8")))).toEqual([]);
});
