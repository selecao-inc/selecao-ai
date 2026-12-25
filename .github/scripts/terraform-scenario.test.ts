// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";
import { setupTerraform } from "./setup-terraform.mts";
import { prepareTerraform, evaluateTerraform, terraformOutcome } from "./terraform-scenario.mts";
import { judgeReports, type Report } from "./scenario-runner.mts";

const root = mkdtempSync(join(tmpdir(), "terraform-adapter-test-"));
let prepared: ReturnType<typeof prepareTerraform>;
let binary: string;
const harness = process.cwd();
beforeAll(async () => {
  binary = await setupTerraform(join(root, "bin"));
  const subject = join(root, "subject");
  mkdirSync(join(subject, "infra"), { recursive: true });
  for (const file of ["main.tf", "github.tf", "versions.tf", ".terraform.lock.hcl"]) {
    copyFileSync(resolve("infra", file), join(subject, "infra", file));
  }
  // 合格シナリオ本文ではなく adapter の入出力契約用。実製品の仕様とは独立した検査対象。
  writeFileSync(join(subject, "infra/probe.tf"), `variable "probe" {
  type = number
  default = 1
  validation {
    condition = var.probe > 0
    error_message = "Positive only."
  }
}`);
  prepared = prepareTerraform(subject, binary);
  process.env.SCENARIO_TERRAFORM_ROOT = prepared.root;
  process.env.SCENARIO_TERRAFORM_BINARY = binary;
}, 120_000);
afterAll(() => {
  prepared?.close();
  delete process.env.SCENARIO_TERRAFORM_ROOT;
  delete process.env.SCENARIO_TERRAFORM_BINARY;
  rmSync(root, { recursive: true, force: true });
});

// #40 の入力契約（環境別 map）。data は SOPS 1.4.1 と同じドット区切り、raw は同じ構造の本文。
// 環境の分離そのものは tests/scenarios/issue-40 が検査するので、ここでは target や resource ID の形式に頼らない。
const data = {
  "data.sops_file.secrets": {
    data: { "production.SAMPLE": "dummy-only" },
    raw: JSON.stringify({ production: { SAMPLE: "dummy-only" }, preview: {} }),
  },
};
const secrets = "vercel_project_environment_variable.secret";
function reportFixture(name: string, code: string) {
  const dir = join(root, name);
  mkdirSync(join(dir, "tests/scenarios/issue-99999"), { recursive: true });
  writeFileSync(join(dir, "tests/scenarios/issue-99999/probe.scenario.test.ts"),
    `import { test, expect } from 'vitest';\nimport { evaluateTerraform } from '../terraform.mts';\n${code}`);
  const reportFile = join(dir, "report.json");
  const start = performance.now();
  const child = spawnSync(resolve("node_modules/.bin/vitest"), ["run", "--root", dir,
    "--config", resolve("tests/scenarios/vitest.config.mts")],
  { cwd: harness, env: { ...process.env, SCENARIO_REPORT: reportFile }, timeout: 25_000, stdio: "ignore" });
  const report = JSON.parse(readFileSync(reportFile, "utf8")) as Report;
  console.log(`Terraform adapter ${name}: ${Math.round(performance.now() - start)} ms, exit=${child.status}`);
  return { report, exit: child.status };
}

describe("実 Terraform と Vitest report", () => {
  it("ダミー入力・provider schema の sensitive 属性を評価し、成功は反転しない", () => {
    expect(existsSync(join(prepared.root, "secrets.enc.yaml"))).toBe(false);
    expect(readFileSync(join(prepared.root, "versions.tf"), "utf8")).not.toContain("cloud {");
    const result = reportFixture("pass", `test('probe', () => {
      expect(evaluateTerraform({ data: ${JSON.stringify(data)}, conditions: [
        'data.sops_file.secrets.data["production.SAMPLE"] == "dummy-only"',
        'issensitive(data.sops_file.secrets.data)',
        'issensitive(data.sops_file.secrets.raw)',
        'length(${secrets}) == 1',
        'one([for item in ${secrets} : item.value]) == "dummy-only"',
        'issensitive(one([for item in ${secrets} : item.value]))'
      ] })).toBe(true);
    });`);
    expect(result.report.tests.map((t) => t.status)).toEqual(["passed"]);
    expect(judgeReports([result], "pass")).toBe(true);
    expect(judgeReports([result], "fail")).toBe(false);
  }, 30_000);
  it("実評価の仕様不一致だけを expect の assertion にする", () => {
    const result = reportFixture("mismatch", `test('probe', () => {
      expect(evaluateTerraform({ data: ${JSON.stringify(data)}, conditions: ['var.probe == 2'] })).toBe(true);
    });`);
    expect(result.report.tests.map((t) => t.status)).toEqual(["assertion"]);
    expect(judgeReports([result], "fail")).toBe(true);
  }, 30_000);
  it("構文・評価エラーを反転しない", () => {
    const result = reportFixture("error", `test('probe', () => {
      expect(evaluateTerraform({ data: ${JSON.stringify(data)}, conditions: ['not_declared.value == 2'] })).toBe(true);
    });`);
    expect(result.report.tests.map((t) => t.status)).toEqual(["error"]);
    expect(judgeReports([result], "fail")).toBe(false);
  }, 30_000);
  it("起動不能を反転しない", () => {
    const result = reportFixture("startup", `test('probe', () => {
      process.env.SCENARIO_TERRAFORM_BINARY = '/nonexistent/terraform';
      expect(evaluateTerraform({ data: ${JSON.stringify(data)}, conditions: ['var.probe == 1'] })).toBe(true);
    });`);
    expect(result.report.tests.map((t) => t.status)).toEqual(["error"]);
    expect(judgeReports([result], "fail")).toBe(false);
  }, 30_000);
  it("拒否の対象を指定して検査でき、拒否が無ければ不一致にする", () => {
    expect(evaluateTerraform({ data, variables: { probe: -1 }, expectFailures: ["var.probe"], conditions: ["var.probe == -1"] })).toBe(true);
    expect(evaluateTerraform({ data, variables: { probe: 1 }, expectFailures: ["var.probe"], conditions: ["var.probe == 1"] })).toBe(false);
  }, 15_000);
  it("初期化失敗を assertion として返さない", () => {
    const subject = join(root, "bad-subject");
    mkdirSync(join(subject, "infra"), { recursive: true });
    copyFileSync(resolve("infra/versions.tf"), join(subject, "infra/versions.tf"));
    writeFileSync(join(subject, "infra/broken.tf"), "invalid {");
    expect(() => prepareTerraform(subject, binary)).toThrow("初期化に失敗");
  });
  it.each(["zz_override.tf.json", "terraform.tfvars", "terraform.tfvars.json", "x.auto.tfvars", "x.auto.tfvars.json"])(
    "%s を落として実構成と違う評価をせず、Error にする", (file) => {
      const subject = join(root, `unsupported-${file}`);
      mkdirSync(join(subject, "infra"), { recursive: true });
      writeFileSync(join(subject, "infra", file), "{}");
      expect(() => prepareTerraform(subject, binary)).toThrow("未対応");
    });
  it("check block の警告を入力拒否と見なさない", () => {
    expect(() => evaluateTerraform({ data, conditions: ["var.probe == 1"], expectFailures: ["check.warning_only"] })).toThrow("check block");
  });
});

it("report の欠落・混在した runtime error・timeout を不一致にしない", () => {
  expect(() => terraformOutcome("", 1)).toThrow();
  const lines = [
    { type: "test_run", test_run: { run: "scenario", progress: "complete", status: "fail" } },
    { type: "test_summary", test_summary: { status: "fail", passed: 0, failed: 1, errored: 0, skipped: 0 } },
    { type: "diagnostic", diagnostic: { severity: "error", summary: "Test assertion failed" } },
    { type: "diagnostic", diagnostic: { severity: "error", summary: "Timeout" } },
  ].map((e) => JSON.stringify(e)).join("\n");
  expect(() => terraformOutcome(lines, 1)).toThrow();
});
