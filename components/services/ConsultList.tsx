"use client";

import Link from "next/link";
import { useState } from "react";
import { Tag } from "@/components/ui/Tag";
import type { Consult, Service, Tag as ContentTag } from "@/lib/content/schema";

export function ConsultList({ consults, tags, services }: { consults: Consult[]; tags: ContentTag[]; services: Service[] }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <div id="consult-list" className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-4 sp:grid-cols-1 sp:gap-2.5">
        {consults.map((consult) => {
          // 参照整合性は既存の content loader が検証する。
          const tag = tags.find((tag) => tag.id === consult.tag)!;
          const service = services.find((service) => service.id === tag.service)!;
          return (
            <Link key={consult.id} href={`/services/${service.id}`} data-track="consult_click" data-consult={consult.id}
              className={`flex flex-col gap-2.5 rounded-card border border-line p-6 text-ink no-underline hover:shadow-hover sp:gap-1.5 sp:px-4.5 sp:py-4 ${consult.isPick ? "sp:-order-1" : expanded ? "" : "sp:hidden"}`}>
              <span className="self-start"><Tag>{tag.label}</Tag></span>
              <span className="text-lead leading-[1.6] font-bold">{consult.title}</span>
              <span className="grow text-[15px] text-ink-2 sp:text-small">{consult.description}</span>
              <span className="text-small font-medium">{service.name}を見る →</span>
            </Link>
          );
        })}
      </div>
      <button type="button" aria-controls="consult-list" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
        className="hidden min-h-13 w-full items-center justify-center rounded-pill border border-secondary-line bg-secondary px-8 font-medium sp:flex">
        {expanded ? "閉じる" : "すべてのご相談を見る（18件）"}
      </button>
    </>
  );
}
