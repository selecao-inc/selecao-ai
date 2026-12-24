import Link from "next/link";
import type { ReactNode } from "react";

type Props = {
  href: string;
  variant?: "primary" | "secondary";
  /** nav はヘッダーのお問い合わせ、lg は相談への誘導（CtaBand）用 */
  size?: "md" | "sm" | "nav" | "lg";
  /** 横幅いっぱい */
  block?: boolean;
  /** 余白など置き場所の調整だけに使う。色・寸法を足すと上の指定とぶつかる */
  className?: string;
  children: ReactNode;
};

const VARIANT = {
  primary: "border-transparent bg-primary text-on-primary hover:text-on-primary",
  secondary: "border-secondary-line bg-secondary text-ink hover:text-ink",
} as const;

const SIZE = {
  md: "min-h-13 px-8",
  sm: "min-h-10 px-4.5 text-small",
  nav: "min-h-11 px-5 sp:min-h-10 sp:px-3.5 sp:text-small",
  lg: "min-h-14 px-9",
} as const;

// ボタン（.ds-btn）。ホバー・フォーカスで弾む。「動きを減らす」設定では影だけを変え、動かさない
export function Button({ href, variant = "primary", size = "md", block = false, className = "", children }: Props) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-center gap-2 rounded-pill border font-medium no-underline hover:shadow-btn focus-visible:shadow-btn motion-safe:transition-[translate,scale,box-shadow] motion-safe:duration-350 motion-safe:ease-spring motion-safe:hover:-translate-y-0.5 motion-safe:hover:scale-104 motion-safe:focus-visible:-translate-y-0.5 motion-safe:focus-visible:scale-104 ${VARIANT[variant]} ${SIZE[size]} ${block ? "w-full" : ""} ${className}`}
    >
      {children}
    </Link>
  );
}
