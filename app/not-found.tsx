import Link from "next/link";
import { Button } from "@/components/ui/Button";

const links = [["/services", "サービス一覧"], ["/faq", "よくある質問"], ["/company", "会社概要"], ["/news", "お知らせ"]] as const;

export default function NotFound() {
  return <main className="mx-auto flex max-w-[880px] flex-col gap-6 px-gutter py-30 sp:pt-12 sp:pb-14 sp:gap-5">
    <p className="m-0 font-en text-[96px] leading-none font-bold tracking-[-0.02em] sp:text-[64px]">404</p>
    <h1 className="m-0 text-[34px] leading-heading font-bold sp:text-display">ページが見つかりませんでした</h1>
    <p className="m-0 text-ink-2">お探しのページは、移動したか削除された可能性があります。URLに間違いがないかご確認ください。</p>
    <div className="flex flex-wrap gap-3"><Button href="/">トップへ戻る</Button><Button href="/contact" variant="secondary">お問い合わせ</Button></div>
    <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-2.5 sp:grid-cols-2 sp:gap-2 sp:mt-1">
      {links.map(([href, label]) => <Link key={href} href={href} className="flex items-center justify-between gap-2 rounded-card border border-line px-5.5 py-4 text-ink no-underline sp:px-4 sp:py-3.5">{label}<span aria-hidden="true">→</span></Link>)}
    </div>
  </main>;
}
