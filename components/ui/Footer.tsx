import Link from "next/link";
import { COMPANY_NAME, CONTACT_LINK, COPYRIGHT, FOOTER, PRIVACY_LINK, SERVICE_LINKS } from "@/content/site";

const LINK = "text-ink-2 no-underline sp:flex sp:min-h-11 sp:items-center sp:leading-normal";
const HEAD = "font-medium text-ink sp:mb-1";

/**
 * フッター（docs/design/canvas/Footer.dc.html）。PC は4列。
 * スマホは社名の下に、サービス（2列）→ 会社・お問い合わせ（横並び）。リンクは押せる高さ 44px
 */
export function Footer() {
  return (
    <footer className="bg-bg text-ink-2">
      <div className="mx-auto flex max-w-content flex-col gap-9 px-gutter pt-14 pb-10 text-small sp:gap-7 sp:pt-10">
        <div className="grid grid-cols-4 items-start gap-x-12 gap-y-8 sp:grid-cols-2 sp:gap-x-5 sp:gap-y-7">
          <Link href="/" className="text-lg font-bold text-ink no-underline sp:col-span-full">
            {COMPANY_NAME}
          </Link>
          <nav
            aria-label={FOOTER.services}
            className="flex flex-col gap-2.5 sp:col-span-full sp:grid sp:grid-cols-2 sp:gap-x-5 sp:gap-y-0"
          >
            <span className={`${HEAD} sp:col-span-full`}>{FOOTER.services}</span>
            {SERVICE_LINKS.map((s) => (
              <Link key={s.href} href={s.href} className={LINK}>
                {s.label}
              </Link>
            ))}
          </nav>
          <nav aria-label={FOOTER.company} className="flex flex-col gap-2.5 sp:gap-0">
            <span className={HEAD}>{FOOTER.company}</span>
            {FOOTER.companyLinks.map((l) => (
              <Link key={l.href} href={l.href} className={LINK}>
                {l.label}
              </Link>
            ))}
          </nav>
          <nav aria-label={FOOTER.contact} className="flex flex-col gap-2.5 sp:gap-0">
            <span className={HEAD}>{FOOTER.contact}</span>
            {[CONTACT_LINK, PRIVACY_LINK].map((l) => (
              <Link key={l.href} href={l.href} className={LINK}>
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <small className="text-small text-sub">{COPYRIGHT}</small>
      </div>
    </footer>
  );
}
