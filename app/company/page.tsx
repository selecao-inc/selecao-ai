import { PageHeader } from "@/components/ui/PageHeader";
import { CtaBand } from "@/components/ui/CtaBand";
import { getCompany } from "@/lib/content/company";

const fields = [["name", "会社名"], ["corporateNumber", "法人番号"], ["established", "設立"], ["representative", "代表者"], ["business", "事業内容"], ["bank", "取引金融機関"], ["invoiceNumber", "インボイス登録番号"]] as const;

export default function CompanyPage() {
  const company = getCompany();
  return <main>
    <PageHeader crumbs={[{ label: "会社概要" }]} label="PROFILE" title="会社概要" lead="株式会社セレソンの会社概要です。" />
    <section className="mx-auto flex max-w-content flex-wrap gap-x-20 gap-y-10 px-gutter pt-section-y pb-26 sp:pt-4 sp:pb-8 sp:gap-y-5">
      <div className="min-w-0 flex-[1_1_280px]"><h2 className="m-0 text-[30px] leading-heading font-bold sp:text-h2">会社概要</h2></div>
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <dl className="m-0 flex flex-col gap-2.5">
          {fields.map(([key, label]) => <div key={key} className="flex flex-wrap gap-x-8 gap-y-1 rounded-card border border-line px-8 py-5">
            <dt className="basis-40 text-[15px] text-sub">{label}</dt>
            <dd className="m-0 min-w-0 flex-[1_1_320px]">{company[key]}</dd>
          </div>)}
        </dl>
        <p className="m-0 text-caption text-sub">{company.note}</p>
      </div>
    </section>
    <CtaBand />
  </main>;
}
