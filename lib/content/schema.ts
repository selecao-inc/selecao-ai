import { z } from "zod";

const text = z.string().trim().min(1);
export const serviceIds = ["ai", "it", "web", "security", "advisor", "team"] as const;
export const ServiceId = z.enum(serviceIds);
const column = z.strictObject({ title: text, items: z.array(z.array(text).min(1)).length(3) });
export const Service = z.strictObject({
  id: ServiceId, name: text, summary: text, description: text,
  offerings: z.array(text).min(1),
  beforeAfter: z.strictObject({ labels: z.array(text).length(3), before: column, after: column }),
  steps: z.array(z.strictObject({ title: text, description: text })).length(4),
  prices: z.array(z.strictObject({ title: text, amount: text, description: text })).min(1),
  priceNote: text,
});
export type Service = z.infer<typeof Service>;
export const Tag = z.strictObject({ id: text, label: text, service: ServiceId });
export type Tag = z.infer<typeof Tag>;
export const Consult = z.strictObject({ id: text, title: text, tag: text, description: text, isPick: z.boolean() });
export type Consult = z.infer<typeof Consult>;
export const Company = z.strictObject({
  name: text, corporateNumber: text, established: text, representative: text,
  business: text, bank: text, invoiceNumber: text, note: text,
});
export type Company = z.infer<typeof Company>;
export const Faq = z.array(z.strictObject({ question: text, answer: text })).min(1);
export type Faq = z.infer<typeof Faq>;

export const Content = z.strictObject({
  services: z.array(Service).length(6), tags: z.array(Tag).length(8), consults: z.array(Consult).length(18),
}).superRefine((content, ctx) => {
  for (const key of ["services", "tags", "consults"] as const) {
    const seen = new Set<string>();
    content[key].forEach((item, index) => {
      if (seen.has(item.id)) ctx.addIssue({ code: "custom", path: [key, index, "id"], message: "ID が重複しています" });
      seen.add(item.id);
    });
  }
  if (content.consults.filter(c => c.isPick).length !== 5) {
    ctx.addIssue({ code: "custom", path: ["consults"], message: "スマホ先頭の相談は5件を選んでください" });
  }
  const services = new Set(content.services.map(s => s.id));
  const tags = new Set(content.tags.map(t => t.id));
  content.tags.forEach((t, i) => {
    if (!services.has(t.service)) ctx.addIssue({ code: "custom", path: ["tags", i, "service"], message: "案内先のサービスがありません" });
  });
  content.consults.forEach((c, i) => {
    if (!tags.has(c.tag)) ctx.addIssue({ code: "custom", path: ["consults", i, "tag"], message: "参照先のタグがありません" });
  });
});
