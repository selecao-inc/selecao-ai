import type { Metadata } from "next";
import { SITE } from "@/content/home";
import { PRIVACY } from "@/content/privacy";

export const metadata: Metadata = {
  title: `${PRIVACY.title} | ${SITE.company}`,
  description: PRIVACY.description,
};

const inner = "mx-auto max-w-[760px]";
const h2 = "m-0 text-[22px] leading-normal font-medium";

function Items({ items }: { items: readonly { term: string; desc: string }[] }) {
  return (
    <dl className="m-0 border-t border-line">
      {items.map((item) => (
        <div
          key={item.term}
          className="grid grid-cols-[160px_minmax(0,1fr)] gap-4 border-b border-line py-4 sp:grid-cols-1 sp:gap-1"
        >
          <dt className="font-medium">{item.term}</dt>
          <dd className="m-0 text-muted">{item.desc}</dd>
        </div>
      ))}
    </dl>
  );
}

// 別ページへは <a> で移動する（理由は components/GaTag.tsx）
export default function PrivacyPage() {
  const { external, operator, revision, back } = PRIVACY;
  return (
    <>
      <header className="flex h-16 items-center px-8 sp:px-4">
        <a href={SITE.home} aria-label={`${SITE.name} トップ`} className="flex items-baseline gap-2.5">
          <span className="text-[17px] font-bold tracking-[0.12em]">{SITE.name}</span>
          <span className="text-xs text-faint">{SITE.nameKana}</span>
        </a>
      </header>

      <main className="px-8 pt-12 pb-24 sp:px-4">
        <div className={`${inner} flex flex-col gap-12`}>
          <div className="flex flex-col gap-4">
            <h1 className="m-0 text-[34px] leading-normal font-medium sp:text-[26px]">{PRIVACY.title}</h1>
            <p className="m-0 text-[13px] text-dummy">{PRIVACY.draftNote}</p>
            <p className="m-0">{PRIVACY.lead}</p>
          </div>

          <section aria-labelledby="external-heading" className="flex flex-col gap-5">
            <h2 id="external-heading" className={h2}>
              {external.heading}
            </h2>
            <p className="m-0">{external.body}</p>
            <Items items={external.items} />
            <p className="m-0">{external.optOut}</p>
            <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5">
              {external.links.map((link) => (
                <li key={link.href}>
                  <a href={link.href} target="_blank" rel="noopener" className="underline">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="operator-heading" className="flex flex-col gap-5">
            <h2 id="operator-heading" className={h2}>
              {operator.heading}
            </h2>
            <Items items={operator.items} />
          </section>

          <section aria-labelledby="revision-heading" className="flex flex-col gap-5">
            <h2 id="revision-heading" className={h2}>
              {revision.heading}
            </h2>
            <p className="m-0">{revision.body}</p>
          </section>

          <a href={SITE.home} className="self-start border-b border-[#A3A3A3] text-sm text-muted">
            {back}
          </a>
        </div>
      </main>

      <footer className="px-8 pb-10 sp:px-4">
        <small className={`${inner} block text-xs text-faint`}>{SITE.copyright}</small>
      </footer>
    </>
  );
}
