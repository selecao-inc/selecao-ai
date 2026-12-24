import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  /** 付けるとリンクのカードになり、ホバーで少し浮く */
  href?: string;
  className?: string;
  children: ReactNode;
};

const BASE = "rise flex flex-col gap-3 rounded-card border border-line bg-bg px-7 py-6 text-ink no-underline";

// カード（.ds-card）。スクロールで浮かび上がる。「動きを減らす」設定では動かさない
export function Card({ href, className = "", children }: Props) {
  if (!href) return <div className={`${BASE} ${className}`}>{children}</div>;
  return (
    <Link
      href={href}
      className={`${BASE} hover:text-ink hover:shadow-hover focus-visible:shadow-hover motion-safe:transition-[translate,box-shadow] motion-safe:duration-400 motion-safe:ease-spring motion-safe:hover:-translate-y-1.5 motion-safe:focus-visible:-translate-y-1.5 ${className}`}
    >
      {children}
    </Link>
  );
}
