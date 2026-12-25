import { expect, test } from "vitest";
import { evaluateTerraform } from "../terraform.mts";

// 2026-12-25 大野決定（Issue #147・#133）: 次のキーは production だけに配る。
// Preview に配る設定（preview マップにキーがある）なら、値によらず plan を失敗させる。
const PRODUCTION_ONLY = [
  "NOTION_TOKEN",
  "CONTACT_NOTION_DATA_SOURCE_ID",
  "SLACK_WEBHOOK_URL",
  "SMTP_USER",
  "SMTP_APP_PASSWORD",
  "CONTACT_SEND_ENABLED",
] as const;

// 入力の形は #40 のシナリオ（tests/scenarios/issue-40/）と同じ。raw は JSON（YAML としても読める）、
// data は SOPS 1.4.1 と同じドット区切り。値はすべてダミーで、実認証情報は使わない。
function secrets(document: Record<string, unknown>) {
  const data: Record<string, string> = {};
  function flatten(value: unknown, path: string) {
    if (value !== null && typeof value === "object") {
      for (const [key, child] of Object.entries(value)) flatten(child, path ? `${path}.${key}` : key);
    } else data[path] = String(value);
  }
  flatten(document, "");
  return { "data.sops_file.secrets": { data, raw: JSON.stringify(document) } };
}

const CI_RESERVED = { GITHUB_ACTIONS_VERCEL_AUTOMATION_BYPASS_SECRET: "dummy-ci-bypass-only" };
const production: Record<string, string> = Object.fromEntries(
  PRODUCTION_ONLY.map((key) => [key, key === "CONTACT_SEND_ENABLED" ? "true" : `dummy-${key.toLowerCase()}`]),
);

const variables = "vercel_project_environment_variable.secret";
function deliveredOnlyTo(entries: [environment: "production" | "preview", key: string, value: string][]) {
  return [
    `length(${variables}) == ${entries.length}`,
    ...entries.map(([environment, key, value]) =>
      `length([for item in ${variables} : item if item.key == ${JSON.stringify(key)} && toset(item.target) == toset([${JSON.stringify(environment)}]) && item.value == ${JSON.stringify(value)}]) == 1`),
  ];
}

// 拒否の期待と他の条件は同じ評価に混ぜない（verification.md）。同じテストで2回評価し、
// 「本番専用キーを含む入力を何でも拒否する」実装を合格させないよう、正しい配置の受け入れも確かめる。
function acceptsProductionPlacement() {
  return evaluateTerraform({
    data: secrets({ ...CI_RESERVED, production, preview: { PREVIEW_PROBE: "dummy-preview-probe" } }),
    conditions: deliveredOnlyTo([
      ...Object.entries(production).map(([key, value]): ["production", string, string] => ["production", key, value]),
      ["preview", "PREVIEW_PROBE", "dummy-preview-probe"],
    ]),
  });
}

function rejects(document: Record<string, unknown>) {
  return evaluateTerraform({
    data: secrets(document),
    // #40 の入力検査と同じ data.sops_file.secrets の postcondition で拒否する契約。
    // 対象が拒否しない現状は Missing expected failure で false になる。
    expectFailures: ["data.sops_file.secrets"],
    conditions: ["length(data.sops_file.secrets.raw) > 0"],
  });
}

test.each(PRODUCTION_ONLY)("%s を Preview に配る設定なら plan を失敗させ、production だけなら受け付ける", (key) => {
  expect(rejects({ ...CI_RESERVED, production, preview: { [key]: `dummy-preview-${key.toLowerCase()}` } })).toBe(true);
  expect(acceptsProductionPlacement()).toBe(true);
});

test("production にない本番専用キーを Preview だけに置いても plan を失敗させる", () => {
  // production 側との重複を条件にする実装を検出する。
  expect(rejects({ ...CI_RESERVED, production: {}, preview: { SLACK_WEBHOOK_URL: "dummy-preview-only-webhook" } })).toBe(true);
  expect(acceptsProductionPlacement()).toBe(true);
});

test.each(["true", "false", ""])("送信の有効化フラグは Preview では値によらず置けない: %j", (value) => {
  // 「true のときだけ拒否」する実装を検出する。Preview での送信無効は、このフラグを配らないことで保つ。
  expect(rejects({ ...CI_RESERVED, production, preview: { CONTACT_SEND_ENABLED: value } })).toBe(true);
  expect(acceptsProductionPlacement()).toBe(true);
});
