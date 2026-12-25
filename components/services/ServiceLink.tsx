import { Card } from "@/components/ui/Card";
import type { Service } from "@/lib/content/services";

// .ds-svc。詳細ページの関連サービスにも使える、名前と説明のリンク。
export function ServiceLink({ service }: { service: Service }) {
  return (
    <Card href={`/services/${service.id}`} className="gap-3.5 rounded-panel py-8 sp:flex-row sp:items-center sp:justify-between sp:gap-3 sp:rounded-card sp:px-4.5 sp:py-4">
      <h3 className="m-0 text-h3 leading-normal font-bold sp:text-body">{service.name}</h3>
      <p className="m-0 grow text-[15px] text-ink-2 sp:hidden">{service.summary}</p>
      <span className="text-[15px] font-medium sp:shrink-0"><span className="sp:hidden">詳しく見る </span>→</span>
    </Card>
  );
}
