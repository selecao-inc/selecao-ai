import { Scroller } from "@/components/ui/Scroller";
import type { Service } from "@/lib/content/services";
import { SCREENS } from "./screens";
import { SERVICE_PAGE } from "./text";

type Side = "before" | "after";

/**
 * Before and after (.ds-ba). Source: the .ds-ba section in docs/design/canvas/styles/site.css.
 * PC: item names on the left, with "いま" and "これから" in two columns. Rows line up across both columns (subgrid).
 * Phone (760px and below): each column becomes its own horizontal scroller (#119's Scroller), with the item name shown on each card.
 */
export function BeforeAfter({ service }: { service: Service }) {
  const { labels } = service.beforeAfter;
  return (
    <div className="ds-ba grid grid-cols-[120px_minmax(0,1fr)_minmax(0,1fr)] grid-rows-[auto_repeat(3,auto)] gap-x-4 gap-y-3.5 sp:flex sp:flex-col sp:gap-8">
      <div aria-hidden="true" className="ds-ba__labels col-start-1 row-[2/-1] grid grid-rows-subgrid sp:hidden">
        {labels.map((label) => (
          <div key={label} className="self-center text-[15px] font-bold">
            {label}
          </div>
        ))}
      </div>
      <Column service={service} side="before" />
      <Column service={service} side="after" />
    </div>
  );
}

function Column({ service, side }: { service: Service; side: Side }) {
  const { labels, [side]: column } = service.beforeAfter;
  const screens = SCREENS[service.id][side];
  const live = side === "after";
  // Scroller's outer box is display: contents so the heading and track sit directly in this column's subgrid.
  // That keeps each card in the same row as the item names and the other column.
  return (
    <div
      className={`ds-ba__col ds-ba__col--${side} row-[1/-1] grid grid-rows-subgrid *:contents sp:flex sp:flex-col sp:gap-2.5 ${live ? "col-start-3" : "col-start-2"}`}
    >
      <Scroller
        fit
        reserveArrowSpace={false}
        className="ds-scroller__track ds-ba__track row-[2/-1] grid grid-rows-subgrid"
        heading={
          <div className="ds-ba__head flex min-w-0 flex-col gap-1.5 px-1">
            <span
              className={`self-start rounded-pill px-3 py-0.5 text-caption ${live ? "bg-primary text-on-primary" : "border border-line text-sub"}`}
            >
              {live ? SERVICE_PAGE.after : SERVICE_PAGE.before}
            </span>
            <span className="text-[22px] leading-normal font-bold sp:text-lg sp:leading-normal">{column.title}</span>
          </div>
        }
      >
        {column.items.map((items, i) => (
          <div
            key={labels[i]}
            className={`ds-ba__card flex min-w-0 flex-col gap-3 rounded-card border p-4 text-small sp:p-3.5 ${live ? "border-primary" : "border-line"}`}
          >
            <span className="ds-ba__card-label hidden text-[15px] leading-heading font-bold sp:block">{labels[i]}</span>
            {screens[i](items)}
          </div>
        ))}
      </Scroller>
    </div>
  );
}
