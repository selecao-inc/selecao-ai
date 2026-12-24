import services from "../../content/services.json" with { type: "json" };
import tags from "../../content/tags.json" with { type: "json" };
import consults from "../../content/consults.json" with { type: "json" };
import company from "../../content/company.json" with { type: "json" };
import faq from "../../content/faq.json" with { type: "json" };
import { Content, Company, Faq, serviceIds } from "./schema.ts";

export function parseContent(input: unknown) {
  const parsed = Content.parse(input);
  parsed.services.sort((a, b) => serviceIds.indexOf(a.id) - serviceIds.indexOf(b.id));
  return parsed;
}

// ページ未実装の間も、ビルド用スクリプトからすべての JSON を同じ検証に通す。
// 呼び出しごとに parse するため、利用側の変更が次の取得結果へ漏れない。
export function getContent() { return parseContent({ services, tags, consults }); }
export function getCompany() { return Company.parse(company); }
export function getFaq() { return Faq.parse(faq); }
