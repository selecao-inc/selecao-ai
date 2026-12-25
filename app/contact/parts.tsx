import { PageHeader } from "@/components/ui/PageHeader";

export const fields = [
  ["name", "お名前"], ["email", "メールアドレス"], ["phone", "電話番号"],
  ["company", "会社名"], ["website", "Webサイト"], ["source", "どこで知りましたか？"],
  ["topic", "お問い合わせ種別"], ["message", "お問い合わせ内容"],
] as const;

export const actionClass = "inline-flex min-h-13 items-center justify-center rounded-pill border px-8 font-medium disabled:opacity-50 enabled:cursor-pointer hover:shadow-btn focus-visible:shadow-btn motion-safe:transition-shadow sp:w-full";
export const bodyClass = "mx-auto flex max-w-[880px] flex-col gap-8 px-gutter pt-hero-y pb-26 sp:px-8 sp:pt-8 sp:pb-14";

export function ContactHeading({ step }: { step: 1 | 2 | 3 }) {
  const title = step === 1 ? "お問い合わせ" : step === 2 ? "入力内容の確認" : "お問い合わせを受け付けました";
  return <PageHeader label="CONTACT" title={title}
    crumbs={step === 1 ? [{ label: title }] : [{ label: "お問い合わせ", href: "/contact" }, { label: step === 2 ? title : "送信完了" }]}
    lead={step === 1 ? "サービスに関するご相談・お見積りは、以下のフォームからお送りください。" : step === 2 ? "以下の内容でお送りします。よろしければ「送信する」を押してください。" : undefined} />;
}

export function ContactSteps({ step }: { step: 1 | 2 | 3 }) {
  return <ol aria-label="お問い合わせの流れ" className="m-0 flex list-none items-center gap-2.5 p-0 text-small sp:justify-center sp:gap-1.5">
    {["入力", "確認", "完了"].map((label, index) => <li key={label} aria-current={index + 1 === step ? "step" : undefined} className="flex min-w-0 items-center gap-2.5 sp:gap-1.5">
      <span className={`inline-flex items-center gap-2 whitespace-nowrap rounded-pill border py-1 pr-4 pl-1.5 sp:py-0.75 sp:pr-3 sp:pl-1 ${index + 1 === step ? "border-primary bg-primary text-on-primary" : index + 1 < step ? "border-primary" : "border-line text-sub"}`}>
        <span className={`inline-flex size-6 items-center justify-center rounded-pill font-en text-caption ${index + 1 === step ? "bg-bg text-ink" : index + 1 < step ? "bg-primary text-on-primary" : "bg-muted"}`}><span aria-hidden="true">{index + 1 < step ? "✓" : index + 1}</span></span>{label}
      </span>
      {index < 2 && <span aria-hidden="true" className="h-px w-6 bg-line sp:w-3" />}
    </li>)}
  </ol>;
}
