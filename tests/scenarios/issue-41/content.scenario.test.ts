import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";

// Next のビルド以外では例外を投げる目印なので、検査では空にする。
vi.mock("server-only", () => ({}));

type Item = { id: string; title: string; summary: string; order: number; published: boolean; bodyMarkdown: string };
type Options = { contentDir?: string };
type Content = {
  getServices(options?: Options): Promise<Item[]>;
  getService(id: string, options?: Options): Promise<Item | null>;
  getCases(options?: Options): Promise<Item[]>;
  ContentError: new (...args: never[]) => Error;
};
type Kind = "services" | "cases";
const kinds: Kind[] = ["services", "cases"];
const entry = new URL("../../../lib/content.ts", import.meta.url);
const directories: string[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  vi.resetModules();
  await Promise.all(directories.splice(0).map((path) => rm(path, { recursive: true, force: true })));
});

async function load(): Promise<Content> {
  // 実装前は import エラーではなく検査失敗にする。変数で渡し、型検査でも未作成の入口を解決させない。
  expect(existsSync(entry)).toBe(true);
  return await import(/* @vite-ignore */ entry.href) as Content;
}

// 呼び出しごとに別のフォルダを使い、実装が同じフォルダの結果を保持しても検査に影響させない。
async function contentDir(files: Record<string, string> = {}) {
  const root = await mkdtemp(join(tmpdir(), "issue-41-"));
  directories.push(root);
  for (const [path, source] of Object.entries(files)) {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), source);
  }
  return root;
}

const base = { id: "target", title: "題名", summary: "要約", order: 1, published: true };

// JSON の値はそのまま YAML の値になる。undefined の項目は書かない。
function doc(fields: Record<string, unknown> = {}, body = "本文です。") {
  const lines = Object.entries({ ...base, ...fields })
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`);
  return `---\n${lines.join("\n")}\n---\n\n${body}\n`;
}

function list(content: Content, kind: Kind, dir: string) {
  return kind === "services" ? content.getServices({ contentDir: dir }) : content.getCases({ contentDir: dir });
}

async function expectAccepted(content: Content, source: string) {
  for (const kind of kinds) {
    const dir = await contentDir({ [`${kind}/target-file.md`]: source });
    expect((await list(content, kind, dir)).map((item) => item.id), source).toEqual(["target"]);
  }
}

async function expectContentError(content: Content, read: Promise<unknown>, files: string[], label: string) {
  const error = await read.then(() => undefined, (reason: unknown) => reason);
  expect(error, label).toBeInstanceOf(content.ContentError);
  expect((error as Error).name, label).toBe("ContentError");
  expect(files.some((file) => (error as Error).message.includes(file)), label).toBe(true);
}

// 正しいファイルを並べて置き、不正な1件が黙って除外されるのも、全体の失敗と区別する。
async function expectRejected(content: Content, source: string) {
  const good = doc({ id: "good", order: 99 });
  for (const kind of kinds) {
    const dir = await contentDir({ [`${kind}/good-file.md`]: good, [`${kind}/target-file.md`]: source });
    await expectContentError(content, list(content, kind, dir), ["target-file.md"], source);
    if (kind === "services") {
      // 不在の ID でも、null を返す前に全ファイルを検証する。
      for (const id of ["good", "missing"]) {
        await expectContentError(content, content.getService(id, { contentDir: dir }), ["target-file.md"], source);
      }
    }
  }
}

test("公開データだけを順序どおりに返す", async () => {
  const content = await load();
  for (const kind of kinds) {
    const dir = await contentDir({
      [`${kind}/a.md`]: doc({ id: "third", order: 10 }),
      [`${kind}/b.md`]: doc({ id: "second-2", order: 2, title: "二番目", summary: "二番目の要約" }, "二番目の**本文**"),
      [`${kind}/c.md`]: doc({ id: "first", order: 0 }),
      [`${kind}/d.md`]: doc({ id: "hidden", order: 3, published: false }),
      [`${kind}/e.md`]: doc({ id: "unspecified", order: 4, published: undefined }),
    });
    const items = await list(content, kind, dir);
    expect(items.map((item) => item.id)).toEqual(["first", "second-2", "third"]);
    expect(items[1]).toMatchObject({ title: "二番目", summary: "二番目の要約", order: 2, published: true });
    expect(items[1].bodyMarkdown.trim()).toBe("二番目の**本文**");
    // 人が書く形の YAML（引用符なし・単一引用符・複数行）も読める。
    const yaml = [
      "---", "# 編集メモ", "id: target", "title: 引用符なしの題名", "summary: |-", "  1行目", "  2行目",
      "order: 1", "published: true", "---", "", "## 見出し", "", "本文", "",
    ].join("\n");
    const yamlDir = await contentDir({
      [`${kind}/a.md`]: yaml,
      [`${kind}/b.md`]: yaml.replace("id: target", "id: 'quoted'").replace("引用符なしの題名", "'題名: It''s'")
        .replace("summary: |-", "summary: >-").replace("order: 1", "order: 2"),
    });
    const [plain, quoted] = await list(content, kind, yamlDir);
    expect(plain).toMatchObject({ id: "target", title: "引用符なしの題名", summary: "1行目\n2行目", order: 1, published: true });
    expect(plain.bodyMarkdown.trim()).toBe("## 見出し\n\n本文");
    expect(quoted).toMatchObject({ id: "quoted", title: "題名: It's", summary: "1行目 2行目", order: 2 });
    // 他方の種類へ混ざらない。
    expect(await list(content, kind === "services" ? "cases" : "services", dir)).toEqual([]);
    if (kind === "services") {
      expect(await content.getService("second-2", { contentDir: dir })).toEqual(items[1]);
      for (const id of ["hidden", "unspecified", "missing"]) {
        expect(await content.getService(id, { contentDir: dir })).toBeNull();
      }
    }
  }
});

test("型の不正を拒否する", async () => {
  const content = await load();
  await expectAccepted(content, doc({ order: 0 }));
  const invalid: Record<string, unknown>[] = [
    { id: 123 }, { id: "Target" }, { id: "a_b" }, { id: "a b" }, { id: "../a" }, { id: "題名" },
    { title: 123 }, { title: ["題名"] }, { summary: true }, { summary: { text: "要約" } },
    { order: "1" }, { order: 1.5 }, { order: -1 }, { order: true }, { order: null },
    { published: "true" }, { published: 1 }, { published: [true] },
    { published: false, dummy: "true" }, { published: false, dummy: 1 },
  ];
  for (const fields of invalid) await expectRejected(content, doc(fields));
  for (const source of [
    "本文だけ\n", "---\n---\n本文\n", "---\n- id\n- title\n---\n本文\n",
    doc().replace('title: "題名"', 'title: "閉じない'),
    doc().replace('title: "題名"', "title: [閉じない"),
  ]) await expectRejected(content, source);
});

test("必須項目の欠落・空・未知の項目を非公開でも拒否する", async () => {
  const content = await load();
  await expectAccepted(content, doc());
  for (const published of [true, false, undefined]) {
    for (const key of ["id", "title", "summary", "order"]) {
      await expectRejected(content, doc({ published, [key]: undefined }));
    }
    for (const key of ["id", "title", "summary"]) await expectRejected(content, doc({ published, [key]: "" }));
    await expectRejected(content, doc({ published, publishd: true }));
    await expectRejected(content, doc({ published, extra: "x" }));
    await expectRejected(content, doc({ published }, ""));
    await expectRejected(content, doc({ published }, "  \n\n  "));
  }
});

test("同じ種類の中の ID と順序の重複を拒否する", async () => {
  const content = await load();
  for (const kind of kinds) {
    const valid = await contentDir({
      [`${kind}/one.md`]: doc({ id: "one", order: 1 }),
      [`${kind}/two.md`]: doc({ id: "two", order: 2 }),
    });
    expect((await list(content, kind, valid)).map((item) => item.id)).toEqual(["one", "two"]);
    for (const [first, second] of [[true, true], [true, false], [false, true], [false, false], [true, undefined]]) {
      for (const duplicate of [{ id: "one", order: 2 }, { id: "two", order: 1 }]) {
        const dir = await contentDir({
          [`${kind}/one.md`]: doc({ id: "one", order: 1, published: first }),
          [`${kind}/two.md`]: doc({ ...duplicate, published: second }),
        });
        const label = JSON.stringify({ kind, first, second, duplicate });
        await expectContentError(content, list(content, kind, dir), ["one.md", "two.md"], label);
        if (kind === "services") {
          await expectContentError(content, content.getService("one", { contentDir: dir }), ["one.md", "two.md"], label);
        }
      }
    }
  }
  // サービスと実績の間の重複は許可する。
  const shared = await contentDir({ "services/one.md": doc(), "cases/one.md": doc() });
  expect(await content.getServices({ contentDir: shared })).toHaveLength(1);
  expect(await content.getCases({ contentDir: shared })).toHaveLength(1);
});

test("raw HTML を拒否し、コード内の表記を許可する", async () => {
  const content = await load();
  for (const body of [
    "文中の `<div>` と `<!-- 例 -->`", "```html\n<script>alert(1)</script>\n```", "~~~\n<div></div>\n~~~",
    "段落\n\n    <div>字下げのコード</div>", "1 < 2 かつ 3 > 2", "\\<div>", "&lt;div&gt;",
    "## 見出し\n\n- **強調**\n- 項目",
  ]) await expectAccepted(content, doc({}, body));
  for (const body of [
    "<div>本文</div>", "文中の <span>タグ</span>", "<!-- コメント -->", "文中の <!-- コメント --> です",
    "<script>alert(1)</script>", "改行<br>します", "改行<br/>します", '<img src="/a.png" onerror="alert(1)">',
    "- 項目 <b>強調</b>", "> <div>引用</div>", "文中の </b> です", "<span\nclass=\"a\">複数行</span>",
    "`<b>` と <b>本物</b>", "```\n<b>\n```\n\n<b>本物</b>", "<!DOCTYPE html>", "文中の <?xml a?> です",
  ]) {
    await expectRejected(content, doc({}, body));
    await expectRejected(content, doc({ published: false }, body));
  }
  for (const value of ["<b>強調</b>", "前 <br> 後", '<img src="/a.png" onerror="alert(1)">', "<script>alert(1)</script>"]) {
    await expectRejected(content, doc({ title: value }));
    await expectRejected(content, doc({ summary: value }));
  }
});

test("許可した URL だけを通す", async () => {
  const content = await load();
  const allowed = [
    "https://example.com/a?b=1#c", "HTTPS://example.com", "mailto:info@example.com", "tel:+81300000000",
    "/", "/services", "/a//b", "/a?b=1#c", "#contact",
  ];
  const rejected = [
    "javascript:alert(1)", "JaVaScRiPt:alert(1)", "&#106;avascript:alert(1)", "javascript&colon;alert(1)",
    "data:text/html,x", "vbscript:x", "file:///etc/hosts", "http://example.com", "HTTP://example.com", "ftp://example.com",
    "//example.com", "/&#47;example.com", "&#47;/example.com",
    "/\\example.com", "/\\\\example.com", "/&#92;example.com", "&#47;\\example.com",
    "services", "./services", "../services",
  ];
  const forms = (url: string) => [
    `[文字](${url})`, `![画像](${url})`, `[文字](<${url}> "題")`,
    `[文字][r]\n\n[r]: ${url}`, `![画像][r]\n\n[r]: ${url}`, `[r][]\n\n[r]: ${url}`, `[r]\n\n[r]: ${url}`,
    `- 項目\n  - [文字](${url})`, `> [文字](${url})`, `[![画像](${url})](https://example.com)`,
    `[安全](https://example.com) と [文字](${url})`,
  ];
  for (const url of allowed) for (const body of forms(url)) await expectAccepted(content, doc({}, body));
  for (const url of rejected) for (const body of forms(url)) await expectRejected(content, doc({}, body));
  for (const body of ["<https://example.com>", "<mailto:info@example.com>", "<info@example.com>", "<tel:+81300000000>",
    "`[文字](javascript:alert(1))`", "```\n[文字](http://example.com)\n```"]) {
    await expectAccepted(content, doc({}, body));
  }
  for (const body of ["<javascript:alert(1)>", "<JAVASCRIPT:alert(1)>", "<http://example.com>", "<data:text/html,x>",
    "<file:///etc/hosts>"]) {
    await expectRejected(content, doc({}, body));
  }
  await expectRejected(content, doc({ published: false }, "[文字](javascript:alert(1))"));
}, 60_000);

test("ダミーを公開結果に出さず、0件なら空を返し、既定の content を読む", async () => {
  const content = await load();
  await expectAccepted(content, doc({ dummy: false }));
  await expectRejected(content, doc({ dummy: true, published: true }));
  for (const kind of kinds) {
    const dir = await contentDir({
      [`${kind}/real.md`]: doc({ id: "real", order: 1 }),
      [`${kind}/dummy-a.md`]: doc({ id: "dummy-a", order: 2, dummy: true, published: false }),
      [`${kind}/dummy-b.md`]: doc({ id: "dummy-b", order: 3, dummy: true, published: undefined }),
    });
    expect((await list(content, kind, dir)).map((item) => item.id)).toEqual(["real"]);
    if (kind === "services") {
      for (const id of ["dummy-a", "dummy-b"]) expect(await content.getService(id, { contentDir: dir })).toBeNull();
    }
    // フォルダがない場合と、.md がない場合。
    for (const empty of [await contentDir(), await contentDir({ [`${kind}/.gitkeep`]: "" })]) {
      expect(await list(content, kind, empty)).toEqual([]);
      expect(await content.getService("real", { contentDir: empty })).toBeNull();
    }
  }

  // リポジトリの実データも検証を通り、公開データだけになる。
  for (const items of [await content.getServices(), await content.getCases()]) {
    expect(items.every((item) => item.published === true)).toBe(true);
  }

  // 省略時は <process.cwd()>/content。モジュール評価時に場所を決める実装にも同じ条件を与える。
  const root = await contentDir({
    "content/services/a.md": doc({ id: "default-service" }),
    "content/cases/a.md": doc({ id: "default-case" }),
  });
  vi.resetModules();
  vi.spyOn(process, "cwd").mockReturnValue(root);
  const fresh = await load();
  expect((await fresh.getServices()).map((item) => item.id)).toEqual(["default-service"]);
  expect((await fresh.getService("default-service"))?.id).toBe("default-service");
  expect((await fresh.getCases()).map((item) => item.id)).toEqual(["default-case"]);
});

test("一覧と個別の要約が同じソースから変わる", async () => {
  const content = await load();
  for (const summary of ["変更前の要約", "変更後の要約"]) {
    const dir = await contentDir({
      "services/a.md": doc({ summary }),
      "services/b.md": doc({ id: "other", order: 2, summary: "別の要約" }),
    });
    const listed = await content.getServices({ contentDir: dir });
    expect(listed.find((item) => item.id === "target")?.summary).toBe(summary);
    expect((await content.getService("target", { contentDir: dir }))?.summary).toBe(summary);
    expect((await content.getService("other", { contentDir: dir }))?.summary).toBe("別の要約");
  }
});
