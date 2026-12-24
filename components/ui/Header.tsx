"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { COMPANY_NAME, CONTACT_LINK, HEADER, MAIN_NAV, PRIVACY_LINK, SERVICE_LINKS, type Section } from "@/content/site";
import { Button } from "./Button";

// URL から現在地を決める。サービス詳細（/services/ai など）もサービスに含める
function sectionOf(pathname: string | null): Section {
  const item = MAIN_NAV.find((n) => pathname === n.href || pathname?.startsWith(`${n.href}/`));
  return item?.section ?? "none";
}

const DRAWER_ID = "site-drawer";

/**
 * ヘッダー（docs/design/canvas/Header.dc.html）。PC はメニュー横並び、760px 以下は ≡ でドロワーを開く。
 * current を省くと URL から現在地を決める（app/layout.tsx はこちら）。
 */
export function Header({ current }: { current?: Section }) {
  const pathname = usePathname();
  const here = current ?? sectionOf(pathname);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="relative z-10 bg-bg">
      <div className="mx-auto flex min-h-header-h max-w-content items-center gap-4 px-gutter">
        <Link href="/" className="mr-auto text-xl font-bold whitespace-nowrap text-ink no-underline sp:text-[17px]">
          {COMPANY_NAME}
        </Link>
        <nav aria-label={HEADER.mainMenu} className="flex items-center gap-7 text-[15px] sp:hidden">
          {MAIN_NAV.map((item) => {
            const isCurrent = item.section === here;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isCurrent ? "page" : undefined}
                className={`border-b-2 py-1 whitespace-nowrap text-ink no-underline ${isCurrent ? "border-primary" : "border-transparent"}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <Button href={CONTACT_LINK.href} size="nav" className="ml-3 sp:ml-0">
          {CONTACT_LINK.label}
        </Button>
        <button
          type="button"
          aria-label={open ? HEADER.close : HEADER.open}
          aria-expanded={open}
          aria-controls={open ? DRAWER_ID : undefined}
          onClick={() => setOpen(!open)}
          className="hidden size-11 cursor-pointer items-center justify-center rounded-pill border border-line bg-bg p-0 text-ink sp:inline-flex"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d={open ? "M5 5l10 10M15 5L5 15" : "M3 6h14M3 10h14M3 14h14"} />
          </svg>
        </button>
      </div>
      {open && (
        // PC 幅では開いていても出さない（開いたまま幅を広げた場合）
        <div id={DRAWER_ID} className="hidden border-t border-line bg-bg shadow-float sp:block">
          {/* ヘッダーは layout に残りページを移っても消えないため、中のリンクを押したら閉じる */}
          <nav
            aria-label={HEADER.drawerMenu}
            onClick={(e) => {
              if ((e.target as Element).closest("a")) setOpen(false);
            }}
            className="mx-auto flex max-w-content flex-col px-gutter pt-3 pb-6"
          >
            <DrawerLink href="/services" label={HEADER.servicesIndex} />
            <div className="flex flex-col border-b border-line-2 pt-1 pb-2 pl-3">
              {SERVICE_LINKS.map((s) => (
                <Link key={s.href} href={s.href} className="flex min-h-10 items-center text-small text-ink-2 no-underline">
                  {s.label}
                </Link>
              ))}
            </div>
            {MAIN_NAV.slice(1).map((item) => (
              <DrawerLink key={item.href} href={item.href} label={item.label} />
            ))}
            <Button href={CONTACT_LINK.href} block className="mt-5">
              {CONTACT_LINK.label}
            </Button>
            <Link href={PRIVACY_LINK.href} className="mt-4 text-caption text-sub">
              {PRIVACY_LINK.label}
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}

function DrawerLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="flex min-h-13 items-center justify-between border-b border-line-2 font-medium text-ink no-underline">
      {label}
      <span aria-hidden="true">→</span>
    </Link>
  );
}
