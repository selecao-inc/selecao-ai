import { PageHeader } from "@/components/ui/PageHeader";
import { CtaBand } from "@/components/ui/CtaBand";
import { ServiceLink } from "@/components/services/ServiceLink";
import { ConsultList } from "@/components/services/ConsultList";
import { getServices } from "@/lib/content/services";
import { getConsults } from "@/lib/content/consults";
import { getTags } from "@/lib/content/tags";

export default function ServicesPage() {
  const services = getServices();
  return (
    <main>
      <PageHeader crumbs={[{ label: "サービス" }]} label="SERVICE" title="サービス"
        lead="AIの導入や業務の自動化、AIを安全に使うためのセキュリティ対策から、社内のIT、システム・Web開発まで。ITまわりの困りごとを、まとめてご相談いただけます。" />
      <section className="mx-auto flex max-w-content flex-col gap-10 px-gutter py-section-y">
        <h2 className="m-0 text-h2 font-bold">サービス一覧</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-5 sp:grid-cols-1 sp:gap-2.5">
          {services.map((service) => <ServiceLink key={service.id} service={service} />)}
        </div>
      </section>
      <section className="mx-auto flex max-w-content flex-col gap-8 px-gutter py-section-y">
        <div className="flex flex-col gap-2.5">
          <h2 className="m-0 text-h2 font-bold">よくあるご相談</h2>
          <p className="m-0 max-w-[680px] text-ink-2">これまでにいただいたご相談をもとに、内容ごとに合うサービスをまとめました。やりたいことが固まっていなくても、お気軽にご相談ください。</p>
        </div>
        <ConsultList consults={getConsults()} tags={getTags()} services={services} />
      </section>
      <CtaBand />
    </main>
  );
}
