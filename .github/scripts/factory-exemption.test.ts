// factory のシナリオ免除に、工場本体に対応する単体テストを含める（Issue #81）。
// この PR 自体も旧 base の scenarios で判定されるため、テストは聖域の .github/scripts/ に置く。
// 旧実装にもある selectScenarios の挙動だけで検査し、修正前は import エラーではなく検査失敗になるようにする。
import { describe, expect, it } from "vitest";
import { selectScenarios, type Issue, type Scenario } from "./scenario-runner.mts";
import type { GuardInput } from "./pr-guard.mts";

const pr: GuardInput = { repository: "selecao-inc/selecao-ai", author: "selecao-agents",
  branch: "YusukeOhno16/issue-81-factory-test-exemption", body: "Closes #81", changedFiles: [] };
const issue = (n: number, over: Partial<Issue> = {}): Issue => ({ ok: true, number: n, state: "open", reason: null,
  isPullRequest: false, labels: [], body: "", ...over });
const scenario = (n: number): Scenario => ({ issue: n, file: `tests/scenarios/issue-${n}/a.scenario.test.ts`, engine: "vitest" });
// #81 は factory、#42 は completed の回帰
const factory = async (n: number) => issue(n, n === 81 ? { labels: ["factory"] } : { state: "closed", reason: "completed" });
const runner = ".github/scripts/scenario-runner.mts";
const ALLOWED = ["tests/pr-guard.test.ts", "tests/scenario-runner.test.ts", "tests/scenario-reporters.test.ts",
  "tests/scenario-bypass.test.ts"];
// PR #80（head 77d5533700f6d86a48741e617019ccd1e922c570）の GitHub API の変更ファイル一覧。リネームは無い
const PR80 = [".github/scripts/deployment-origin.mts", runner, "docs/factory/verification.md",
  "tests/scenario-reporters.test.ts", "tests/scenario-runner.test.ts", "tests/scenarios/preview.mts"];

describe("factory で免除する工場の単体テスト", () => {
  it.each(ALLOWED)("%s を含む差分は対象 Issue の要求だけ免除し、completed 回帰は実行", async (file) => {
    const p = await selectScenarios("sha", [scenario(42)], factory, { ...pr, changedFiles: [runner, file] });
    expect(p.targetExempt).toBe(true);
    expect(p.groups).toEqual([{ issue: 42, mode: "pass", source: "base", scenarios: [scenario(42)] }]);
  });
  it("4ファイルすべてと聖域の混在も免除", async () => {
    const p = await selectScenarios("sha", [], factory, { ...pr, changedFiles: [runner, "docs/factory/a.md", ...ALLOWED] });
    expect(p.targetExempt).toBe(true);
  });
  it("PR #80 の実際の変更ファイルは免除", async () => {
    const p = await selectScenarios("sha", [scenario(42)], factory, { ...pr, changedFiles: PR80 });
    expect(p.targetExempt).toBe(true);
    expect(p.groups.map((g) => [g.issue, g.mode])).toEqual([[42, "pass"]]);
  });
  it("この PR（#81）の変更ファイルは聖域だけで免除", async () => {
    const p = await selectScenarios("sha", [], factory,
      { ...pr, changedFiles: [runner, ".github/scripts/factory-exemption.test.ts", "docs/factory/verification.md"] });
    expect(p.targetExempt).toBe(true);
  });
});

describe("免除しない差分（対象シナリオ0件なら失敗）", () => {
  it.each([
    ["製品コード", [runner, "tests/scenario-runner.test.ts", "app/page.tsx"]],
    ["製品テスト", [runner, "tests/scenario-runner.test.ts", "tests/page.test.tsx"]],
    ["未知のテスト", [runner, "tests/scenario-runner.test.ts", "tests/unknown.test.ts"]],
    ["package.json", [runner, "tests/scenario-runner.test.ts", "package.json"]],
    ["聖域外の docs", [runner, "tests/scenario-runner.test.ts", "docs/RUNBOOK.md"]],
    ["未知のテストからのリネーム元", ["tests/pr-guard.test.ts", "tests/old.test.ts"]],
    ["製品コードからのリネーム元", ["tests/scenario-bypass.test.ts", "app/old.ts"]],
    ["似た名前", ["tests/pr-guard.test.tsx", "tests/sub/pr-guard.test.ts", "tests/scenario-runner.test.ts.bak"]],
    ["tests/ のディレクトリ指定", ["tests/"]],
    ["空差分", []],
  ])("%s", async (_, changedFiles) => {
    await expect(selectScenarios("sha", [], factory, { ...pr, changedFiles })).rejects.toThrow("Issue #81: シナリオ0件");
  });
  it("混在時は対象シナリオがあれば実装 PR と同じ全件成功を要求", async () => {
    const p = await selectScenarios("sha", [scenario(81)], factory,
      { ...pr, changedFiles: [runner, "tests/scenario-runner.test.ts", "app/page.tsx"] });
    expect(p.targetExempt).toBe(false);
    expect(p.groups.map((g) => [g.issue, g.mode])).toEqual([[81, "pass"]]);
  });
  it("factory でない Issue は許可テストだけでも免除しない", async () => {
    await expect(selectScenarios("sha", [], async (n) => issue(n), { ...pr, changedFiles: ALLOWED }))
      .rejects.toThrow("Issue #81: シナリオ0件");
  });
  it("免除しても completed 以外で閉じた Issue のシナリオは失敗", async () => {
    const get = async (n: number) => issue(n, n === 81 ? { labels: ["factory"] } : { state: "closed", reason: "not_planned" });
    await expect(selectScenarios("sha", [scenario(42)], get, { ...pr, changedFiles: PR80 })).rejects.toThrow("削除");
  });
});
