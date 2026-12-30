"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { SCROLLER } from "@/content/site";

type Props = {
  /** 右上に ← → を重ねる見出し（h2 など） */
  heading: ReactNode;
  /** スマホで見出しの右に矢印分の余白を確保する。比較の題名はラベルの下に置くため false にする */
  reserveArrowSpace?: boolean;
  /** スマホで、高さを表示中の1件に合わせる（data-fit） */
  fit?: boolean;
  /** PC での並べ方（例: grid grid-cols-3 gap-4）。スマホでは1件ずつの横スクロールに変わる */
  className?: string;
  children: ReactNode;
};

// 端の判定の余裕。小数の scrollLeft で端に届かない分を吸収する
const EDGE = 2;
// トラックの上下の内側の余白（pt-0.5 + pb-2.5）。高さ合わせで足す
const TRACK_PAD_Y = 12;

function currentIndex(track: HTMLElement) {
  const items = track.children as HTMLCollectionOf<HTMLElement>;
  const step = items.length > 1 ? items[1].offsetLeft - items[0].offsetLeft : 0;
  if (step <= 0) return 0;
  return Math.max(0, Math.min(items.length - 1, Math.round(track.scrollLeft / step)));
}

/**
 * 横スクロール（.ds-scroller）。PC は className のとおり並べ、矢印は出さない。
 * スマホ（760px 以下）は1件ずつ横スワイプ（幅86%・スナップ）＋右上の ← →。端の矢印は押せない色にする。
 * 参考実装は docs/design/canvas/ServiceAi.dc.html の componentDidMount。
 */
export function Scroller({ heading, reserveArrowSpace = true, fit = false, className = "", children }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const sp = window.matchMedia("(max-width: 760px)");
    let frame = 0;
    const update = () => {
      frame = 0;
      setAtStart(track.scrollLeft <= EDGE);
      setAtEnd(track.scrollLeft + track.clientWidth >= track.scrollWidth - EDGE);
      if (fit) {
        const item = track.children[currentIndex(track)] as HTMLElement | undefined;
        track.style.height = sp.matches && item ? `${item.offsetHeight + TRACK_PAD_Y}px` : "";
      }
    };
    // スクロール中は1フレームに1回だけ計算する
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    track.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      track.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [fit]);

  const go = (delta: number) => {
    const track = trackRef.current;
    if (!track || track.children.length === 0) return;
    const items = track.children as HTMLCollectionOf<HTMLElement>;
    const next = Math.max(0, Math.min(items.length - 1, currentIndex(track) + delta));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: items[next].offsetLeft - items[0].offsetLeft, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <div className={reserveArrowSpace ? "sp:pr-22" : undefined}>{heading}</div>
        <div className="absolute -top-1.5 -right-1.5 hidden gap-1 sp:flex">
          <ArrowButton label={SCROLLER.prev} disabled={atStart} onClick={() => go(-1)} d="M19 12H5M11 6l-6 6 6 6" />
          <ArrowButton label={SCROLLER.next} disabled={atEnd} onClick={() => go(1)} d="M5 12h14M13 6l6 6-6 6" />
        </div>
      </div>
      <div
        ref={trackRef}
        className={`${className} sp:-mx-gutter sp:flex sp:scroll-px-gutter sp:snap-x sp:snap-mandatory sp:items-start sp:gap-3 sp:overflow-x-auto sp:overflow-y-hidden sp:overscroll-x-contain sp:px-gutter sp:pt-0.5 sp:pb-2.5 sp:[scrollbar-width:none] sp:*:shrink-0 sp:*:grow-0 sp:*:basis-[86%] sp:*:snap-start sp:[&::-webkit-scrollbar]:hidden motion-safe:transition-[height] motion-safe:duration-300 motion-safe:ease-spring`}
      >
        {children}
      </div>
    </div>
  );
}

function ArrowButton({ label, disabled, onClick, d }: { label: string; disabled: boolean; onClick: () => void; d: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex size-10 cursor-pointer items-center justify-center rounded-pill border-0 bg-transparent p-0 text-ink enabled:active:bg-muted disabled:cursor-default disabled:text-faint"
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={d} />
      </svg>
    </button>
  );
}
