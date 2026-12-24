// @vitest-environment node
import { afterAll, describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, symlinkSync, copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { judgeReports, type Report } from "@/.github/scripts/scenario-runner.mts";

mkdirSync(".scenario-work", { recursive: true });
const root = mkdtempSync(resolve(".scenario-work/reporter-fixtures-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const harness = process.cwd();

describe("対象 checkout の alias と TSX", () => {
  const files = {
    "components/ui/Header.tsx": 'import { label } from "@/content/scenario-fixture"; export function Header() { return <header>{label}</header>; }',
    "content/scenario-fixture.ts": 'export const label = "subject-only";',
  };
  it.each([true, false])("入れ子 alias を評価して正誤を判定する: %s", (correct) => {
    const r = fixture("vitest", `alias-${correct}`, `import { Header } from '@/components/ui/Header';
      test('tsx', () => { expect(Header().props.children).toBe('${correct ? "subject-only" : "wrong"}'); });`, true, files);
    expect(r.exit).toBe(correct ? 0 : 1);
    expect(r.report.error).toBe(false);
    expect(r.report.planned).toBe(1);
    expect(r.report.tests.map((t) => t.status)).toEqual([correct ? "passed" : "assertion"]);
    expect(judgeReports([r], "pass")).toBe(correct);
    expect(judgeReports([r], "fail")).toBe(!correct);
  }, 40_000);
  it("解決不能な入れ子 import は error で反転合格しない", () => {
    const r = fixture("vitest", "alias-missing", "import { Header } from '@/components/ui/Header'; test('tsx', () => { expect(Header()).toBeTruthy(); });", true, {
      "components/ui/Header.tsx": files["components/ui/Header.tsx"],
    });
    expect(r.exit).toBe(1);
    expect(r.report.error).toBe(true);
    expect(judgeReports([r], "pass")).toBe(false);
    expect(judgeReports([r], "fail")).toBe(false);
  }, 40_000);
});

function fixture(engine: "vitest" | "preview", name: string, code: string, shared = true, subjectFiles: Record<string, string> = {}) {
  const dir = resolve(root, `${engine}-${name}`);
  const scenarios = resolve(dir, "tests/scenarios");
  mkdirSync(resolve(scenarios, "issue-99999"), { recursive: true });
  symlinkSync(resolve(harness, "node_modules"), resolve(dir, "node_modules"), "dir");
  // 実リポジトリと同じく type: module を指定せず、Playwright の CommonJS 変換で検証する。
  writeFileSync(resolve(dir, "package.json"), "{}");
  for (const file of [`${engine}.config.mts`, `${engine}-reporter.mts`]) {
    copyFileSync(resolve(harness, "tests/scenarios", file), resolve(scenarios, file));
  }
  if (engine === "preview") {
    copyFileSync(resolve(harness, "tests/scenarios/preview.mts"), resolve(scenarios, "preview.mts"));
    mkdirSync(resolve(dir, ".github/scripts"), { recursive: true });
    copyFileSync(resolve(harness, ".github/scripts/deployment-origin.mts"), resolve(dir, ".github/scripts/deployment-origin.mts"));
  }
  for (const [path, contents] of Object.entries(subjectFiles)) {
    const target = resolve(dir, path);
    mkdirSync(resolve(target, ".."), { recursive: true });
    writeFileSync(target, contents);
  }
  const file = resolve(scenarios, `issue-99999/a.scenario.${engine === "vitest" ? "test" : "spec"}.ts`);
  writeFileSync(file, `import { test, expect } from '${engine === "vitest" ? "vitest" : shared ? "../preview.mts" : "@playwright/test"}';\n${code}`);
  const output = resolve(dir, "report.json");
  const result = spawnSync(resolve(harness, `node_modules/.bin/${engine === "vitest" ? "vitest" : "playwright"}`),
    [engine === "vitest" ? "run" : "test", "--config", engine === "vitest" ? resolve(harness, "tests/scenarios/vitest.config.mts") : resolve(scenarios, `${engine}.config.mts`)],
    { cwd: dir, env: { ...process.env, SCENARIO_REPORT: output,
      PREVIEW_ORIGIN: "https://fixture.vercel.app", VERCEL_AUTOMATION_BYPASS_SECRET: "fixture-key" }, encoding: "utf8", timeout: 30_000 });
  const report = JSON.parse(readFileSync(output, "utf8")) as Report;
  return { report, exit: result.status };
}

describe.each(["vitest", "preview"] as const)("%s の実 reporter", (engine) => {
  it("成功をシナリオ PR の合格に反転しない", () => {
    const r = fixture(engine, "success", "test('ok', () => { expect(1).toBe(1); });");
    expect(r.report.planned).toBe(1);
    expect(r.report.tests.map((t) => t.status)).toEqual(["passed"]);
    expect(r.exit).toBe(0);
    expect(judgeReports([r], "pass")).toBe(true);
    expect(judgeReports([r], "fail")).toBe(false);
  }, 40_000);
  it("expect の実際の失敗だけを合格に反転", () => {
    const r = fixture(engine, "assertion", "test('wrong', () => { expect(1).toBe(2); });");
    expect(r.exit).toBe(1);
    expect(r.report.tests.map((t) => t.status)).toEqual(["assertion"]);
    expect(judgeReports([r], "fail")).toBe(true);
  }, 40_000);
  it("起動時エラーを期待した失敗にしない", () => {
    const r = fixture(engine, "startup", "throw new Error('startup failure');");
    expect(judgeReports([r], "fail")).toBe(false);
  }, 40_000);
  it("runtime error を期待した失敗にしない", () => {
    const r = fixture(engine, "runtime", "test('error', () => { throw new Error('runtime failure'); });");
    expect(r.report.tests.map((t) => t.status)).toEqual(["error"]);
    expect(judgeReports([r], "fail")).toBe(false);
  }, 40_000);
  it("skip のみを合格にしない", () => {
    const r = fixture(engine, "skip", "test.skip('skip', () => {});");
    expect(judgeReports([r], "fail")).toBe(false);
    expect(judgeReports([r], "pass")).toBe(false);
  }, 40_000);
  it("timeout を期待した失敗にしない", () => {
    const r = fixture(engine, "timeout", engine === "vitest"
      ? "test('timeout', async () => { await new Promise(() => {}); }, 50);"
      : "test('timeout', async ({}, info) => { info.setTimeout(50); await new Promise(() => {}); });");
    expect(judgeReports([r], "fail")).toBe(false);
  }, 40_000);
  it("0件を期待した失敗にしない", () => {
    const r = fixture(engine, "empty", "");
    expect(r.report.planned).toBe(0);
    expect(judgeReports([r], "fail")).toBe(false);
  }, 40_000);
});

it("読み込み途中のリクエストを残して終わる Preview 型の成功を exit=0 にする", () => {
  // spawnSync は親の event loop を止めるため、応答しないサブリソースのサーバーはシナリオの worker 内で立てる。
  // img のリクエストがサーバーに届いてからテストを終え、横取り中のリクエストを context の終了時に必ず残す。
  const r = fixture("preview", "pending-request", `import { createServer } from 'node:http';
test('pending', async ({ page }) => {
  let reached!: () => void;
  const slow = new Promise<void>((done) => { reached = done; });
  const server = createServer((req, res) => {
    if (req.url === '/slow.png') return reached();
    res.setHeader('content-type', 'text/html');
    res.end('<img src="/slow.png">');
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as { port: number };
  await page.goto('http://127.0.0.1:' + port + '/', { waitUntil: 'domcontentloaded' });
  await slow;
});`);
  expect(r.report.error).toBe(false);
  expect(r.report.tests.map((t) => t.status)).toEqual(["passed"]);
  expect(r.exit).toBe(0);
  expect(judgeReports([r], "pass")).toBe(true);
}, 40_000);

it("共通 fixture を通らない Playwright の expect 失敗を反転しない", () => {
  const r = fixture("preview", "no-shared-fixture", "test('wrong', () => { expect(1).toBe(2); });", false);
  expect(r.report.error).toBe(true);
  expect(judgeReports([r], "fail")).toBe(false);
}, 40_000);
