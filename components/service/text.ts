// Fixed wording on the service detail pages (Issue #126). Copied as-is from docs/design/canvas/Service*.dc.html.
// Text that differs per service lives in content/services.json and content/consults.json.
export const SERVICE_PAGE = {
  label: "SERVICE",
  crumb: "サービス",
  beforeAfter: "ご依頼の前と後",
  before: "いま",
  after: "これから",
  offerings: "主な対応内容",
  consults: "こんなご相談をいただいています",
  steps: "ご依頼の流れ",
  step: "STEP",
  prices: "料金の目安",
  others: "ほかのサービス",
} as const;
