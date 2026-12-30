import "./hero.css";

/* 画面イメージだけで使う色。サイトの部品には使わないので、テーマ変数にせずここに置く（値は Main.dc.html のとおり） */
const C = {
  side: "bg-[#FBFAF7]", // 左の一覧の地
  pick: "bg-[#FBF1CC]", // 選択中のメニュー・「自動で発行済み」
  dot: "bg-[#C9C7BC]", // 窓の丸
  edge: "border-[#C9C7BC]", // 枠だけのボタン
  bar: "bg-[#E7E5DC]", // 請求書の行
  row: "border-[#EEECE4]", // 仕訳帳の行の区切り
} as const;

const MENU = ["ホーム", "取引", "帳票", "仕訳帳", "レポート", "設定"];
const JOURNAL = [
  { date: "12/21", entry: "売掛金 / 売上高", amount: "330,000", fx: "home-fx-d" },
  { date: "12/21", entry: "通信費 / 普通預金", amount: "8,800", fx: "home-fx-e" },
  { date: "12/22", entry: "外注費 / 未払金", amount: "120,000", fx: "home-fx-e" },
];
const TOTALS = [
  { label: "12月 売上", amount: "1,280,000" },
  { label: "12月 費用", amount: "742,000" },
  { label: "12月 利益", amount: "538,000" },
];

/* 金額は折り返さず、欄が狭くても切れないように縮めない */
const amount = "font-en whitespace-nowrap";
const journalRow = "grid grid-cols-[48px_minmax(0,1fr)_auto] gap-2.5 py-1.5";

/**
 * トップの背景に流れる会計ソフトの画面（飾り。読み上げない）。
 * スマホ（760px 以下）では出さない（Issue #124 のコメント）。
 * キャンバスどおり左の一覧を出すと幅 1063px 以下で金額が欄からはみ出すため、余裕を見て 1120px 未満では左の一覧を隠す
 * （Issue #124「金額が切れないこと」。一覧を隠せば 761px でも収まることを測った）。
 */
export function AccountingScreen() {
  return (
    <div
      className="absolute top-16 left-[max(38%,160px)] flex h-[600px] w-[min(980px,calc(100%-max(38%,160px)-40px))] flex-col overflow-hidden rounded-[22px] border border-line bg-bg text-caption leading-[1.6] shadow-[0_24px_60px_rgb(22_23_15/0.1)] max-[1120px]:[--cursor-shift:168px] sp:hidden"
    >
      <div className="flex h-10 flex-none items-center gap-2 border-b border-line px-4">
        <span className={`size-2.5 rounded-full ${C.dot}`} />
        <span className={`size-2.5 rounded-full ${C.dot}`} />
        <span className={`size-2.5 rounded-full ${C.dot}`} />
        <span className="ml-3 font-bold">会計ソフト</span>
        <span className="ml-auto text-sub">株式会社サンプル ／ 2026年12月</span>
      </div>
      <div className="flex min-h-0 flex-auto">
        <div className={`flex w-[168px] flex-none flex-col gap-1 border-r border-line px-3 py-4 text-ink-2 max-[1120px]:hidden ${C.side}`}>
          {MENU.map((m) => (
            <span key={m} className={`rounded-[10px] px-2.5 py-1.5 ${m === "取引" ? `${C.pick} font-medium text-ink` : ""}`}>
              {m}
            </span>
          ))}
        </div>
        <div className="flex min-w-0 flex-auto flex-col gap-4 px-6 py-[18px]">
          <div className="flex gap-2.5">
            <span className="inline-flex h-[34px] items-center rounded-xl bg-secondary px-3.5 font-medium">請求書を作成</span>
            <span className={`inline-flex h-[34px] items-center rounded-xl border px-3.5 ${C.edge}`}>仕訳を登録</span>
            <span className={`inline-flex h-[34px] items-center rounded-xl border px-3.5 ${C.edge}`}>シートへ配信</span>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-4">
            <div className="flex flex-col gap-2.5 rounded-2xl border border-line px-[18px] py-4">
              <div className="flex items-center justify-between">
                <span className="text-small font-bold">請求書</span>
                <span className="font-en text-xs text-sub">No.0128</span>
              </div>
              <div className={`h-2 w-[70%] rounded ${C.bar} home-fx-bar`} />
              <div className={`h-2 w-[90%] rounded ${C.bar} home-fx-bar`} />
              <div className="flex items-center justify-between gap-2 border-t border-line pt-2 home-fx-b">
                <span className="text-sub">ご請求金額</span>
                <span className={`${amount} text-base font-bold`}>¥330,000</span>
              </div>
              <span className={`self-start rounded-pill px-2.5 text-xs font-medium ${C.pick} home-fx-c`}>自動で発行済み</span>
            </div>
            <div className="flex flex-col gap-1 rounded-2xl border border-line px-[18px] py-4">
              <span className="text-small font-bold">仕訳帳</span>
              <div className={`${journalRow} border-b border-line text-sub`}>
                <span>日付</span>
                <span>借方 / 貸方</span>
                <span>金額</span>
              </div>
              {JOURNAL.map((j, i) => (
                <div key={j.entry} className={`${journalRow} ${i < JOURNAL.length - 1 ? `border-b ${C.row}` : ""} ${j.fx}`}>
                  <span className="text-sub">{j.date}</span>
                  <span>{j.entry}</span>
                  <span className={amount}>{j.amount}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {TOTALS.map((t) => (
              <div key={t.label} className="rounded-2xl border border-line px-[18px] py-3.5">
                <span className="text-sub">{t.label}</span>
                <div className={`${amount} text-xl font-bold home-fx-f`}>{t.amount}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <span className="absolute right-6 bottom-6 flex items-center gap-1.5 rounded-2xl bg-primary px-4 py-2.5 font-medium text-on-primary home-fx-g">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12l5 5 9-10" />
        </svg>
        月次サマリーをシートに配信しました
      </span>
      <svg width="22" height="22" viewBox="0 0 24 24" className="absolute top-0 left-0 home-fx-cursor">
        <path d="M4 3l15 8-6.5 1.6L9.6 19z" className="fill-primary stroke-bg" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
