import type { ReactNode } from "react";

// タグ（.ds-tag）。淡い黄色の丸いラベル
export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block rounded-pill border border-secondary-line bg-secondary px-3 py-px text-caption text-ink-2">
      {children}
    </span>
  );
}
