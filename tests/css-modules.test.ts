import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";
import nextConfig from "../next.config";

test("Turbopack の実ビルドで CSS Modules の全クラスと通常 CSS が出力される", () => {
  // Vitest 自身の CSS import は別の処理系なので、実際の設定とサービス用 CSS を Next.js に渡す。
  // 依存を再取得せず、外部の symlink を辿れるよう fixture はリポジトリ内の一時領域に置く。
  const root = process.cwd();
  const parent = resolve(root, ".scenario-work");
  mkdirSync(parent, { recursive: true });
  const fixture = mkdtempSync(resolve(parent, "css-modules-"));
  try {
    mkdirSync(resolve(fixture, "app"));
    symlinkSync(resolve(root, "node_modules"), resolve(fixture, "node_modules"), "dir");
    writeFileSync(resolve(fixture, "package.json"), JSON.stringify({ name: "css-modules-regression", private: true }));
    writeFileSync(resolve(fixture, "next.config.mjs"), `export default ${JSON.stringify({
      ...nextConfig,
      // root だけは fixture の依存解決用。検査対象の rules は実設定をそのまま使う。
      turbopack: { ...nextConfig.turbopack, root },
    })}`);
    copyFileSync(resolve(root, "components/service/screen.module.css"), resolve(fixture, "app/screen.module.css"));
    writeFileSync(resolve(fixture, "app/globals.css"), '@import "tailwindcss";\n.plain-css-control { color: rgb(1, 2, 3); }');
    writeFileSync(resolve(fixture, "app/layout.js"), 'import "./globals.css"; export default function Layout({children}) {return <html><body>{children}</body></html>}');
    const names = ["caret", "typing", "in1", "in2", "in3", "in4", "in5", "type", "slow", "pulse", "spin"];
    writeFileSync(resolve(fixture, "app/page.js"), `import m from "./screen.module.css";
      export default function Page() {return <main className="plain-css-control flex">{${JSON.stringify(names)}.map(name => <span key={name} data-css-module={name} className={String(m[name])}>{name}</span>)}</main>}`);
    const build = spawnSync(process.execPath, [resolve(root, "node_modules/next/dist/bin/next"), "build"], {
      cwd: fixture,
      encoding: "utf8",
      timeout: 60_000,
      env: { ...process.env, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1" },
    });
    expect(build.status, `${build.stdout}\n${build.stderr}`).toBe(0);
    const html = readFileSync(resolve(fixture, ".next/server/app/index.html"), "utf8");
    const chunks = resolve(fixture, ".next/static/chunks");
    const css = readdirSync(chunks).filter((name) => name.endsWith(".css")).map((name) => readFileSync(resolve(chunks, name), "utf8")).join("\n");
    for (const name of names) {
      const className = html.match(new RegExp(`data-css-module="${name}" class="([^"]+)"`))?.[1];
      expect(className, name).toBeTruthy();
      expect(className, name).not.toBe("undefined");
      expect(className, name).not.toBe(name);
      expect(css, name).toContain(`.${className}`);
    }
    expect(css).toContain(".plain-css-control");
    expect(css).toContain(".flex{");
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
}, 90_000);
