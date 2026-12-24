import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CtaBand } from "@/components/ui/CtaBand";
import { Footer } from "@/components/ui/Footer";
import { Header } from "@/components/ui/Header";
import { PageHeader } from "@/components/ui/PageHeader";
import { Scroller } from "@/components/ui/Scroller";
import { Tag } from "@/components/ui/Tag";
import { SERVICE_LINKS } from "@/content/site";

// jsdom には matchMedia が無い。reduce の値だけをテストごとに切り替える
let reduceMotion = false;
beforeEach(() => {
  reduceMotion = false;
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("prefers-reduced-motion") ? reduceMotion : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("ヘッダー: お問い合わせへのリンクがあり、現在地だけに aria-current が付く", () => {
  for (const current of ["services", "faq", "company", "news"] as const) {
    render(<Header current={current} />);
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("link", { name: "お問い合わせ" }).getAttribute("href")).toBe("/contact");
    const marked = within(header)
      .getAllByRole("link")
      .filter((a) => a.getAttribute("aria-current") === "page");
    expect(marked.map((a) => a.getAttribute("href"))).toEqual([`/${current}`]);
    cleanup();
  }
  render(<Header current="none" />);
  expect(screen.getAllByRole("link").filter((a) => a.hasAttribute("aria-current"))).toEqual([]);
});

test("ヘッダー: ≡ でドロワーが開閉し、aria-expanded とラベルが切り替わる。Esc とリンクで閉じる", () => {
  render(<Header current="none" />);
  const button = screen.getByRole("button", { name: "メニューを開く" });
  expect(button.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("navigation", { name: "スマホ用メニュー" })).toBeNull();

  fireEvent.click(button);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  expect(button.getAttribute("aria-label")).toBe("メニューを閉じる");
  const drawer = screen.getByRole("navigation", { name: "スマホ用メニュー" });
  expect(button.getAttribute("aria-controls")).toBe(drawer.parentElement?.id);
  const names = within(drawer)
    .getAllByRole("link")
    .map((a) => a.textContent?.replace("→", ""));
  expect(names).toEqual(["サービス一覧", ...SERVICE_LINKS.map((s) => s.label), "よくある質問", "会社概要", "お知らせ", "お問い合わせ", "プライバシーポリシー"]);

  fireEvent.keyDown(window, { key: "Escape" });
  expect(button.getAttribute("aria-expanded")).toBe("false");

  fireEvent.click(button);
  // jsdom はページ遷移できないので、遷移だけを止めてリンクを押す
  const link = within(screen.getByRole("navigation", { name: "スマホ用メニュー" })).getByRole("link", { name: "会社概要" });
  link.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(link);
  expect(button.getAttribute("aria-expanded")).toBe("false");
});

test("フッター: サービス6件と主要ページへ、重複のないリンク先でつながる", () => {
  render(<Footer />);
  const footer = screen.getByRole("contentinfo");
  const links = within(footer)
    .getAllByRole("link")
    .map((a) => [a.textContent, a.getAttribute("href")]);
  expect(links).toEqual([
    ["株式会社セレソン", "/"],
    ...SERVICE_LINKS.map((s) => [s.label, s.href]),
    ["会社概要", "/company"],
    ["お知らせ", "/news"],
    ["よくある質問", "/faq"],
    ["お問い合わせ", "/contact"],
    ["プライバシーポリシー", "/privacy"],
  ]);
  expect(new Set(links.map(([, href]) => href)).size).toBe(links.length);
  expect(within(footer).getByText("© 2026 Selecao Inc.")).toBeTruthy();
});

test("ページ見出し: パンくずはトップから今のページまでで、今のページはリンクにしない", () => {
  render(
    <PageHeader
      crumbs={[{ label: "サービス", href: "/services" }, { label: "IT顧問・相談" }]}
      label="SERVICE"
      title="IT顧問・相談"
      lead="リード文"
    />,
  );
  const nav = screen.getByRole("navigation", { name: "パンくずリスト" });
  expect(within(nav).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
    ["トップ", "/"],
    ["サービス", "/services"],
  ]);
  expect(within(nav).getByText("IT顧問・相談").getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("heading", { level: 1, name: "IT顧問・相談" })).toBeTruthy();
  expect(screen.getByText("SERVICE")).toBeTruthy();
  expect(screen.getByText("リード文")).toBeTruthy();
});

test("相談への誘導: 見出しとお問い合わせへのボタンがある", () => {
  render(<CtaBand />);
  expect(screen.getByRole("heading", { level: 2, name: "ご相談はお気軽にどうぞ" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "お問い合わせへ" }).getAttribute("href")).toBe("/contact");
});

test("ボタン・タグ・カード: 種類ごとにテーマの色を使い、リンクのカードだけがホバーで浮く", () => {
  render(
    <>
      <Button href="/a">黒</Button>
      <Button href="/b" variant="secondary" size="sm" block>
        黄
      </Button>
      <Tag>AI活用</Tag>
      <Card href="/c">リンクのカード</Card>
      <Card>情報のカード</Card>
    </>,
  );
  expect(screen.getByRole("link", { name: "黒" }).className).toContain("bg-primary");
  const secondary = screen.getByRole("link", { name: "黄" }).className;
  expect(secondary).toContain("bg-secondary");
  expect(secondary).toContain("min-h-10");
  expect(secondary).toContain("w-full");
  expect(screen.getByText("AI活用").className).toContain("rounded-pill");
  expect(screen.getByRole("link", { name: "リンクのカード" }).className).toContain("motion-safe:hover:-translate-y-1.5");
  expect(screen.getByText("情報のカード").tagName).toBe("DIV");
  expect(screen.getByText("情報のカード").className).not.toContain("hover:");
});

test("横スクロール: 矢印で1件ずつ送り、端の矢印は押せない。動きを減らす設定では一気に送る", () => {
  // jsdom は寸法が0なので、横に2倍の長さがあるトラックとして扱う
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(100);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(200);
  const scrollTo = vi.fn();
  render(
    <Scroller heading={<h2>こんなご相談</h2>} fit>
      <div>1件目</div>
      <div>2件目</div>
    </Scroller>,
  );
  const track = screen.getByText("1件目").parentElement!;
  track.scrollTo = scrollTo;
  const prev = screen.getByRole("button", { name: "前へ" }) as HTMLButtonElement;
  const next = screen.getByRole("button", { name: "次へ" }) as HTMLButtonElement;
  // 先頭では「前へ」だけが押せない
  expect(prev.disabled).toBe(true);
  expect(next.disabled).toBe(false);

  fireEvent.click(next);
  expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: "smooth" });

  reduceMotion = true;
  fireEvent.click(next);
  expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: "auto" });
  // 高さ合わせの動きは motion-safe（動きを減らす設定ではない時）だけに付ける
  expect(track.className).toContain("motion-safe:transition-[height]");
  expect(track.className).not.toMatch(/(^|\s)transition-/);
  vi.restoreAllMocks();
});

// 色はテーマ変数（app/globals.css の @theme）にまとめる。共通部品と共通の文言に色コードを書かない
test("共通部品に色コードを直書きしない", () => {
  const root = join(import.meta.dirname, "..");
  const files = [
    ...readdirSync(join(root, "components/ui")).map((f) => join(root, "components/ui", f)),
    join(root, "content/site.ts"),
    join(root, "app/layout.tsx"),
  ];
  for (const file of files) {
    // コメント中の Issue 番号（#119 など）を色と取り違えないよう、コメントを除いてから探す
    const source = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    expect(source.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/g), file).toBeNull();
  }
});
