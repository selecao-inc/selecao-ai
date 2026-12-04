import { expect, test } from "vitest";
import { evaluateTerraform } from "../terraform.mts";

// AI の入力契約案。#49 の PR で人が確認する。raw は JSON（YAML としても読める）で、
// data は SOPS 1.4.1 と同じドット区切り。空オブジェクトは data に葉を作らない。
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

type Entry = [environment: "production" | "preview", key: string, value: string];
const variables = "vercel_project_environment_variable.secret";

function matches(entries: Entry[]) {
  return [
    `length(${variables}) == ${entries.length}`,
    ...entries.map(([environment, key, value]) =>
      `length([for item in ${variables} : item if item.key == ${JSON.stringify(key)} && toset(item.target) == toset([${JSON.stringify(environment)}]) && item.value == ${JSON.stringify(value)}]) == 1`),
  ];
}

test("同名キーを環境別の値と単一 target に分離する", () => {
  expect(evaluateTerraform({
    data: secrets({ production: { SHARED: "dummy-production" }, preview: { SHARED: "dummy-preview" } }),
    conditions: matches([["production", "SHARED", "dummy-production"], ["preview", "SHARED", "dummy-preview"]]),
  })).toBe(true);
});

test("本番専用キーを Preview に配らず、CI 予約キーは受け付けて Vercel から除く", () => {
  const production = {
    SMTP_USER: "dummy-smtp-user", SMTP_APP_PASSWORD: "dummy-smtp-password",
    CONTACT_FROM: "dummy-from", CONTACT_TO: "dummy-to",
  };
  expect(evaluateTerraform({
    // 既存のトップレベル予約キーを維持する。全件数の照合で、
    // このキーを Vercel へ追加する実装も不一致になる。
    data: secrets({
      GITHUB_ACTIONS_VERCEL_AUTOMATION_BYPASS_SECRET: "dummy-ci-bypass-only",
      production, preview: { PREVIEW_ONLY: "dummy-preview-only" },
    }),
    conditions: matches([
      ...Object.entries(production).map(([key, value]): Entry => ["production", key, value]),
      ["preview", "PREVIEW_ONLY", "dummy-preview-only"],
    ]),
  })).toBe(true);
});

test.each([
  ["production", { production: { ONLY: "dummy-only" }, preview: {} }, [["production", "ONLY", "dummy-only"]]],
  ["preview", { production: {}, preview: { ONLY: "dummy-only" } }, [["preview", "ONLY", "dummy-only"]]],
] as const)("%s だけのキーを空の反対環境へ配らない", (_environment, document, entries) => {
  expect(evaluateTerraform({ data: secrets(document), conditions: matches(entries.map(([environment, key, value]) => [environment, key, value])) })).toBe(true);
});

test("両環境の空マップを受け付け、環境キー自体を変数として投入しない", () => {
  // フラット方式も空入力だけなら0件になる。非空の対照も実評価して、
  // 入力を無視する実装を空マップ対応と誤認しない。
  const empty = evaluateTerraform({ data: secrets({ production: {}, preview: {} }), conditions: matches([]) });
  const populated = evaluateTerraform({
    data: secrets({ production: { PROBE: "dummy-control" }, preview: {} }),
    conditions: matches([["production", "PROBE", "dummy-control"]]),
  });
  expect(empty).toBe(true);
  expect(populated).toBe(true);
});

test("環境別 resource の値と SOPS 出力が provider schema の機密属性を持つ", () => {
  // schema による再付与は途中の nonsensitive 化を検出しない。
  // 投入前の式・local は #40 のソースレビューで別途確認する。
  expect(evaluateTerraform({
    data: secrets({ production: { SECRET: "dummy-secret-production" }, preview: { SECRET: "dummy-secret-preview" } }),
    conditions: [
      ...matches([["production", "SECRET", "dummy-secret-production"], ["preview", "SECRET", "dummy-secret-preview"]]),
      "issensitive(data.sops_file.secrets.data)",
      "issensitive(data.sops_file.secrets.raw)",
      `alltrue([for item in ${variables} : issensitive(item.value) && item.sensitive == true])`,
    ],
  })).toBe(true);
});

const rejected: [string, Record<string, unknown>][] = [
  ["未知の環境", { production: {}, preview: {}, staging: { KEY: "dummy" } }],
  ["空の未知環境", { production: {}, preview: {}, staging: {} }],
  ["development target", { production: {}, preview: {}, development: { KEY: "dummy" } }],
  ["環境が文字列", { production: "dummy-invalid", preview: {} }],
  ["環境が配列", { production: {}, preview: ["dummy-invalid"] }],
  ["環境が null", { production: null, preview: {} }],
  ["値が数値", { production: { KEY: 123 }, preview: {} }],
  ["値が真偽値", { production: {}, preview: { KEY: false } }],
  ["値が null", { production: { KEY: null }, preview: {} }],
  ["値がネストした map", { production: {}, preview: { KEY: { NESTED: "dummy" } } }],
  ["値が配列", { production: { KEY: ["dummy"] }, preview: {} }],
];

test.each(rejected)("不正な入力を明示的に拒否する: %s", (_name, document) => {
  expect(evaluateTerraform({
    data: secrets(document),
    // この対象の postcondition で拒否する契約を人が確認する。
    // アドレスが無い現状は Missing expected failure。実装後は拒否の実在が必要。
    expectFailures: ["data.sops_file.secrets"],
    conditions: ["length(data.sops_file.secrets.raw) > 0"],
  })).toBe(true);
});
