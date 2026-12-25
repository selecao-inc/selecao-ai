import { CONTACT_LINK, CTA } from "@/content/site";
import { Button } from "./Button";

// 相談への誘導（docs/design/canvas/CtaBand.dc.html）。PC は文とボタンを横並び、スマホはボタンを横幅いっぱいに
// href は問い合わせ先に値を渡すページ用（サービス詳細は /contact?service=<ID>。#126）。省くと通常のお問い合わせ
export function CtaBand({ href = CONTACT_LINK.href }: { href?: string } = {}) {
  return (
    <section className="bg-bg">
      <div className="mx-auto flex max-w-content flex-wrap items-center justify-between gap-7 px-gutter py-section-y sp:gap-5 sp:pt-8 sp:pb-12">
        <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-2.5">
          <h2 className="rise m-0 text-h2 font-bold">{CTA.title}</h2>
          <p className="m-0 text-ink-2">{CTA.lead}</p>
        </div>
        <Button href={href} size="lg" className="sp:w-full">
          {CTA.button}
        </Button>
      </div>
    </section>
  );
}
