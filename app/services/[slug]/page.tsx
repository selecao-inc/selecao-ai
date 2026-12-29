import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BeforeAfter } from "@/components/service/BeforeAfter";
import { Consults, Offerings, Prices, Steps } from "@/components/service/Sections";
import { SERVICE_PAGE } from "@/components/service/text";
import { ServiceLink } from "@/components/services/ServiceLink";
import { CtaBand } from "@/components/ui/CtaBand";
import { PageHeader } from "@/components/ui/PageHeader";
import { getConsults } from "@/lib/content/consults";
import { getServices } from "@/lib/content/services";
import { getTags } from "@/lib/content/tags";
import { COMPANY_NAME, CONTACT_LINK } from "@/content/site";

// Service detail pages (Issue #126). The six service IDs are generated statically. Any other slug returns 404 via notFound()
// (cacheComponents is on, so dynamicParams can't be used). The design reference is docs/design/canvas/Service{Ai,It,Web,Security,Advisor,Team}.dc.html.
export function generateStaticParams() {
  return getServices().map((s) => ({ slug: s.id }));
}

function findService(slug: string) {
  return getServices().find((s) => s.id === slug);
}

export async function generateMetadata({ params }: PageProps<"/services/[slug]">): Promise<Metadata> {
  const service = findService((await params).slug);
  return service ? { title: `${service.name}｜${COMPANY_NAME}` } : {};
}

export default async function ServicePage({ params }: PageProps<"/services/[slug]">) {
  const service = findService((await params).slug);
  if (!service) notFound();

  // Example inquiries follow inquiry → tag → service and keep the order they have in the data
  const tags = new Set(getTags().filter((t) => t.service === service.id).map((t) => t.id));
  const consults = getConsults().filter((c) => tags.has(c.tag));
  const others = getServices().filter((s) => s.id !== service.id);
  // Tell the contact page which service the visitor came from (the contact form's service ID, #129)
  const contactHref = `${CONTACT_LINK.href}?service=${service.id}`;

  return (
    <main>
      <PageHeader
        crumbs={[{ label: SERVICE_PAGE.crumb, href: "/services" }, { label: service.name }]}
        label={SERVICE_PAGE.label}
        title={service.name}
        lead={service.description}
      />

      <section className="bg-bg">
        <div className="mx-auto flex max-w-content flex-col gap-5 px-gutter pt-2">
          <h2 className="m-0 text-[22px] leading-heading font-bold">{SERVICE_PAGE.beforeAfter}</h2>
          <BeforeAfter service={service} />
        </div>
      </section>

      <section className="mx-auto flex max-w-content flex-col gap-16 px-gutter py-section-y">
        <Offerings items={service.offerings} />
        {consults.length > 0 && <Consults items={consults} />}
        <Steps items={service.steps} />
        <Prices items={service.prices} note={service.priceNote} />
      </section>

      <section className="bg-bg">
        <div className="mx-auto flex max-w-content flex-col gap-8 px-gutter py-section-y">
          <h2 className="m-0 text-[28px] leading-heading font-bold">{SERVICE_PAGE.others}</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-5 sp:gap-2.5">
            {others.map((s) => (
              <ServiceLink key={s.id} service={s} />
            ))}
          </div>
        </div>
      </section>

      <CtaBand href={contactHref} />
    </main>
  );
}
