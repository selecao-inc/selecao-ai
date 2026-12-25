"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { ContactSubmission } from "@/lib/contact/schema";

type ContactState = {
  draft: ContactSubmission | null;
  setDraft: (draft: ContactSubmission | null) => void;
  sent: boolean;
  setSent: (sent: boolean) => void;
};
const Context = createContext<ContactState | null>(null);

// ルートをまたぐ入力はメモリだけに置く。URL・ブラウザ保存領域・ログへ個人情報を残さない。
export function ContactProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<ContactSubmission | null>(null);
  const [sent, setSent] = useState(false);
  return <Context value={{ draft, setDraft, sent, setSent }}>{children}</Context>;
}

export function useContact() {
  const state = useContext(Context);
  if (!state) throw new Error("ContactProvider が必要です");
  return state;
}
