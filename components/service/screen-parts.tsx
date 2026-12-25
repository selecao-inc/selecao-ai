import type { CSSProperties, ReactNode } from "react";
import m from "./screen.module.css";

// 「ご依頼の前と後」の画面イメージの部品。元は docs/design/canvas/Service*.dc.html の .ds-ba__card の中身。
// live は「これから」側（信号の色・濃いアイコン）

/** トークン表に無い、画面イメージ専用の色（キャンバスの値）。色コードはこのファイルにだけ書く */
export const tint = {
  side: "bg-[#FAFAF7]", // 左の一覧・ボードの地
  head: "bg-[#F7F6F1]", // 表の見出し・行番号・シート
  dots: ["bg-[#E8A69B]", "bg-[#E9CF8A]", "bg-[#A7C99A]"], // 「これから」の信号
} as const;

/** 現れる順（in1→in5）と、全体の点滅（pulse） */
export const anim = { in1: m.in1, in2: m.in2, in3: m.in3, in4: m.in4, in5: m.in5, pulse: m.pulse } as const;

type Kids = { children?: ReactNode };

/** ブラウザ風の枠（信号・URL） */
export function Window({ live = false, url, children }: Kids & { live?: boolean; url: string }) {
  const dots = live ? tint.dots : ["bg-line", "bg-line", "bg-line"];
  return (
    <div className="overflow-hidden rounded-[14px] border border-line bg-bg">
      <div className="flex items-center gap-3 border-b border-line bg-muted px-3 py-2">
        <span className="flex flex-none gap-[5px]">
          {dots.map((c, i) => (
            <span key={i} className={`size-[9px] rounded-full ${c}`} />
          ))}
        </span>
        <span className="min-w-0 flex-1 truncate rounded-pill border border-line bg-bg px-3 py-0.5 text-xs text-sub">{url}</span>
      </div>
      {children}
    </div>
  );
}

/** 画面の見出し行（アイコン・題名・右端の補足） */
export function TitleRow({ live = false, title, meta, border = true, children }: Kids & { live?: boolean; title: string; meta?: ReactNode; border?: boolean }) {
  return (
    <div className={`flex flex-col gap-1 px-3.5 ${border ? "border-b border-line py-2.5" : "pt-2.5 pb-2"}`}>
      <div className="flex items-center gap-2">
        <span className={`inline-flex size-4 rounded-[4px] ${live ? "bg-primary" : "bg-faint"}`} />
        <span className="font-medium">{title}</span>
        {meta !== undefined && <span className="ml-auto text-xs text-sub">{meta}</span>}
      </div>
      {children}
    </div>
  );
}

/** 点滅する丸つきの表示（同期中など） */
export function Pulse({ children }: Kids) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`size-[7px] rounded-full bg-primary ${m.pulse}`} />
      {children}
    </span>
  );
}

/** 回る丸つきの表示（返事待ちなど） */
export function Spinner({ children }: Kids) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sub">
      <span className={`size-2.5 rounded-full border-2 border-line border-t-sub ${m.spin}`} />
      {children}
    </span>
  );
}

// 文字の幅（em）。キャンバスと同じく、半角は 0.62em、全角は 1em で数える
function widthEm(text: string) {
  let w = 0;
  for (const ch of text) w += ch.charCodeAt(0) < 0x80 ? 0.62 : 1;
  return `${w.toFixed(2)}em`;
}

/** 入力中の文字。type は速く打って消える、slow はゆっくり打ち続ける */
export function Typing({ text, speed }: { text: string; speed: "type" | "slow" }) {
  return (
    <span className={m.caret}>
      <span className={`${m.typing} ${m[speed]}`} style={{ "--w": widthEm(text) } as CSSProperties}>
        {text}
      </span>
    </span>
  );
}

/** 丸い札（状態など） */
export function Badge({ tone, children }: Kids & { tone: "line" | "dashed" | "yellow" | "dark" }) {
  const TONE = {
    line: "border border-line",
    dashed: "border border-dashed border-faint text-sub",
    yellow: "border border-secondary-line bg-secondary",
    dark: "bg-primary text-on-primary",
  } as const;
  return <span className={`inline-block rounded-pill px-2.5 py-px text-xs ${TONE[tone]}`}>{children}</span>;
}

/** 表（帳票・一覧） */
export function Table({ children }: Kids) {
  return (
    <table className="w-full border-collapse text-[13px] tabular-nums sp:text-xs">
      <tbody>{children}</tbody>
    </table>
  );
}

type CellProps = Kids & { head?: boolean; align?: "left" | "center" | "right"; faint?: boolean; weight?: "medium" | "bold" };

/** 表のセル。head は見出し行 */
export function Td({ head = false, align = "left", faint = false, weight, children }: CellProps) {
  const ALIGN = { left: "text-left", center: "text-center", right: "text-right" } as const;
  const tone = head ? `${tint.head} font-medium text-sub` : faint ? "text-faint" : "";
  const bold = weight === "bold" ? "font-bold" : weight === "medium" ? "font-medium" : "";
  return <td className={`border-b border-line-2 px-2.5 py-[7px] sp:px-1.5 ${ALIGN[align]} ${tone} ${bold}`}>{children}</td>;
}

/** 左の一覧（チャンネル・メールのフォルダ）。スマホでは隠す */
export function Side({ items, active }: { items: readonly string[]; active: number }) {
  return (
    <div className={`flex flex-[0_0_104px] flex-col gap-1 border-r border-line ${tint.side} px-2 py-2.5 text-xs sp:hidden`}>
      {items.map((item, i) => (
        <span key={item} className={`rounded-lg px-2 py-1 ${i === active ? "bg-secondary font-medium" : "text-sub"}`}>
          {item}
        </span>
      ))}
    </div>
  );
}

/** 丸いアイコン（名前の1文字）。self はセレソン側 */
export function Avatar({ self = false, children }: Kids & { self?: boolean }) {
  return (
    <span
      className={`inline-flex size-[26px] flex-none items-center justify-center rounded-full text-[11px] ${self ? "bg-primary text-on-primary" : "border border-line text-sub"}`}
    >
      {children}
    </span>
  );
}

/** チャット画面（左にチャンネル、右に発言） */
export function Chat({ channels, children }: Kids & { channels: readonly string[] }) {
  return (
    <div className="flex">
      <Side items={channels} active={1} />
      <div className="flex min-w-0 flex-1 flex-col gap-3 px-3.5 py-3 text-[13px]">{children}</div>
    </div>
  );
}

/** チャットの発言 */
export function Message({ avatar, self = false, name, time, className = "", children }: Kids & { avatar: string; self?: boolean; name: string; time: string; className?: string }) {
  return (
    <div className={`flex gap-2.5 ${className}`}>
      <Avatar self={self}>{avatar}</Avatar>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-xs text-sub">
          <b className="text-ink">{name}</b> {time}
        </span>
        <span>{children}</span>
      </div>
    </div>
  );
}

/** チャットの最後の小さな補足（既読・解決済みなど） */
export function Note({ className = "", children }: Kids & { className?: string }) {
  return <div className={`text-xs text-faint ${className}`}>{children}</div>;
}
