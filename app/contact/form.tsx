"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { SERVICE_LINKS } from "@/content/site";
import { contactSchema, contactSources, contactTopics } from "@/lib/contact/schema";
import { useContact } from "./state";
import { actionClass, ContactSteps, fields } from "./parts";

const inputClass = "min-h-12 w-full min-w-0 rounded-field border border-faint bg-bg px-3.5 text-body aria-invalid:outline-2 aria-invalid:outline-primary";
const attributionFields = ["utmSource", "utmMedium", "utmCampaign", "utmTerm", "utmContent", "referrer"] as const;
const textFields = [
  { key: "name", type: "text", autoComplete: "name", max: 100, required: true },
  { key: "email", type: "email", autoComplete: "email", max: 254, required: true },
  { key: "phone", type: "tel", autoComplete: "tel", max: 200, required: false },
  { key: "company", type: "text", autoComplete: "organization", max: 200, required: false },
] as const;

export function ContactForm() {
  const { step, setStep, draft, setDraft, setSent } = useContact();
  const router = useRouter();
  const query = useSearchParams();
  const [invalid, setInvalid] = useState<string[]>([]);
  const topic = draft?.topic ?? SERVICE_LINKS.find(service => service.href === `/services/${query.get("service")}`)?.label ?? "";

  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    // 非表示の流入情報も同じ schema で検査する。長過ぎる/不正な値を持ち込まない。
    const metadata = Object.fromEntries(attributionFields.map(field => {
      const value = data[field] ?? "";
      const parsed = contactSchema.shape[field].safeParse(value);
      return [field, parsed.success ? parsed.data : ""];
    }));
    const result = contactSchema.safeParse({ ...data, ...metadata, privacyConsent: data.privacyConsent === "on" });
    if (!result.success) {
      const keys = result.error.issues.map(issue => String(issue.path[0]));
      setInvalid(keys);
      (form.elements.namedItem(keys[0]) as HTMLElement | null)?.focus();
      return;
    }
    setDraft(result.data);
    setSent(false);
    // cacheComponents の非表示ページにも入力を残さないよう、遷移より先に外す。
    setStep("confirm");
    router.push("/contact/confirm");
  }

  if (step !== "input") return null;

  return <section className="mx-auto flex max-w-content flex-wrap gap-x-20 gap-y-12 px-gutter pt-section-y pb-26 sp:gap-y-7 sp:pt-2 sp:pb-14">
    <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-5 sp:gap-3">
      <h2 className="m-0 text-[26px] leading-heading font-bold sp:text-h2">入力フォーム</h2>
      <ul className="m-0 flex list-disc flex-col gap-2 pl-4 text-[15px] text-ink-2">
        <li>ご相談・お見積りは無料です</li><li>2営業日以内を目安にご返信します</li><li>内容が固まっていない段階でも構いません</li>
      </ul>
      <p className="m-0 text-[15px] text-ink-2">ご依頼の前に、<Link href="/faq" className="underline">よくある質問</Link>もご覧ください。</p>
    </div>
    <form onSubmit={confirm} className="flex min-w-0 flex-[999_1_560px] flex-col gap-5.5">
      <ContactSteps step={1} />
      <div className="grid grid-cols-2 gap-5.5 sp:grid-cols-1">
        {textFields.map(field => <div key={field.key} className="flex min-w-0 flex-col gap-2">
          <label htmlFor={field.key} className="text-[15px] font-medium">{fields.find(([key]) => key === field.key)?.[1]}{field.required ? "（必須）" : ""}</label>
          <input id={field.key} name={field.key} type={field.type} autoComplete={field.autoComplete} maxLength={field.max} required={field.required} defaultValue={draft?.[field.key] ?? ""} aria-invalid={invalid.includes(field.key) || undefined} className={inputClass} />
        </div>)}
      </div>
      <div className="flex flex-col gap-2"><label htmlFor="website" className="text-[15px] font-medium">Webサイト</label>
        <input id="website" name="website" type="url" maxLength={2048} placeholder="https://" defaultValue={draft?.website ?? ""} aria-invalid={invalid.includes("website") || undefined} className={inputClass} /></div>
      {([ ["source", "どこで知りましたか？", contactSources], ["topic", "お問い合わせ種別", contactTopics] ] as const).map(([key, label, options]) => <div key={key} className="flex flex-col gap-2">
        <label htmlFor={key} className="text-[15px] font-medium">{label}</label>
        <select key={key === "topic" ? topic : key} id={key} name={key} defaultValue={key === "topic" ? topic : draft?.source ?? ""} className={inputClass}><option value="">選択してください</option>{options.map(option => <option key={option}>{option}</option>)}</select>
      </div>)}
      <div className="flex flex-col gap-2"><label htmlFor="message" className="text-[15px] font-medium">お問い合わせ内容（必須）</label>
        <textarea id="message" name="message" rows={7} maxLength={2000} required defaultValue={draft?.message ?? ""} aria-invalid={invalid.includes("message") || undefined} className={`${inputClass} resize-y py-3 leading-[1.7]`} /></div>
      <label className="flex cursor-pointer items-start gap-2.5 text-[15px] text-ink-2"><input name="privacyConsent" type="checkbox" required defaultChecked={draft?.privacyConsent ?? false} className="mt-1 size-5 shrink-0 accent-primary" /><span><Link href="/privacy" className="underline">プライバシーポリシー</Link>を確認し、個人情報の取り扱いに同意します（必須）</span></label>
      <input type="text" name="honeypot" defaultValue="" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {attributionFields.map(field => <input key={field} type="hidden" name={field}
        defaultValue={draft?.[field] ?? (field === "referrer" ? "" : query.get(field.replace("utm", "utm_").toLowerCase())) ?? ""}
        ref={field === "referrer" ? node => { if (node && !draft) node.value = document.referrer; } : undefined} />)}
      <button type="submit" className={`${actionClass} self-start border-transparent bg-primary px-9 text-on-primary`}>入力内容を確認する</button>
    </form>
  </section>;
}
