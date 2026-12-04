// Terraform は一時コピーでのみ評価する。実 state・SOPS ファイル・利用者の認証設定を持ち込まない。
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync, copyFileSync, symlinkSync, rmSync, lstatSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";

export const TERRAFORM_VERSION = "1.16.6";
export type TerraformCheck = {
  // values は Terraform JSON 構文。式には ${...} を使う。実値はシナリオ内のダミーだけ。
  data?: Record<string, Record<string, unknown>>;
  resources?: Record<string, Record<string, unknown>>;
  variables?: Record<string, unknown>;
  conditions: string[];
  expectFailures?: string[];
};

function environment(home: string): NodeJS.ProcessEnv {
  return { PATH: process.env.PATH, NODE_ENV: "test", HOME: home, TMPDIR: home, TF_CLI_CONFIG_FILE: join(home, "terraform.rc"),
    TF_IN_AUTOMATION: "1", TF_INPUT: "0", CHECKPOINT_DISABLE: "1" };
}

function command(binary: string, root: string, args: string[], timeout: number) {
  const result = spawnSync(binary, args, { cwd: root, env: environment(root), encoding: "utf8", timeout,
    maxBuffer: 8 * 1024 * 1024 });
  if (result.error || result.signal || result.status === null) throw new Error("Terraform を実行できません（起動・timeout・出力上限）");
  return result;
}

export function prepareTerraform(subject: string, binary: string): { root: string; close: () => void } {
  const root = mkdtempSync(join(tmpdir(), "scenario-terraform-"));
  try {
    const version = command(binary, root, ["version", "-json"], 10_000);
    if (version.status !== 0 || JSON.parse(version.stdout).terraform_version !== TERRAFORM_VERSION) {
      throw new Error("Terraform の固定版と一致しません");
    }
    const infra = resolve(subject, "infra");
    const names = readdirSync(infra);
    // Terraform が自動読込する入力を落とすと、実構成と異なる plan を合格させてしまう。
    // tfvars は秘密値を含み得るのでコピーせず、未対応の入力形式として明示的に止める。
    if (names.some((n) => n.endsWith(".tf.json") || /^terraform\.tfvars(?:\.json)?$/.test(n) || /\.auto\.tfvars(?:\.json)?$/.test(n))) {
      throw new Error("Terraform の JSON 構成・自動読込 tfvars は未対応です");
    }
    for (const name of names.filter((n) => n.endsWith(".tf") || n === ".terraform.lock.hcl")) {
      if (!lstatSync(join(infra, name)).isFile()) throw new Error("Terraform 入力には通常ファイルだけを使えます");
      copyFileSync(join(infra, name), join(root, name));
    }
    const versions = readFileSync(join(root, "versions.tf"), "utf8");
    // 現行 cloud の既知の形だけを除去。未知の構成を推測して初期化しない。
    const cloud = /\n  cloud \{\s*organization = "[^"]+"\s*workspaces \{\s*name = "[^"]+"\s*\}\s*\}/g;
    if ([...versions.matchAll(cloud)].length !== 1 || !versions.includes(`required_version = "${TERRAFORM_VERSION}"`)) {
      throw new Error("Terraform の cloud・version 構成を確認してください");
    }
    writeFileSync(join(root, "versions.tf"), versions.replace(cloud, ""));
    writeFileSync(join(root, "terraform.rc"), "disable_checkpoint = true\n");
    const start = performance.now();
    const init = command(binary, root, ["init", "-backend=false", "-input=false", "-lockfile=readonly", "-no-color"], 120_000);
    if (init.status !== 0) throw new Error("Terraform の一時コピーの初期化に失敗しました");
    console.log(`Terraform ${TERRAFORM_VERSION} init: PASS (${Math.round(performance.now() - start)} ms)`);
    return { root, close: () => rmSync(root, { recursive: true, force: true }) };
  } catch (error) {
    rmSync(root, { recursive: true, force: true });
    throw error;
  }
}

type Event = {
  type: string;
  diagnostic?: { severity: string; summary: string };
  test_run?: { run: string; progress: string; status: string };
  test_summary?: { status: string; passed: number; failed: number; errored: number; skipped: number };
};

// exit 1 だけでは assertion と見なさない。完了件数・診断・exit のすべてが一致した場合だけ返す。
export function terraformOutcome(stdout: string, exit: number): boolean {
  let events: Event[];
  try { events = stdout.trim().split("\n").map((line) => JSON.parse(line)); }
  catch { throw new Error("Terraform の JSON report が不正です"); }
  const summaries = events.filter((e) => e.type === "test_summary").map((e) => e.test_summary!);
  const runs = events.filter((e) => e.type === "test_run" && e.test_run?.progress === "complete");
  const diagnostics = events.filter((e) => e.type === "diagnostic" && e.diagnostic?.severity === "error");
  if (summaries.length !== 1 || runs.length !== 1 || runs[0].test_run?.run !== "scenario") throw new Error("Terraform の実行件数が不正です");
  const summary = summaries[0];
  // expect_failures 自体も仕様の検査。対象の拒否が起きなかったことだけを明示した診断に限定する。
  // 他の評価エラーが1つでも混ざれば通常の Error のままにする。
  if (exit === 1 && summary.status === "error" && summary.errored === 1 && summary.skipped === 0 &&
      summary.passed === 0 && summary.failed === 0 && runs[0].test_run?.status === "error" &&
      diagnostics.length > 0 && diagnostics.every((e) => e.diagnostic?.summary === "Missing expected failure")) return false;
  if (summary.errored !== 0 || summary.skipped !== 0) throw new Error("Terraform の評価が完了していません");
  if (exit === 0 && summary.status === "pass" && summary.passed === 1 && summary.failed === 0 &&
      runs[0].test_run?.status === "pass" && diagnostics.length === 0) return true;
  if (exit === 1 && summary.status === "fail" && summary.failed === 1 && summary.passed === 0 &&
      runs[0].test_run?.status === "fail" && diagnostics.length > 0 &&
      diagnostics.every((e) => e.diagnostic?.summary === "Test assertion failed")) return false;
  throw new Error("Terraform の初期化・構文・評価エラーです");
}

export function evaluateTerraform(check: TerraformCheck): boolean {
  const prepared = process.env.SCENARIO_TERRAFORM_ROOT;
  const binary = process.env.SCENARIO_TERRAFORM_BINARY;
  if (!prepared || !binary) throw new Error("Terraform の事前初期化が必要です");
  if (!check.conditions.length) throw new Error("Terraform の assertion が0件です");
  if (check.expectFailures?.some((target) => target.startsWith("check."))) {
    throw new Error("警告にとどまる check block は拒否の検査に使えません");
  }
  const root = mkdtempSync(join(tmpdir(), "scenario-terraform-check-"));
  try {
    for (const name of readdirSync(prepared).filter((n) => n.endsWith(".tf") || n === ".terraform.lock.hcl" || n === "terraform.rc")) {
      copyFileSync(join(prepared, name), join(root, name));
    }
    symlinkSync(join(prepared, ".terraform"), join(root, ".terraform"), "dir");
    mkdirSync(join(root, "tests"));
    const overrides = (values: Record<string, Record<string, unknown>> = {}) => Object.entries(values).map(([target, data]) =>
      ({ target, values: data }));
    const test = {
      mock_provider: { github: {}, vercel: {}, sops: {} },
      override_resource: overrides({ "github_repository.site": { id: "fixture-repo", node_id: "fixture-node", name: "selecao-ai" }, ...check.resources }),
      run: { scenario: { command: "plan", variables: check.variables,
        override_data: overrides(check.data),
        expect_failures: check.expectFailures,
        assert: check.conditions.map((condition) => ({ condition: `\u0024{${condition}}`, error_message: "Scenario mismatch" })) } },
    };
    writeFileSync(join(root, "tests/scenario.tftest.json"), JSON.stringify(test));
    const result = command(binary, root, ["test", "-json", "-filter=tests/scenario.tftest.json"], 10_000);
    return terraformOutcome(result.stdout, result.status!);
  } finally { rmSync(root, { recursive: true, force: true }); }
}
