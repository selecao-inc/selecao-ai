import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import PrivacyPage from "@/app/privacy/page";

afterEach(cleanup);

test("GA4 による外部送信の送信先・情報・目的を公表する", () => {
  render(<PrivacyPage />);
  expect(screen.getByRole("heading", { level: 1, name: "プライバシーポリシー" })).toBeTruthy();
  const section = within(screen.getByRole("region", { name: "利用者情報の外部送信（Google アナリティクス）" }));
  for (const term of ["送信先", "送信される情報", "利用目的"]) expect(section.getByText(term)).toBeTruthy();
});

// 所在地・代表者名は載せない（Issue #91 の決定）
test("運営者は社名だけを載せる", () => {
  render(<PrivacyPage />);
  expect(screen.getByText("運営者").nextElementSibling?.textContent).toBe("株式会社セレソン");
});

test("お問い合わせ窓口を載せる", () => {
  render(<PrivacyPage />);
  expect(screen.getByText("お問い合わせ窓口").nextElementSibling?.textContent).toBe("yusuke.ohno@selecao.ai");
});

// 外部リンクのクリックは GA4 に送られる
test("外部リンクの URL にクエリとフラグメントがない", () => {
  render(<PrivacyPage />);
  const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href")!).filter((h) => h.startsWith("http"));
  expect(hrefs).toHaveLength(3);
  for (const href of hrefs) expect(href).not.toMatch(/[?#]/);
});
