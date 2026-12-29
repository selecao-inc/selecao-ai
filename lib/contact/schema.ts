import { z } from "zod";
import { SERVICE_LINKS } from "@/content/site";

// 1行の項目を将来メールのヘッダーに使っても、改行や制御文字を持ち込まない。
const singleLine = (max: number) => z.string().max(max).regex(/^[^\r\n\x00-\x1f\x7f]*$/);
const optionalLine = (max: number) => singleLine(max).optional();
const webUrl = z.union([z.literal(""), singleLine(2048).url().regex(/^https?:\/\//i)]).optional();
export const contactSources = ["検索エンジン", "SNS", "知人・取引先からの紹介", "当社サービス・制作物", "その他"] as const;
export const contactTopics = [...SERVICE_LINKS.map(service => service.label), "パートナーシップのご提案", "その他"];

export const contactSchema = z.object({
  name: singleLine(100).min(1),
  email: singleLine(254).email(),
  phone: optionalLine(200),
  company: optionalLine(200),
  website: webUrl,
  source: z.union([z.literal(""), z.enum(contactSources)]).optional(),
  topic: z.string().refine(value => value === "" || contactTopics.includes(value)).optional(),
  message: z.string().min(1).max(2000),
  privacyConsent: z.literal(true),
  honeypot: z.literal("").optional(),
  utmSource: optionalLine(200),
  utmMedium: optionalLine(200),
  utmCampaign: optionalLine(200),
  utmTerm: optionalLine(200),
  utmContent: optionalLine(200),
  referrer: webUrl,
});
export type ContactSubmission = z.infer<typeof contactSchema>;
