import Link from "next/link";
import { AccountingScreen } from "@/components/home/AccountingScreen";
import { ServiceLink } from "@/components/services/ServiceLink";
import { NewsRow } from "@/components/news/NewsRow";
import { Button } from "@/components/ui/Button";
import { CtaBand } from "@/components/ui/CtaBand";
import { CONTACT_LINK } from "@/content/site";
import { getServices } from "@/lib/content/services";
import { listNews } from "@/lib/news";

// トップページ（docs/design/canvas/Main.dc.html、Issue #124）。文言はキャンバスのとおり。サービスは #120 の文章データ、お知らせは #121 の取得層から読む
const NEWS_COUNT = 3;
const label = "m-0 font-en text-small font-medium tracking-[0.12em] text-ink";
const h2 = "m-0 text-[38px] leading-[1.4] font-bold sp:text-h2";

export default async function Home() {
  const news = (await listNews()).slice(0, NEWS_COUNT);
  return (
    <main>
      <section id="top" className="relative min-h-[720px] overflow-hidden bg-bg sp:min-h-0">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <AccountingScreen />
          {/* 画面イメージを薄く沈め、見出しを読みやすくする */}
          <div className="absolute inset-0 bg-[rgb(255_254_249/0.78)]" />
        </div>
        <div className="relative mx-auto flex max-w-content flex-wrap items-center gap-16 px-gutter pt-24 pb-28 sp:gap-8 sp:pt-12 sp:pb-14">
          <div className="flex max-w-[760px] min-w-0 flex-[1_1_520px] flex-col gap-7">
            <p className={label}>SELECAO INC.</p>
            <h1 className="m-0 text-[60px] leading-[1.3] font-bold tracking-[-0.01em] sp:text-display">
              ITの「困った」を、
              <br />
              直接聞いて、一緒に直す。
            </h1>
            <p className="m-0 max-w-[560px] text-[18px] text-ink-2 sp:text-body">
              AIの導入や業務の自動化、AIを安全に使うためのセキュリティ対策から、社内のIT、システム・Web開発まで。社長や現場の方から困っていることを直接伺い、チームの一員として、改善するところまで一緒に進めます。
            </p>
            <div className="flex flex-wrap gap-3">
              {/* スマホでは左右の余白をキャンバスの 28px にし、2つを1行に収める（Button の md は 32px） */}
              <Button href={CONTACT_LINK.href} className="sp:px-7">
                相談してみる
              </Button>
              <Button href="#service" variant="secondary" className="sp:px-7">
                サービスを見る
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section id="service" className="bg-bg">
        <div className="mx-auto flex max-w-content flex-col gap-12 px-gutter py-26 sp:gap-8">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="flex flex-col gap-3">
              <p className={label}>SERVICE</p>
              <h2 className={h2}>サービス</h2>
              <p className="m-0 max-w-[640px] text-ink-2">
                AIの導入や業務の自動化、AIを安全に使うためのセキュリティ対策から、社内のIT、システム・Web開発まで。ITまわりの困りごとを、まとめてご相談いただけます。
              </p>
            </div>
            <Button href="/services" variant="secondary">
              よくあるご相談を見る
            </Button>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-5 sp:grid-cols-1 sp:gap-2.5">
            {getServices().map((service) => (
              <ServiceLink key={service.id} service={service} />
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="news-heading" className="bg-bg">
        <div className="mx-auto flex max-w-content flex-wrap gap-x-20 gap-y-8 px-gutter py-26">
          <div className="flex min-w-0 flex-[1_1_260px] flex-col items-start gap-3">
            <p className={label}>NEWS</p>
            <h2 id="news-heading" className={h2}>
              お知らせ
            </h2>
            <Link href="/news" className="font-medium text-ink underline">
              一覧を見る →
            </Link>
          </div>
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3">
            {/* 0件の文面は一覧（#128）と同じ（2026-12-30 大野の決定、Issue #124） */}
            {news.length === 0 ? (
              <p className="m-0 text-ink-2">お知らせはまだありません</p>
            ) : (
              news.map((item) => <NewsRow key={item.slug} item={item} />)
            )}
          </div>
        </div>
      </section>

      <CtaBand />
    </main>
  );
}
