import { PageHeader } from "@/components/ui/PageHeader";
import { CtaBand } from "@/components/ui/CtaBand";
import { getFaq } from "@/lib/content/faq";

export default function FaqPage() {
  return <main>
    <PageHeader crumbs={[{ label: "よくある質問" }]} label="FAQ" title="よくある質問" lead="ご依頼の前によくいただくご質問をまとめました。ほかにご不明な点があれば、お気軽にお問い合わせください。" />
    <section className="mx-auto flex max-w-[920px] flex-col gap-3 px-gutter pt-hero-y pb-26 sp:gap-2.5 sp:pb-section-y">
      {getFaq().map(({ question, answer }) => <div key={question} className="flex flex-col gap-3 rounded-panel border border-line px-9 py-7 sp:gap-2 sp:rounded-card sp:p-4.5">
        <h2 className="m-0 flex gap-4 text-[19px] leading-[1.6] font-bold sp:gap-2.5 sp:text-body"><span aria-hidden="true" className="shrink-0 font-en">Q</span><span>{question}</span></h2>
        <p className="m-0 flex gap-4 text-ink-2 sp:gap-2.5 sp:text-small"><span aria-hidden="true" className="shrink-0 font-en font-bold text-sub">A</span><span>{answer}</span></p>
      </div>)}
    </section>
    <CtaBand />
  </main>;
}
