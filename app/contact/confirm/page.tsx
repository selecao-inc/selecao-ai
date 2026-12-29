"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { contactSchema } from "@/lib/contact/schema";
import { actionClass, bodyClass, ContactHeading, ContactSteps, fields } from "../parts";
import { useContact } from "../state";

export default function ConfirmPage() {
  const { step, setStep, draft, setDraft, sent, setSent } = useContact();
  const router = useRouter();
  const inFlight = useRef(false);
  const [sending, setSending] = useState(false);
  useEffect(() => { if (!draft && !sent) router.replace("/contact"); }, [draft, sent, router]);

  async function send() {
    if (inFlight.current || !draft) return;
    const result = contactSchema.safeParse(draft);
    if (!result.success) { router.replace("/contact"); return; }
    inFlight.current = true;
    setSending(true);
    try {
      const response = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(result.data) });
      // API の成功契約は 200 だけ。通信断・非200・応答待ちを成功として扱わない。
      if (response.status === 200) {
        setSent(true);
        setDraft(null);
        setStep("thanks");
        router.replace("/contact/thanks");
      }
    } catch { /* 詳しい失敗・結果不明の案内は #38。入力は保持し、完了へ移らない。 */ }
    finally { inFlight.current = false; setSending(false); }
  }

  if (!draft || step !== "confirm") return null;
  return <main><ContactHeading step={2} /><section className={bodyClass}>
    <ContactSteps step={2} />
    <dl className="m-0 flex flex-col gap-2.5">{fields.map(([key, label]) => <div key={key} className="flex flex-wrap gap-x-8 gap-y-1 rounded-card border border-line px-7 py-4.5">
      <dt className="basis-45 text-[15px] text-sub">{label}</dt><dd className="m-0 min-w-0 flex-[1_1_320px] whitespace-pre-line wrap-anywhere">{draft[key]}</dd>
    </div>)}</dl>
    <p className="m-0 text-small text-ink-2"><Link href="/privacy" className="underline">プライバシーポリシー</Link>への同意：同意済み</p>
    <div className="flex flex-wrap gap-3" aria-busy={sending}>
      <button type="button" onClick={send} disabled={sending} className={`${actionClass} max-w-80 flex-[1_1_220px] border-transparent bg-primary text-on-primary sp:max-w-none`}>送信する</button>
      <button type="button" onClick={() => { setStep("input"); router.push("/contact"); }} disabled={sending} className={`${actionClass} max-w-80 flex-[1_1_220px] border-secondary-line bg-secondary text-ink sp:max-w-none`}>入力画面に戻る</button>
    </div>
  </section></main>;
}
