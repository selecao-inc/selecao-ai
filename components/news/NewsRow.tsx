import { Card } from "@/components/ui/Card";
import { Tag } from "@/components/ui/Tag";
import type { NewsItem } from "@/lib/news";
import { formatNewsDate } from "@/lib/news/date";

/**
 * お知らせの1行（docs/design/canvas/News.dc.html・Main.dc.html）。日付・カテゴリ・タイトルを並べ、詳細 /news/<slug> へ移る。
 * トップ（#124）と一覧（#128）で使う。幅が狭いと日付とカテゴリの下にタイトルが回る。
 */
export function NewsRow({ item }: { item: Pick<NewsItem, "slug" | "title" | "date" | "category"> }) {
  return (
    <Card href={`/news/${item.slug}`} className="py-5.5">
      {/* Card は縦並びなので、横並びと折り返しは内側で組む */}
      <div className="flex flex-wrap items-baseline gap-x-7 gap-y-1.5">
        <time dateTime={item.date} className="min-w-[130px] flex-none font-en text-[15px] text-sub">
          {formatNewsDate(item.date)}
        </time>
        <Tag>{item.category}</Tag>
        <span className="min-w-0 flex-[1_1_320px]">{item.title}</span>
      </div>
    </Card>
  );
}
