import { Scroller } from "@/components/ui/Scroller";
import type { Consult } from "@/lib/content/consults";
import type { Service } from "@/lib/content/services";
import { SERVICE_PAGE } from "./text";

// Sections in the body of a service detail page. Layout follows docs/design/canvas/Service*.dc.html. Phone layout follows the "スマホで短くする" section of canvas/styles/site.css.
const h2 = "m-0 text-[22px] leading-heading font-bold";
const grid320 = "m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(320px,1fr))] p-0";

/** Main services (.ds-chips). Bordered cards on PC; a row of tags on phones. */
export function Offerings({ items }: { items: Service["offerings"] }) {
  return (
    <div className="flex flex-col gap-4">
      <h2 className={h2}>{SERVICE_PAGE.offerings}</h2>
      <ul className={`ds-chips ${grid320} gap-3 sp:flex sp:flex-wrap sp:gap-2`}>
        {items.map((item) => (
          <li
            key={item}
            className="rounded-card border border-line px-6 py-[18px] sp:rounded-pill sp:px-3.5 sp:py-[7px] sp:text-small sp:leading-normal"
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Example inquiries (.ds-voices). A grid on PC; one card at a time, scrolled sideways, on phones. */
export function Consults({ items }: { items: readonly Consult[] }) {
  return (
    <Scroller fit heading={<h2 className={h2}>{SERVICE_PAGE.consults}</h2>} className={`ds-voices ${grid320} gap-4`}>
      {items.map((c) => (
        <div key={c.id} className="flex flex-col gap-1.5 rounded-card border border-line bg-bg px-6 py-[22px] sp:px-4.5 sp:py-4">
          <span className="font-bold">{c.title}</span>
          <span className="text-[15px] text-ink-2 sp:text-small">{c.description}</span>
        </div>
      ))}
    </Scroller>
  );
}

/** How a request proceeds (.ds-steps). Four cards on PC; a borderless vertical list on phones. */
export function Steps({ items }: { items: Service["steps"] }) {
  return (
    <div className="flex flex-col gap-4">
      <h2 className={h2}>{SERVICE_PAGE.steps}</h2>
      <ol className="ds-steps m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-4 p-0 sp:flex sp:flex-col sp:gap-0">
        {items.map((step, i) => (
          <li
            key={step.title}
            className="flex flex-col gap-2 rounded-card border border-line bg-bg p-6 sp:grid sp:grid-cols-[56px_1fr] sp:gap-x-2 sp:gap-y-0.5 sp:rounded-none sp:border-0 sp:border-b sp:border-line-2 sp:px-0 sp:py-3"
          >
            <span className="font-en text-small font-bold text-ink sp:row-span-2 sp:pt-1 sp:text-xs">
              {SERVICE_PAGE.step} {i + 1}
            </span>
            <span className="text-lg font-bold sp:text-body">{step.title}</span>
            <span className="text-[15px] text-ink-2 sp:text-small">{step.description}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Price guide (.ds-prices). Amounts stay as placeholders such as "[ 〇万円〜 ]" (to be decided later). */
export function Prices({ items, note }: { items: Service["prices"]; note: string }) {
  return (
    <div className="flex flex-col gap-4">
      <h2 className={h2}>{SERVICE_PAGE.prices}</h2>
      <ul className={`ds-prices ${grid320} gap-4 sp:gap-2.5`}>
        {items.map((price) => (
          <li key={price.title} className="flex flex-col gap-2 rounded-card border border-line bg-bg p-6 sp:gap-0.5 sp:px-4.5 sp:py-4">
            <span className="text-lg font-bold sp:text-[15px]">{price.title}</span>
            <span className="font-en text-[26px] leading-[1.4] font-bold sp:text-[21px]">{price.amount}</span>
            <span className="text-[15px] text-ink-2 sp:text-small">{price.description}</span>
          </li>
        ))}
      </ul>
      <p className="m-0 text-caption text-sub">{note}</p>
    </div>
  );
}
