import type { Block, RichText } from "@/lib/news";

type Group = { list: "ul" | "ol"; blocks: Block[] } | { list: null; block: Block };

/** 続いた箇条書き・番号付きの項目を1つのリストにまとめる */
function group(blocks: readonly Block[]): Group[] {
  const groups: Group[] = [];
  for (const block of blocks) {
    const list = block.type === "bulleted_list_item" ? "ul" : block.type === "numbered_list_item" ? "ol" : null;
    const last = groups.at(-1);
    if (list && last?.list === list) last.blocks.push(block);
    else groups.push(list ? { list, blocks: [block] } : { list: null, block });
  }
  return groups;
}

// 文字は React が必ずエスケープする（生 HTML は出さない）。href は取得層の safeHref で
// http・https・mailto に限ったものだけが来る（lib/news/convert.ts）。
function Text({ richText }: { richText: readonly RichText[] }) {
  return richText.map((r, i) => {
    const text = r.bold ? <strong>{r.text}</strong> : r.text;
    return r.href ? <a key={i} href={r.href} className="text-ink underline">{text}</a> : <span key={i}>{text}</span>;
  });
}

function Single({ block }: { block: Block }) {
  switch (block.type) {
    // ページの h1 は記事のタイトルなので、本文の見出し1・2は h2、見出し3は h3 にする
    case "heading_1":
    case "heading_2":
      return <h2 className="mt-3 mb-0 text-h3 leading-heading font-bold"><Text richText={block.richText} /></h2>;
    case "heading_3":
      return <h3 className="mt-2 mb-0 text-lead leading-heading font-bold"><Text richText={block.richText} /></h3>;
    default:
      return <p className="m-0"><Text richText={block.richText} /></p>;
  }
}

/**
 * お知らせの本文（docs/design/canvas/NewsDetail.dc.html）。
 * 長い URL など空白の無い英数字の列も折り返し、スマホで横にはみ出さないようにする（wrap-anywhere。PR #202 のレビュー）
 */
export function NewsBody({ blocks }: { blocks: readonly Block[] }) {
  return (
    <div className="flex min-w-0 flex-col gap-5 text-lead leading-[2] wrap-anywhere">
      {group(blocks).map((g, i) => {
        if (!g.list) return <Single key={i} block={g.block} />;
        const List = g.list;
        return (
          <List key={i} className={`m-0 flex flex-col gap-1 pl-6 ${List === "ul" ? "list-disc" : "list-decimal"}`}>
            {g.blocks.map((b, j) => <li key={j}><Text richText={b.richText} /></li>)}
          </List>
        );
      })}
    </div>
  );
}
