import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { BREADCRUMB } from "@/content/site";

type Crumb = { label: string; href?: string };

type Props = {
  /** トップより下の階層。最後が今のページ（href なし） */
  crumbs: readonly Crumb[];
  /** 英字のラベル（例: FAQ） */
  label: string;
  title: ReactNode;
  lead?: ReactNode;
};

// ページ見出し（各ページの先頭。例: docs/design/canvas/Faq.dc.html）。パンくず・英字ラベル・見出し・リード
export function PageHeader({ crumbs, label, title, lead }: Props) {
  const trail: readonly Crumb[] = [{ label: BREADCRUMB.top, href: "/" }, ...crumbs];
  return (
    <section className="bg-bg">
      <div className="mx-auto flex max-w-content flex-col gap-3.5 px-gutter pt-hero-y pb-16 sp:pb-hero-y">
        <nav aria-label={BREADCRUMB.label} className="text-caption text-sub">
          {trail.map((c, i) => (
            <Fragment key={`${i}-${c.label}`}>
              {i > 0 && (
                <span aria-hidden="true" className="mx-2">
                  ›
                </span>
              )}
              {c.href && i < trail.length - 1 ? (
                <Link href={c.href} className="text-sub underline">
                  {c.label}
                </Link>
              ) : (
                <span aria-current={i === trail.length - 1 ? "page" : undefined}>{c.label}</span>
              )}
            </Fragment>
          ))}
        </nav>
        <p className="m-0 font-en text-small font-medium tracking-[0.12em] text-ink">{label}</p>
        <h1 className="m-0 text-display font-bold">{title}</h1>
        {lead && <p className="m-0 max-w-[680px] text-lead text-ink-2">{lead}</p>}
      </div>
    </section>
  );
}
