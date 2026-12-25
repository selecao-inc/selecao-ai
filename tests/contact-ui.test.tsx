import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import ContactPage from "@/app/contact/page";
import ConfirmPage from "@/app/contact/confirm/page";
import ThanksPage from "@/app/contact/thanks/page";
import { ContactProvider, useContact } from "@/app/contact/state";

const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation, useSearchParams: () => new URLSearchParams("service=security&utm_source=test") }));

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

function DraftProbe() {
  const { draft } = useContact();
  return <output data-testid="draft">{JSON.stringify(draft)}</output>;
}

test("入力を共有schemaで検査し、種別とUTMをメモリで確認画面へ渡す", () => {
  render(<ContactProvider><ContactPage /><DraftProbe /></ContactProvider>);
  fireEvent.change(screen.getByLabelText("お名前（必須）"), { target: { value: "山田 太郎" } });
  fireEvent.change(screen.getByLabelText("メールアドレス（必須）"), { target: { value: "taro@example.com" } });
  fireEvent.change(screen.getByLabelText("お問い合わせ内容（必須）"), { target: { value: "相談内容" } });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.submit(screen.getByRole("button", { name: "入力内容を確認する" }).closest("form")!);
  expect(navigation.push).toHaveBeenCalledWith("/contact/confirm");
  expect(JSON.parse(screen.getByTestId("draft").textContent!)).toMatchObject({ name: "山田 太郎", topic: "セキュリティ顧問・相談", privacyConsent: true, utmSource: "test" });
});

test("ネイティブ検証を迂回しても共有schemaで不正なメールを拒否する", () => {
  render(<ContactProvider><ContactPage /><DraftProbe /></ContactProvider>);
  fireEvent.change(screen.getByLabelText("お名前（必須）"), { target: { value: "山田" } });
  fireEvent.change(screen.getByLabelText("メールアドレス（必須）"), { target: { value: "invalid" } });
  fireEvent.submit(screen.getByRole("button", { name: "入力内容を確認する" }).closest("form")!);
  expect(navigation.push).not.toHaveBeenCalled();
  expect(screen.getByTestId("draft").textContent).toBe("null");
  expect(screen.getByLabelText("メールアドレス（必須）").getAttribute("aria-invalid")).toBe("true");
});

function Prepared() {
  const { setDraft } = useContact();
  return <button onClick={() => setDraft({ name: "山田", email: "taro@example.com", message: "相談内容", privacyConsent: true })}>準備</button>;
}

test.each([200, 201, 503, "通信断"])("応答 %s: 200だけを成功にし二重クリックでPOSTを増やさない", async status => {
  let finish!: (response: Response) => void;
  let fail!: (reason: Error) => void;
  const fetch = vi.fn(() => new Promise<Response>((resolve, reject) => { finish = resolve; fail = reject; }));
  vi.stubGlobal("fetch", fetch);
  render(<ContactProvider><Prepared /><ConfirmPage /><DraftProbe /></ContactProvider>);
  fireEvent.click(screen.getByRole("button", { name: "準備" }));
  navigation.replace.mockClear();
  const send = screen.getByRole("button", { name: "送信する" });
  fireEvent.click(send);
  fireEvent.click(send);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(navigation.replace).not.toHaveBeenCalled();
  expect((send as HTMLButtonElement).disabled).toBe(true);
  if (status === "通信断") fail(new Error("通信断"));
  else finish(new Response("{}", { status: status as number }));
  if (status === 200) {
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/contact/thanks"));
    expect(screen.getByTestId("draft").textContent).toBe("null");
  } else {
    await waitFor(() => expect((send as HTMLButtonElement).disabled).toBe(false));
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(screen.getByTestId("draft").textContent).toContain("taro@example.com");
  }
});

test("完了へ直接来ても成功表示を出さず入力へ戻す", () => {
  render(<ContactProvider><ThanksPage /></ContactProvider>);
  expect(screen.queryByRole("heading", { name: "お問い合わせを受け付けました" })).toBeNull();
  expect(navigation.replace).toHaveBeenCalledWith("/contact");
});
