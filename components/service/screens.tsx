import type { ReactNode } from "react";
import type { Service } from "@/lib/content/services";
import { anim, Avatar, Badge, Chat, Message, Note, Pulse, Side, Spinner, Table, Td, tint, TitleRow, Typing, Window } from "./screen-parts";

// 「ご依頼の前と後」の画面イメージ。サービスごとに「いま」「これから」の3枚ずつ。
// 文字は content/services.json の beforeAfter.*.items（1枚ごとの表示文字列。先頭 t[0] は項目名）を、並び順のとおりに差し込む。
// 画面の組み方と動きは docs/design/canvas/Service*.dc.html の .ds-ba__card のとおり。items の並びを変えたら、ここも直す
type T = readonly string[];
type Screen = (t: T) => ReactNode;

const dashedBox = "rounded-xl border border-dashed border-faint px-3 py-1.5 text-sub";
const yellowBox = "flex flex-col rounded-xl border border-secondary-line bg-secondary px-3 py-2";
const pill = "rounded-pill px-3.5 py-[5px] text-xs";
// Row number on the left of the spreadsheet
const rowNo = `w-[30px] border-r border-b border-line-2 ${tint.head} py-1.5 text-center text-[11px] text-faint`;

// ---------- AI導入・業務自動化・効率化 ----------

/** 表計算の画面（題名・メニュー・数式・行番号つきの表・シート） */
function Sheet({ live, t, fx, rows, tabs }: { live: boolean; t: T; fx: ReactNode; rows: ReactNode; tabs: T }) {
  return (
    <Window live={live} url={t[1]}>
      <TitleRow live={live} title={t[2]} meta={live ? <Pulse>{t[3]}</Pulse> : t[3]} border={false}>
        <div className="flex gap-3.5 text-xs text-sub">
          {t.slice(4, 10).map((x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
      </TitleRow>
      <div className="flex items-center gap-2.5 border-y border-line px-3.5 py-[5px] font-en text-xs text-sub">
        <span className="italic">{t[10]}</span>
        <span className="text-ink">{fx}</span>
      </div>
      <table className="w-full border-collapse text-[13px] tabular-nums sp:text-xs">
        <tbody>
          <tr>
            <td className={rowNo} />
            {t.slice(12, 15).map((x) => (
              <td key={x} className={`border-r border-b border-line-2 ${tint.head} px-2.5 py-1 text-center text-[11px] text-faint sp:px-1.5`}>
                {x}
              </td>
            ))}
          </tr>
          {rows}
        </tbody>
      </table>
      <div className={`flex gap-1 ${tint.head} px-2.5 py-1.5 text-xs`}>
        {tabs.map((x, i) => (
          <span key={x} className={`rounded-lg px-2.5 py-0.5 ${i === 0 ? "border border-line bg-bg" : "text-sub"}`}>
            {x}
          </span>
        ))}
      </div>
    </Window>
  );
}

/** 表計算の1行。cells は [行番号, A, B, C] */
function SheetRow({ cells, className = "", head = false }: { cells: readonly ReactNode[]; className?: string; head?: boolean }) {
  const [no, ...rest] = cells;
  const base = "border-r border-b border-line-2 px-2.5 py-1.5 sp:px-1.5";
  return (
    <tr className={className}>
      <td className={rowNo}>{no}</td>
      {rest.map((c, i) => (
        <td key={i} className={`${base} ${i === 0 ? "text-left" : "text-right"} ${head ? "font-medium text-sub" : ""}`}>
          {c}
        </td>
      ))}
    </tr>
  );
}

/** メールの画面（左にフォルダ） */
function Mail({ live, t, active, children, className = "" }: { live: boolean; t: T; active: number; children: ReactNode; className?: string }) {
  return (
    <Window live={live} url={t[1]}>
      <div className="flex">
        <Side items={t.slice(2, 5)} active={active} />
        <div className={`flex min-w-0 flex-1 flex-col px-4 py-3 text-[13px] ${className}`}>{children}</div>
      </div>
    </Window>
  );
}

const ai: Record<"before" | "after", Screen[]> = {
  before: [
    (t) => (
      <div className="flex flex-wrap items-center gap-2">
        <span className={dashedBox}>{t[1]}</span>
        <span className="text-sub">{t[2]}</span>
        <span className={dashedBox}>{t[3]}</span>
      </div>
    ),
    (t) => (
      <Sheet
        live={false}
        t={t}
        fx={<Typing text={t[11]} speed="slow" />}
        tabs={t.slice(38, 41)}
        rows={
          <>
            <SheetRow head cells={t.slice(15, 19)} />
            <SheetRow cells={t.slice(19, 23)} />
            <SheetRow cells={t.slice(23, 27)} />
            <tr>
              <td className={rowNo}>{t[27]}</td>
              <td className="border-r border-b border-line-2 px-2.5 py-1.5 text-left sp:px-1.5">{t[28]}</td>
              <td className="border-r border-b border-line-2 px-2.5 py-1.5 text-right outline-2 -outline-offset-2 outline-primary sp:px-1.5">
                <Typing text={t[29]} speed="slow" />
              </td>
              <td className="border-r border-b border-line-2 px-2.5 py-1.5 text-right text-faint sp:px-1.5">{t[30]}</td>
            </tr>
            <SheetRow cells={[t[31], t[32], <span key="b" className="text-faint">{t[33]}</span>, <span key="c" className="text-faint">{t[34]}</span>]} />
            <SheetRow cells={[t[35], <b key="a">{t[36]}</b>, <span key="b" className="text-faint">{t[37]}</span>, ""]} />
          </>
        }
      />
    ),
    (t) => (
      <Mail live={false} t={t} active={1} className="gap-1.5">
        <div className="flex gap-2.5 border-b border-line-2 py-1 text-xs">
          <span className="flex-[0_0_32px] text-sub">{t[5]}</span>
          <span>{t[6]}</span>
        </div>
        <div className="flex gap-2.5 border-b border-line-2 py-1 text-xs">
          <span className="flex-[0_0_32px] text-sub">{t[7]}</span>
          <span>{t[8]}</span>
        </div>
        <span className="pt-1 text-ink-2">
          {t[9]}
          <Typing text={t[10]} speed="slow" />
        </span>
        <div className="flex items-center gap-2">
          <span className={`${pill} border border-line text-sub`}>{t[11]}</span>
          <span className="text-xs text-faint">{t[12]}</span>
        </div>
      </Mail>
    ),
  ],
  after: [
    (t) => (
      <div className="grid grid-cols-2 gap-2 sp:grid-cols-1">
        <div className={yellowBox}>
          <span className="text-xs text-sub">{t[1]}</span>
          <span>{t[2]}</span>
        </div>
        <div className={yellowBox}>
          <span className="text-xs text-sub">{t[3]}</span>
          <span>
            <Typing text={t[4]} speed="type" />
          </span>
        </div>
      </div>
    ),
    (t) => (
      <Sheet
        live
        t={t}
        fx={t[11]}
        tabs={t.slice(39, 42)}
        rows={
          <>
            <SheetRow head cells={t.slice(15, 19)} />
            <SheetRow className={anim.in1} cells={t.slice(19, 23)} />
            <SheetRow className={anim.in2} cells={t.slice(23, 27)} />
            <SheetRow className={anim.in3} cells={t.slice(27, 31)} />
            <SheetRow className={anim.in4} cells={t.slice(31, 35)} />
            <SheetRow className={`bg-secondary font-bold ${anim.in5}`} cells={t.slice(35, 39)} />
          </>
        }
      />
    ),
    (t) => (
      <Mail live t={t} active={0} className={`gap-2 ${anim.in5}`}>
        <span className="text-small font-bold">{t[5]}</span>
        <div className="flex items-center gap-2 text-xs text-sub">
          <Avatar self>{t[6]}</Avatar>
          <span>{t[7]}</span>
          <span className="ml-auto">{t[8]}</span>
        </div>
        <span>
          {t[9]} <b>{t[10]}</b>
          {t[11]}
        </span>
        <ul className="m-0 list-disc pl-[18px] text-ink-2">
          <li>{t[12]}</li>
          <li>{t[13]}</li>
        </ul>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-[10px] border border-line px-3 py-1 text-xs">{t[14]}</span>
          <span className={`${pill} border border-secondary-line bg-secondary`}>{t[15]}</span>
        </div>
      </Mail>
    ),
  ],
};

// ---------- 社内システム対応 ----------

const it: Record<"before" | "after", Screen[]> = {
  before: [
    (t) => (
      <Window url={t[1]}>
        <Chat channels={t.slice(2, 5)}>
          <Message avatar={t[5]} name={t[6]} time={t[7]}>
            {t[8]}
          </Message>
          <Message avatar={t[9]} name={t[10]} time={t[11]}>
            <Typing text={t[12]} speed="slow" />
          </Message>
          <Note>{t[13]}</Note>
        </Chat>
      </Window>
    ),
    (t) => (
      <Window url={t[1]}>
        <TitleRow title={t[2]} meta={t[3]} />
        <Table>
          <tr>
            <Td head>{t[4]}</Td>
            <Td head>{t[5]}</Td>
            <Td head>{t[6]}</Td>
          </tr>
          <tr>
            <Td>{t[7]}</Td>
            <Td>{t[8]}</Td>
            <Td faint>{t[9]}</Td>
          </tr>
          <tr>
            <Td>{t[10]}</Td>
            <Td>{t[11]}</Td>
            <Td faint>{t[12]}</Td>
          </tr>
          <tr>
            <Td>{t[13]}</Td>
            <Td faint>{t[14]}</Td>
            <Td />
          </tr>
        </Table>
      </Window>
    ),
    (t) => (
      <Window url={t[1]}>
        <TitleRow title={t[2]} meta="" />
        <div className="flex flex-col gap-1.5 px-3.5 py-3 text-[13px]">
          {t.slice(3).map((x) => (
            <div key={x} className="flex items-center gap-2.5">
              <span className="size-[18px] flex-none rounded-[5px] border border-dashed border-faint" />
              <span className="text-sub">{x}</span>
            </div>
          ))}
        </div>
      </Window>
    ),
  ],
  after: [
    (t) => (
      <Window live url={t[1]}>
        <Chat channels={t.slice(2, 5)}>
          <Message avatar={t[5]} name={t[6]} time={t[7]}>
            {t[8]}
          </Message>
          <Message self avatar={t[9]} name={t[10]} time={t[11]} className={anim.in2}>
            {t[12]}
          </Message>
          <Note className={anim.in4}>{t[13]}</Note>
        </Chat>
      </Window>
    ),
    (t) => (
      <Window live url={t[1]}>
        <TitleRow live title={t[2]} meta={<Pulse>{t[3]}</Pulse>} />
        <Table>
          <tr>
            <Td head>{t[4]}</Td>
            <Td head>{t[5]}</Td>
            <Td head align="center">
              {t[6]}
            </Td>
          </tr>
          <tr>
            <Td>{t[7]}</Td>
            <Td>
              <Badge tone="line">{t[8]}</Badge>
            </Td>
            <Td align="center" weight="medium">
              {t[9]}
            </Td>
          </tr>
          <tr className={anim.in2}>
            <Td>{t[10]}</Td>
            <Td>
              <Badge tone="dashed">{t[11]}</Badge>
            </Td>
            <Td align="center" faint>
              {t[12]}
            </Td>
          </tr>
          <tr className={anim.in3}>
            <Td>{t[13]}</Td>
            <Td>
              <Badge tone="line">{t[14]}</Badge>
            </Td>
            <Td align="center" weight="medium">
              {t[15]}
            </Td>
          </tr>
        </Table>
      </Window>
    ),
    (t) => (
      <Window live url={t[1]}>
        <TitleRow live title={t[2]} meta={t[3]} />
        <div className="flex flex-col gap-1.5 px-3.5 py-3 text-[13px]">
          {[4, 6, 8, 10].map((i, n) => (
            <div key={i} className="flex items-center gap-2.5">
              <span
                className={`inline-flex size-[18px] flex-none items-center justify-center rounded-[5px] bg-primary text-[11px] text-on-primary ${[anim.in1, anim.in2, anim.in3, anim.in4][n]}`}
              >
                {t[i]}
              </span>
              <span>{t[i + 1]}</span>
            </div>
          ))}
        </div>
      </Window>
    ),
  ],
};

// ---------- システム・Web開発 ----------

/** スマホの画面（枠と上の切り欠き） */
function Phone({ live, children }: { live: boolean; children: ReactNode }) {
  return (
    <div className={`w-[190px] self-center rounded-[26px] border bg-bg p-2.5 ${live ? "border-primary" : "border-faint"}`}>
      <div className="mx-auto mb-2 h-[5px] w-[50px] rounded-[3px] bg-line" />
      <div className="overflow-hidden rounded-[14px] border border-line text-[11px]">{children}</div>
    </div>
  );
}

const web: Record<"before" | "after", Screen[]> = {
  before: [
    (t) => (
      <Window url={t[1]}>
        <div className="flex flex-col gap-2 px-3.5 py-3 text-xs">
          <div className="rounded-lg border border-dashed border-faint px-2.5 py-1 text-sub">{t[2]}</div>
          <div className="flex h-[60px] items-center justify-center rounded-lg border border-dashed border-faint text-faint">{t[3]}</div>
          <span className="text-sub">{t[4]}</span>
          <Spinner>{t[5]}</Spinner>
        </div>
      </Window>
    ),
    (t) => (
      <Phone live={false}>
        <div className="flex flex-col gap-1 p-2">
          <div className="overflow-hidden text-[7px] whitespace-nowrap text-sub">{t[1]}</div>
          <div className="h-[70px] rounded border border-dashed border-faint" />
          <div className="text-[7px] leading-[1.4] text-faint">{t[2]}</div>
          <span className="text-[10px] text-sub">{t[3]}</span>
        </div>
      </Phone>
    ),
    (t) => (
      <Window url={t[1]}>
        <TitleRow title={t[2]} meta={t[3]} />
        <Table>
          <tr>
            <Td head>{t[4]}</Td>
            <Td head>{t[5]}</Td>
          </tr>
          {[6, 8, 10].map((i) => (
            <tr key={i}>
              <Td>{t[i]}</Td>
              <Td faint>{t[i + 1]}</Td>
            </tr>
          ))}
        </Table>
      </Window>
    ),
  ],
  after: [
    (t) => (
      <Window live url={t[1]}>
        <TitleRow live title={t[2]} meta={t[3]} />
        <div className="flex flex-col gap-2 px-3.5 py-3 text-[13px]">
          <div className="rounded-[10px] border border-line px-2.5 py-1.5">{t[4]}</div>
          <div className="min-h-11 rounded-[10px] border border-line px-2.5 py-1.5 text-sub">
            <Typing text={t[5]} speed="type" />
          </div>
          <div className="flex gap-2">
            <span className={`${pill} bg-primary text-on-primary ${anim.in5}`}>{t[6]}</span>
            <span className={`${pill} border border-secondary-line bg-secondary`}>{t[7]}</span>
          </div>
        </div>
      </Window>
    ),
    (t) => (
      <Phone live>
        <div className="flex flex-col gap-2 p-2.5">
          <div className="text-xs font-bold">{t[1]}</div>
          <div className={`h-[54px] rounded-lg border border-secondary-line bg-secondary ${anim.in1}`} />
          <div className={`text-[11px] leading-normal ${anim.in2}`}>{t[2]}</div>
          <span className={`self-start rounded-pill bg-primary px-3 py-1 text-[10px] text-on-primary ${anim.in3}`}>{t[3]}</span>
        </div>
      </Phone>
    ),
    (t) => (
      <Window live url={t[1]}>
        <TitleRow live title={t[2]} meta={<Pulse>{t[3]}</Pulse>} />
        <Table>
          <tr>
            <Td head>{t[4]}</Td>
            <Td head>{t[5]}</Td>
            <Td head>{t[6]}</Td>
          </tr>
          <tr className={`bg-secondary ${anim.in2}`}>
            <Td>{t[7]}</Td>
            <Td>{t[8]}</Td>
            <Td>
              <Badge tone="yellow">{t[9]}</Badge>
            </Td>
          </tr>
          <tr>
            <Td>{t[10]}</Td>
            <Td>{t[11]}</Td>
            <Td>
              <Badge tone="line">{t[12]}</Badge>
            </Td>
          </tr>
          <tr>
            <Td>{t[13]}</Td>
            <Td>{t[14]}</Td>
            <Td>
              <Badge tone="dark">{t[15]}</Badge>
            </Td>
          </tr>
        </Table>
      </Window>
    ),
  ],
};

// ---------- セキュリティ顧問・相談 ----------

/** 札と文の並び（AI利用ルール・手順） */
function Lines({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-1.5 px-4 py-3 text-[13px]">{children}</div>;
}

const security: Record<"before" | "after", Screen[]> = {
  before: [
    (t) => (
      <Window url={t[1]}>
        <TitleRow title={t[2]} meta={t[3]} />
        <Table>
          <tr>
            <Td head>{t[4]}</Td>
            <Td head>{t[5]}</Td>
          </tr>
          <tr>
            <Td>{t[6]}</Td>
            <Td>{t[7]}</Td>
          </tr>
          <tr>
            <Td>{t[8]}</Td>
            <Td>{t[9]}</Td>
          </tr>
          <tr>
            <Td>{t[10]}</Td>
            <Td>
              <Typing text={t[11]} speed="slow" />
            </Td>
          </tr>
        </Table>
      </Window>
    ),
    (t) => (
      <Window url={t[1]}>
        <div className="flex flex-col gap-2.5 px-3.5 py-3 text-[13px]">
          <div className="max-w-[85%] self-end rounded-[14px] bg-muted px-3 py-2">
            <Typing text={t[2]} speed="slow" />
            <br />
            <span className="text-xs text-sub">{t[3]}</span>
          </div>
          <span className="text-xs text-sub">{t[4]}</span>
        </div>
      </Window>
    ),
    (t) => (
      <Window url={t[1]}>
        <Chat channels={t.slice(2, 5)}>
          <Message avatar={t[5]} name={t[6]} time={t[7]}>
            {t[8]}
            <Typing text={t[9]} speed="slow" />
          </Message>
          <Note>{t[10]}</Note>
        </Chat>
      </Window>
    ),
  ],
  after: [
    (t) => (
      <Window live url={t[1]}>
        <TitleRow live title={t[2]} meta={t[3]} />
        <Table>
          <tr>
            <Td head>{t[4]}</Td>
            <Td head>{t[5]}</Td>
            <Td head align="center">
              {t[6]}
            </Td>
          </tr>
          {[7, 10, 13].map((i, n) => (
            <tr key={i} className={[anim.in1, anim.in2, anim.in3][n]}>
              <Td>{t[i]}</Td>
              <Td>
                <Badge tone="line">{t[i + 1]}</Badge>
              </Td>
              <Td align="center" weight="medium">
                {t[i + 2]}
              </Td>
            </tr>
          ))}
        </Table>
      </Window>
    ),
    (t) => (
      <Window live url={t[1]}>
        <TitleRow live title={t[2]} meta={t[3]} />
        <Lines>
          {(["yellow", "dark", "line"] as const).map((tone, n) => (
            <div key={tone} className={`flex items-center gap-2 ${[anim.in1, anim.in2, anim.in3][n]}`}>
              <Badge tone={tone}>{t[4 + n * 2]}</Badge>
              <span>{t[5 + n * 2]}</span>
            </div>
          ))}
        </Lines>
      </Window>
    ),
    (t) => (
      <Window live url={t[1]}>
        <TitleRow live title={t[2]} meta={t[3]} />
        <Lines>
          {[4, 6, 8].map((i, n) => (
            <div key={i} className={`flex gap-2 ${[anim.in1, anim.in2, anim.in3][n]}`}>
              <b>{t[i]}</b>
              <span>{t[i + 1]}</span>
            </div>
          ))}
        </Lines>
      </Window>
    ),
  ],
};

// ---------- IT顧問・相談 ----------

const advisor: Record<"before" | "after", Screen[]> = {
  before: [
    (t) => (
      <Window url={t[1]}>
        <div className="flex gap-0.5 overflow-hidden border-b border-line bg-muted px-2 pt-1.5 text-[11px]">
          {t.slice(2, 7).map((x, i) => (
            <span key={x} className={`min-w-0 flex-[0_1_auto] truncate rounded-t-lg px-2.5 py-1 ${i === 0 ? "bg-bg" : "text-sub"}`}>
              {x}
            </span>
          ))}
        </div>
        <div className="flex flex-col gap-1.5 px-4 py-3 text-[13px]">
          <span className="font-medium">{t[7]}</span>
          <span className="text-sub">{t[8]}</span>
          <span className="text-sub">{t[9]}</span>
          <Spinner>{t[10]}</Spinner>
        </div>
      </Window>
    ),
    (t) => (
      <Window url={t[1]}>
        <Chat channels={t.slice(2, 5)}>
          <Message avatar={t[5]} name={t[6]} time={t[7]}>
            {t[8]}
          </Message>
          <Message avatar={t[9]} name={t[10]} time={t[11]}>
            {t[12]}
            <Typing text={t[13]} speed="slow" />
          </Message>
        </Chat>
      </Window>
    ),
    (t) => (
      <Window url={t[1]}>
        <TitleRow title={t[2]} meta={t[3]} />
        <Table>
          <tr>
            <Td head>{t[4]}</Td>
            <Td head align="right">
              {t[5]}
            </Td>
            <Td head align="center">
              {t[6]}
            </Td>
          </tr>
          {[7, 10, 13].map((i) => (
            <tr key={i}>
              <Td>{t[i]}</Td>
              <Td align="right">{t[i + 1]}</Td>
              <Td align="center" faint>
                {t[i + 2]}
              </Td>
            </tr>
          ))}
        </Table>
      </Window>
    ),
  ],
  after: [
    (t) => (
      <Window live url={t[1]}>
        <TitleRow live title={t[2]} meta={t[3]} />
        <Table>
          <tr>
            <Td head />
            <Td head align="center">
              {t[4]}
            </Td>
            <Td head align="center">
              {t[5]}
            </Td>
            <Td head align="center">
              {t[6]}
            </Td>
          </tr>
          <tr>
            <Td>{t[7]}</Td>
            <Td align="center">{t[8]}</Td>
            <Td align="center">{t[9]}</Td>
            <Td align="center">{t[10]}</Td>
          </tr>
          <tr>
            <Td>{t[11]}</Td>
            <Td align="center" weight="medium">
              {t[12]}
            </Td>
            <Td align="center" weight="medium">
              {t[13]}
            </Td>
            <Td align="center" faint>
              {t[14]}
            </Td>
          </tr>
          <tr className={`bg-secondary ${anim.in3}`}>
            <Td weight="bold">{t[15]}</Td>
            <Td align="center" />
            <Td align="center" weight="bold">
              {t[16]}
            </Td>
            <Td align="center" />
          </tr>
        </Table>
      </Window>
    ),
    (t) => (
      <Window live url={t[1]}>
        <Chat channels={t.slice(2, 5)}>
          <Message avatar={t[5]} name={t[6]} time={t[7]}>
            {t[8]}
          </Message>
          <Message self avatar={t[9]} name={t[10]} time={t[11]} className={anim.in2}>
            {t[12]}
          </Message>
          <Note className={anim.in4}>{t[13]}</Note>
        </Chat>
      </Window>
    ),
    (t) => (
      <Window live url={t[1]}>
        <TitleRow live title={t[2]} meta={t[3]} />
        <Table>
          <tr>
            <Td head>{t[4]}</Td>
            <Td head align="right">
              {t[5]}
            </Td>
            <Td head align="center">
              {t[6]}
            </Td>
          </tr>
          <tr>
            <Td>{t[7]}</Td>
            <Td align="right">{t[8]}</Td>
            <Td align="center">
              <span className={`inline-block ${anim.in1}`}>
                <Badge tone="line">{t[9]}</Badge>
              </span>
            </Td>
          </tr>
          <tr>
            <Td>{t[10]}</Td>
            <Td align="right">{t[11]}</Td>
            <Td align="center">
              <span className={`inline-block ${anim.in2}`}>
                <Badge tone="dark">{t[12]}</Badge>
              </span>
            </Td>
          </tr>
          <tr className={`bg-secondary ${anim.in3}`}>
            <Td weight="bold">{t[13]}</Td>
            <Td align="right" weight="bold">
              {t[14]}
            </Td>
            <Td align="center" />
          </tr>
        </Table>
      </Window>
    ),
  ],
};

// ---------- 開発チームへの参画 ----------

type Task = { text: string; owner?: string; className?: string };

/** タスクボード（3列） */
function Board({ columns }: { columns: readonly { title: string; tasks: readonly Task[] }[] }) {
  return (
    <div className={`grid grid-cols-3 gap-2 ${tint.side} p-3 text-xs sp:gap-1 sp:p-2 sp:text-[11px]`}>
      {columns.map((col) => (
        <div key={col.title} className="flex min-w-0 flex-col gap-1.5">
          <span className="font-medium text-sub">{col.title}</span>
          {col.tasks.map((task) => (
            <div
              key={task.text}
              className={`flex items-center gap-1.5 rounded-[10px] bg-bg px-2 py-[7px] ${task.owner ? "border border-line" : "border border-dashed border-faint"} ${task.className ?? ""}`}
            >
              <span className={`min-w-0 flex-1 ${task.owner ? "" : "text-sub"}`}>{task.text}</span>
              {task.owner && <Avatar self>{task.owner}</Avatar>}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

const team: Record<"before" | "after", Screen[]> = {
  before: [
    (t) => (
      <Window url={t[1]}>
        <Board
          columns={[
            { title: t[2], tasks: t.slice(3, 7).map((text) => ({ text })) },
            { title: t[7], tasks: [{ text: t[8], owner: t[9] }] },
            { title: t[10], tasks: [] },
          ]}
        />
      </Window>
    ),
    (t) => (
      <Window url={t[1]}>
        <TitleRow title={t[2]} meta={t[3]} />
        <Table>
          <tr>
            <Td head>{t[4]}</Td>
            <Td head>{t[5]}</Td>
          </tr>
          <tr>
            <Td>{t[6]}</Td>
            <Td faint>{t[7]}</Td>
          </tr>
          <tr>
            <Td>{t[8]}</Td>
            <Td faint>{t[9]}</Td>
          </tr>
          <tr>
            <Td>{t[10]}</Td>
            <Td>
              <Spinner>{t[11]}</Spinner>
            </Td>
          </tr>
        </Table>
      </Window>
    ),
    (t) => (
      <Window url={t[1]}>
        <Chat channels={t.slice(2, 5)}>
          <Message avatar={t[5]} name={t[6]} time={t[7]}>
            {t[8]}
            <Typing text={t[9]} speed="slow" />
          </Message>
          <Note>{t[10]}</Note>
        </Chat>
      </Window>
    ),
  ],
  after: [
    (t) => (
      <Window live url={t[1]}>
        <Board
          columns={[
            { title: t[2], tasks: [{ text: t[3] }] },
            {
              title: t[4],
              tasks: [
                { text: t[5], owner: t[6], className: anim.in1 },
                { text: t[7], owner: t[8] },
              ],
            },
            {
              title: t[9],
              tasks: [
                { text: t[10], owner: t[11], className: anim.in2 },
                { text: t[12], owner: t[13], className: anim.in3 },
              ],
            },
          ]}
        />
      </Window>
    ),
    (t) => (
      <Window live url={t[1]}>
        <TitleRow live title={t[2]} meta={t[3]} />
        <Table>
          <tr>
            <Td head>{t[4]}</Td>
            <Td head>{t[5]}</Td>
          </tr>
          <tr>
            <Td>{t[6]}</Td>
            <Td>
              <span className={`inline-block ${anim.in1}`}>
                <Badge tone="dark">{t[7]}</Badge>
              </span>
            </Td>
          </tr>
          <tr>
            <Td>{t[8]}</Td>
            <Td>
              <span className={`inline-block ${anim.in2}`}>
                <Badge tone="dark">{t[9]}</Badge>
              </span>
            </Td>
          </tr>
          <tr>
            <Td>{t[10]}</Td>
            <Td>
              <span className={`inline-block ${anim.pulse}`}>
                <Badge tone="yellow">{t[11]}</Badge>
              </span>
            </Td>
          </tr>
        </Table>
      </Window>
    ),
    (t) => (
      <Window live url={t[1]}>
        <Chat channels={t.slice(2, 5)}>
          <Message self avatar={t[5]} name={t[6]} time={t[7]} className={anim.in1}>
            {t[8]}
          </Message>
          <Message avatar={t[9]} name={t[10]} time={t[11]} className={anim.in3}>
            {t[12]}
          </Message>
        </Chat>
      </Window>
    ),
  ],
};

export const SCREENS: Record<Service["id"], Record<"before" | "after", Screen[]>> = { ai, it, web, security, advisor, team };
