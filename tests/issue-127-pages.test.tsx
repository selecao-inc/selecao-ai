import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import FaqPage from "@/app/faq/page";
import CompanyPage from "@/app/company/page";
import PrivacyPage from "@/app/privacy/page";
import NotFound from "@/app/not-found";
import { getFaq } from "@/lib/content/faq";

afterEach(cleanup);

test("FAQ は文章データの全質問と回答を表示する", () => {
  render(<FaqPage />);
  for (const { question, answer } of getFaq()) {
    expect(screen.getByRole("heading", { level: 2, name: question })).toBeTruthy();
    expect(screen.getByText(answer)).toBeTruthy();
  }
});

test("会社概要は公開対象7項目のみを表にする", () => {
  render(<CompanyPage />);
  expect(document.querySelectorAll("dt")).toHaveLength(7);
  expect(document.querySelectorAll("dd")).toHaveLength(7);
  expect(screen.getByRole("main").textContent).not.toMatch(/資本金|所在地|住所|電話|従業員/);
});

test("privacy は10章と承認済みの制定日を表示し問い合わせ先へリンクする", () => {
  render(<PrivacyPage />);
  expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent?.match(/^\d+/)?.[0])).toEqual(Array.from({ length: 10 }, (_, i) => String(i + 1)));
  expect(screen.getByText("制定日：2026年12月25日")).toBeTruthy();
  expect(screen.getByRole("link", { name: "お問い合わせフォーム" }).getAttribute("href")).toBe("/contact");
});

test("404 の本文に6つの復帰先がある", () => {
  render(<NotFound />);
  const main = within(screen.getByRole("main"));
  expect(main.getByRole("heading", { level: 1, name: "ページが見つかりませんでした" })).toBeTruthy();
  expect(main.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/", "/contact", "/services", "/faq", "/company", "/news"]);
});
