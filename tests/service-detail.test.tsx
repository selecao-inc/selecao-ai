import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import ServicePage from "@/app/services/[slug]/page";
import { BeforeAfter } from "@/components/service/BeforeAfter";
import { getServices } from "@/lib/content/services";

// Service detail pages (Issue #126). The browser-level checks (column layout, swiping, reduced motion) live in tests/scenarios/issue-126.
// jsdom has no matchMedia, so stub it here (Scroller uses it)
beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const params = (slug: string) => ({ params: Promise.resolve({ slug }) }) as PageProps<"/services/[slug]">;

test("ご依頼の前と後: 各カードに services.json の表示文字列がすべて出て、読み残しや undefined が無い", () => {
  for (const service of getServices()) {
    const { container, unmount } = render(<BeforeAfter service={service} />);
    for (const side of ["before", "after"] as const) {
      const cards = container.querySelectorAll(`.ds-ba__col--${side} .ds-ba__card`);
      const { items, title } = service.beforeAfter[side];
      expect(cards).toHaveLength(items.length);
      expect(container.querySelector(`.ds-ba__col--${side}`)!.textContent).toContain(title);
      items.forEach((strings, i) => {
        const text = cards[i].textContent ?? "";
        expect(cards[i].querySelector(".ds-ba__card-label")!.textContent).toBe(service.beforeAfter.labels[i]);
        for (const s of strings) expect(text, `${service.id} ${side} ${i}: ${s}`).toContain(s);
        expect(text).not.toContain("undefined");
      });
    }
    unmount();
  }
});

test("ページ: 見出し・相談・ほかのサービス・問い合わせリンクがサービスごとに変わる", async () => {
  for (const service of getServices()) {
    const { unmount } = render(await ServicePage(params(service.id)));
    const main = screen.getByRole("main");
    expect(within(main).getByRole("heading", { level: 1 }).textContent).toBe(service.name);

    // Every contact link carries this page's service ID (the contact form's initial value, #129)
    const contact = within(main).getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("/contact"));
    expect(contact.length).toBeGreaterThan(0);
    for (const a of contact) expect(a.getAttribute("href")).toBe(`/contact?service=${service.id}`);

    // Other services: the remaining 5, in data order
    const others = within(main)
      .getAllByRole("link")
      .map((a) => a.getAttribute("href"))
      .filter((href) => href?.startsWith("/services/"));
    expect(others).toEqual(getServices().filter((s) => s.id !== service.id).map((s) => `/services/${s.id}`));
    unmount();
  }
});

test("ページ: こんなご相談は 相談→タグ→サービス でたどった分だけを出す", async () => {
  render(await ServicePage(params("ai")));
  const main = screen.getByRole("main");
  for (const title of ["Excelの転記や集計に毎月時間がかかる", "紙やメールでの申請・承認を楽にしたい", "AIを業務に使いたいが、何から始めればいいか分からない"]) {
    expect(within(main).getByText(title)).toBeTruthy();
  }
  expect(within(main).queryByText("社内にITが分かる人がいない")).toBeNull();
});

test("ページ: 6つのID以外は notFound になる", async () => {
  await expect(ServicePage(params("nope"))).rejects.toThrow();
});
