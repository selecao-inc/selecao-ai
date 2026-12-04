// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ContentError, getCases, getService, getServices } from "../lib/content";

const directories: string[] = [];
afterEach(async () => {
  await Promise.all(directories.splice(0).map((path) => rm(path, { recursive: true, force: true })));
});

async function fixture(body: string, metadata = "") {
  const contentDir = await mkdtemp(join(tmpdir(), "content-unit-"));
  directories.push(contentDir);
  for (const kind of ["services", "cases"]) {
    await mkdir(join(contentDir, kind));
    await writeFile(join(contentDir, kind, "sample.md"),
      `---\nid: sample\ntitle: 題名\nsummary: 要約\norder: 0\npublished: true\n${metadata}---\n${body}\n`);
  }
  return { contentDir };
}

test("/ の直後の制御文字を文字参照・参照リンク・画像でも拒否する", async () => {
  for (const code of [9, 10, 13]) {
    const url = `/&#${code};example.com`;
    for (const body of [`[リンク](${url})`, `![画像](<${url}>)`, `[リンク][r]\n\n[r]: ${url}`]) {
      const options = await fixture(body);
      await expect(getServices(options)).rejects.toBeInstanceOf(ContentError);
      await expect(getService("missing", options)).rejects.toThrow("sample.md");
      await expect(getCases(options)).rejects.toThrow("sample.md");
    }
  }
  for (const char of ["\t", "\u0001", "\u007f"]) {
    await expect(getServices(await fixture(`[リンク](</${char}example.com>)`))).rejects.toThrow(ContentError);
  }
});

test("制御文字に似た安全な文字参照とコード表記は許可する", async () => {
  // 無効な制御文字の文字参照は CommonMark が置換文字にする。
  for (const body of ["[リンク](/&#97;)", "[リンク](/a&#9;b)", "`[リンク](/&#9;example.com)`", "[リンク](/&#0;)", "[リンク](/&#1;)"]) {
    expect(await getServices(await fixture(body))).toHaveLength(1);
  }
});

test("重複 YAML キーと過剰な別名展開を拒否し、原稿をエラーに含めない", async () => {
  for (const metadata of ["title: 秘密の原稿\n", "dummy: &a [*a]\n"]) {
    const options = await fixture("本文", metadata);
    const error = await getServices(options).catch((error: unknown) => error);
    expect(error).toBeInstanceOf(ContentError);
    expect((error as Error).message).toContain("sample.md");
    expect((error as Error).message).not.toContain("秘密の原稿");
  }
});

test("同じフォルダの編集を次の読込と個別取得に反映する", async () => {
  const options = await fixture("本文");
  expect((await getServices(options))[0].summary).toBe("要約");
  await writeFile(join(options.contentDir, "services/sample.md"),
    "---\nid: sample\ntitle: 題名\nsummary: 更新後\norder: 0\npublished: true\n---\n新しい本文\n");
  expect((await getServices(options))[0].summary).toBe("更新後");
  expect((await getService("sample", options))?.summary).toBe("更新後");
});
