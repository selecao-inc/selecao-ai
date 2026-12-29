import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { CtaBand } from "@/components/ui/CtaBand";
import { Tag } from "@/components/ui/Tag";
import { listNews, type NewsItem } from "@/lib/news";
import { pageHref, paginate } from "./paging";

// TODO(#124): 1行の部品と日付の整形は #124 が components/news/NewsRow.tsx に作る（2026-12-29 main の連絡）。
// #124 のマージ後に main を取り込み、この仮の行を NewsRow に置き換える。
function Row({ item }: { item: NewsItem }) {
  return (
    <Link href={`/news/${item.slug}`} className="flex flex-wrap items-baseline gap-x-7 gap-y-1.5 rounded-card border border-line px-7 py-5.5 text-ink no-underline sp:gap-x-12 sp:py-5">
      <time dateTime={item.date} className="min-w-[130px] flex-none font-en text-[15px] text-sub sp:min-w-0">{item.date.slice(0, 10).replaceAll("-", ".")}</time>
      <span className="flex-none"><Tag>{item.category}</Tag></span>
      <span className="min-w-0 flex-[1_1_320px]">{item.title}</span>
    </Link>
  );
}

const pill = "inline-flex h-11 min-w-11 items-center justify-center rounded-pill font-en font-medium";

function Pager({ page, total }: { page: number; total: number }) {
  if (total <= 1) return null;
  return (
    <nav aria-label="お知らせのページ送り" className="mt-10 flex flex-wrap items-center justify-center gap-2">
      {Array.from({ length: total }, (_, i) => i + 1).map((n) =>
        n === page ? (
          <span key={n} aria-current="page" className={`${pill} bg-primary text-on-primary`}>{n}</span>
        ) : (
          <Link key={n} href={pageHref(n)} className={`${pill} border border-line text-ink no-underline`}>{n}</Link>
        ),
      )}
      {page < total && (
        <Link href={pageHref(page + 1)} className="inline-flex min-h-11 items-center justify-center rounded-pill border border-line px-5 font-medium text-ink no-underline">
          次へ<span aria-hidden="true" className="ml-1.5">→</span>
        </Link>
      )}
    </nav>
  );
}

export const instant = false;

// お知らせ一覧（docs/design/canvas/News.dc.html）。お知らせのデータは listNews の "use cache" で1時間保つ
export default async function NewsPage({ searchParams }: PageProps<"/news">) {
  const current = paginate(await listNews(), (await searchParams).page);
  // 範囲外・不正な ?page= は 404 の画面にする（未確定の仕様。PR に推奨案として記録）
  if (!current) notFound();
  return (
    // タイトルに空白の無い長い英数字があっても、スマホで横にはみ出さないよう折り返す（詳細ページと同じ）
    <main className="wrap-anywhere">
      <PageHeader crumbs={[{ label: "お知らせ" }]} label="NEWS" title="お知らせ" lead="株式会社セレソンからのお知らせです。" />
      <section className="mx-auto max-w-content px-gutter pt-hero-y pb-26 sp:pt-4 sp:pb-section-y">
        {current.items.length === 0 ? (
          <p className="m-0 text-ink-2">お知らせはまだありません</p>
        ) : (
          <>
            <div className="flex flex-col gap-3">
              {current.items.map((item) => <Row key={item.slug} item={item} />)}
            </div>
            <Pager page={current.page} total={current.total} />
          </>
        )}
      </section>
      <CtaBand />
    </main>
  );
}
