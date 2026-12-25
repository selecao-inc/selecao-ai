"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { ContactSubmission } from "@/lib/contact/schema";

type ContactState = {
  step: "input" | "confirm" | "thanks";
  setStep: (step: "input" | "confirm" | "thanks") => void;
  draft: ContactSubmission | null;
  setDraft: (draft: ContactSubmission | null) => void;
  sent: boolean;
  setSent: (sent: boolean) => void;
};
const Context = createContext<ContactState | null>(null);

// ルートをまたぐ入力はメモリだけに置く。URL・ブラウザ保存領域・ログへ個人情報を残さない。
export function ContactProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [route, setRoute] = useState(pathname);
  const [step, setStep] = useState<ContactState["step"]>("input");
  const [draft, setDraft] = useState<ContactSubmission | null>(null);
  const [sent, setSent] = useState(false);
  // ブラウザの戻る/進むも反映する。effect 後まで前段階の入力DOMを残さない。
  if (route !== pathname) {
    setRoute(pathname);
    setStep(pathname === "/contact/confirm" ? "confirm" : pathname === "/contact/thanks" ? "thanks" : "input");
  }
  return <Context value={{ step, setStep, draft, setDraft, sent, setSent }}>{children}</Context>;
}

export function useContact() {
  const state = useContext(Context);
  if (!state) throw new Error("ContactProvider が必要です");
  return state;
}
