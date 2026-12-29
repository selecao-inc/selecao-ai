import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { Tag } from "@/components/ui/Tag";
import { listNews, type NewsItem } from "@/lib/news";
import { NewsBody } from "../NewsBody";

/**
 * 未知のスラッグも、外枠を先に送らず完成したページを待って返す（Partial Prefetching の既定では外枠を 200 で先に送り、
 * notFound が HTTP 404 にならない）。合格シナリオの「未知スラッグは HTTP 404」のため
 */
export const ensureStatic = "navigation";

/**
 * 公開中のお知らせを全件、ビルド時に静的生成する。後から公開された記事は初回のアクセスで生成して保存する（ISR）。
 * Cache Components では空配列を返すとビルドが失敗するため、0件のときは存在しないスラッグを1つ返す
 * （そのページは下の notFound で 404 になる）。
 */
export async function generateStaticParams() {
  const slugs = (await listNews()).map(({ slug }) => ({ slug }));
  return slugs.length > 0 ? slugs : [{ slug: "none" }];
}

/**
 * 1件と前後を返す。getNews(slug) は呼ぶたびに DB 全体を問い合わせるため、
 * "use cache" で1回の結果を使い回せる listNews から探す（Notion の回数制限への対策。#121 の申し送り）。
 * 一覧は新しい順なので、前（古い記事）は1つ後ろ、次（新しい記事）は1つ前。
 */
async function find(slug: string) {
  const items = await listNews();
  const i = items.findIndex((item) => item.slug === slug);
  if (i < 0) return null;
  return { item: items[i], prev: items[i + 1], next: items[i - 1] };
}

function Neighbor({ item, dir }: { item?: NewsItem; dir: "prev" | "next" }) {
  if (!item) return null;
  return (
    <Link href={`/news/${item.slug}`} className={`flex flex-[1_1_260px] flex-col gap-1 rounded-card border border-line px-6 py-4.5 text-ink no-underline ${dir === "next" ? "text-right" : ""}`}>
      <span className="text-caption text-sub">{dir === "prev" ? "← 前のお知らせ" : "次のお知らせ →"}</span>
      <span>{item.title}</span>
    </Link>
  );
}

// お知らせ詳細（docs/design/canvas/NewsDetail.dc.html）。params は Suspense の外で待つ。
// 未知のスラッグをストリーミングの前に notFound にして、HTTP 404 を返すため
export default async function NewsDetailPage({ params }: PageProps<"/news/[slug]">) {
  const found = await find((await params).slug);
  if (!found) notFound();
  const { item, prev, next } = found;
  return (
    // 記事のタイトル（h1・パンくず・前後）や本文に空白の無い長い英数字があっても、スマホで横にはみ出さないよう
    // 折り返す。overflow-wrap は子に引き継がれるので、共通の PageHeader を変えずに済む（PR #202 のレビュー）
    <main className="wrap-anywhere">
      <PageHeader crumbs={[{ label: "お知らせ", href: "/news" }, { label: item.title }]} label="NEWS" title={item.title} />
      <section className="mx-auto flex max-w-[800px] flex-col gap-8 px-gutter pt-6 pb-26 sp:pb-section-y">
        <div className="flex flex-wrap items-center gap-3">
          {/* TODO(#124): 日付の整形は #124 の部品に置き換える */}
          <time dateTime={item.date} className="font-en text-[15px] text-sub">{item.date.slice(0, 10).replaceAll("-", ".")}</time>
          <Tag>{item.category}</Tag>
        </div>
        <NewsBody blocks={item.blocks} />
        {(prev || next) && (
          <nav aria-label="前後のお知らせ" className="flex flex-wrap gap-3 border-t border-line pt-6">
            <Neighbor item={prev} dir="prev" />
            <Neighbor item={next} dir="next" />
          </nav>
        )}
        <div>
          <Link href="/news" className="inline-flex min-h-11 items-center justify-center rounded-pill border border-secondary-line bg-secondary px-5.5 font-medium text-ink no-underline sp:w-full">
            お知らせ一覧へ
          </Link>
        </div>
      </section>
    </main>
  );
}
