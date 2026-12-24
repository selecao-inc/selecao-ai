// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

// #119 の Header.current は独立した部品の契約。後続ページの実装を要求せず全現在地を検査する。
// jsdom の Vite 変換で相対 new URL が HTTP URL になるのを避け、実ファイルを検査する。
const entryPath = join(import.meta.dirname, "../../../components/ui/Header.tsx");
test("ヘッダーにお問い合わせリンクがあり、指定した現在地だけに下線が付く", async () => {
  expect(existsSync(entryPath), "共通 Header が存在する").toBe(true);
  const entryModule = await import(/* @vite-ignore */ pathToFileURL(entryPath).href);
  const Header = (entryModule.Header ?? entryModule.default) as ComponentType<{ current: string }>;
  for (const current of ["services", "faq", "company", "news", "none"]) {
    const root = document.createElement("div");
    root.innerHTML = renderToStaticMarkup(createElement(Header, { current }));
    try {
      const header = root.querySelector("header");
      expect(header).not.toBeNull();
      expect(header?.querySelector('a[href="/contact"]')?.textContent).toContain("お問い合わせ");
      const links = [...header!.querySelectorAll("a")];
      const selected = links.filter((link) => link.getAttribute("aria-current") === "page" || link.classList.contains("is-current"));
      expect(selected.map((link) => link.getAttribute("href"))).toEqual(current === "none" ? [] : [`/${current}`]);
    } finally {
      root.remove();
    }
  }
});
