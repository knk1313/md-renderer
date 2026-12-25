// dist/render.mjs（npm run build で作ったもの）の動作を確かめる。
// 題材は架空のもの（test/fixtures/）を使う。
// 実行：npm run build のあと npm test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";

const root = new URL("../", import.meta.url).pathname;
const script = join(root, "dist", "render.mjs");
const fixtures = join(root, "test", "fixtures");

function render(md, ...opts) {
  const dir = mkdtempSync(join(tmpdir(), "render-test-"));
  try {
    const src = join(dir, "r.md");
    const out = join(dir, "r.html");
    writeFileSync(src, md);
    execFileSync(process.execPath, [script, src, out, "--date", "2026-12-02", ...opts], { stdio: "pipe" });
    return readFileSync(out, "utf8");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Tailwind が CSS に書くセレクターの形（記号の前に \ を付ける） */
function selector(cls) {
  return "." + cls.replace(/([^a-zA-Z0-9_-])/g, "\\$1");
}

const fixture = readFileSync(join(fixtures, "report.md"), "utf8");
const page = render(fixture);

/** ページに埋め込んだ CSS */
function styleOf(html) {
  return html.match(/<style>([\s\S]*)<\/style>/)[1];
}

describe("plain-ui のテーマ", () => {
  test("置き換えの印が残らない", () => {
    assert.ok(!page.includes("{{"));
  });

  test("題、リード文、作成日と出典の数", () => {
    assert.ok(page.includes("<title>さくら市のコミュニティバスは、利用者を増やせているか</title>"));
    assert.ok(page.includes('<h1 class="text-2xl font-semibold leading-normal">'));
    assert.ok(page.includes('text-muted-foreground">架空のさくら市'));
    assert.ok(page.includes("作成日：2026-12-02　出典：3件"));
  });

  test("節が4個以上なら目次を付ける", () => {
    assert.ok(page.includes('aria-label="目次"'));
    const short = render("# 題\n\n## 結論\n\n- a\n\n## 出典\n\n1. [x](https://example.com/)\n");
    assert.ok(!short.includes('aria-label="目次"'));
  });

  test("本文の出典の番号から、出典の一覧へ飛べる", () => {
    const targets = new Set([...page.matchAll(/href="#(src-\d+)"/g)].map((m) => m[1]));
    const ids = new Set([...page.matchAll(/id="(src-\d+)"/g)].map((m) => m[1]));
    assert.deepEqual([...targets].sort(), ["src-1", "src-2", "src-3"]);
    assert.deepEqual([...ids].sort(), [...targets].sort());
  });

  test("出典は新しいタブで開くリンクにし、サイトの名前を添える", () => {
    assert.match(page, /target="_blank" rel="noopener noreferrer" href="https:\/\/example\.com\/sakura\/plan\.pdf"/);
    assert.ok(page.includes('<span class="sr-only">（新しいタブで開く）</span>'));
    assert.ok(page.includes("さくら市、2026年3月（2026年12月1日に参照）"));
  });

  test("数値の列は右寄せにする", () => {
    assert.ok(page.includes('text-muted-foreground text-right">利用者</th>'));
    assert.ok(page.includes('text-muted-foreground text-left">年度</th>'));
    assert.ok(page.includes('tabular-nums">120,000人</td>'));
  });

  test("GitHub のアラートは Banner にする", () => {
    assert.ok(page.includes('class="flex items-start gap-2 text-sm leading-relaxed rounded-md p-4 bg-info-surface text-info-surface-foreground" role="status"'));
    assert.ok(page.includes("bg-warning-surface"));
    assert.ok(render("# 題\n\n> [!CAUTION]\n> 危ない\n").includes('role="alert"'));
  });

  test("原文の引用は、Card の中に Badge と文を置く", () => {
    assert.ok(page.includes('rounded-lg border bg-card p-4 text-card-foreground"><figure'));
    assert.ok(page.includes(">原文</span>"));
  });

  test("2段の箇条書き", () => {
    assert.match(page, /<li>西部：.*?<ul class="max-w-prose[^"]*list-disc/);
  });

  test("色は plain-ui の変数で、ライトとダークがある", () => {
    assert.ok(page.includes("--background:"));
    assert.match(page, /@media \(prefers-color-scheme: ?dark\)/);
    assert.match(page, /:root\[data-theme=["']?dark["']?\]/);
    assert.ok(page.includes('<body class="bg-background font-sans text-foreground">'));
  });
});

describe("CSS", () => {
  test("HTML に出たクラスは、すべて CSS に定義がある", () => {
    const css = styleOf(page);
    const extra = render(
      "# 題\n\n" +
        ["NOTE", "TIP", "IMPORTANT", "WARNING", "CAUTION"].map((k) => `> [!${k}]\n> x\n\n`).join("") +
        "> 補足：x\n\n> 論文外の補足：x\n\n> 原文：\"x\"\n\n`code`\n\n```\nblock\n```\n\n---\n\n#### 小\n\n本文〔p.5〕\n",
    );
    const classes = new Set();
    for (const html of [page, extra]) {
      for (const m of html.matchAll(/class="([^"]+)"/g)) m[1].split(/\s+/).forEach((c) => classes.add(c));
    }
    // lucide の付ける lucide-* は、アイコンを見分けるための名前で、見た目のクラスではない
    const missing = [...classes].filter((c) => !c.startsWith("lucide") && !css.includes(selector(c))).sort();
    assert.deepEqual(missing, []);
  });

  test("書体のパッケージのファイルを読みに行かない", () => {
    const css = styleOf(page);
    assert.ok(!css.includes("@fontsource"));
    assert.ok(!/url\(\.\/files\//.test(css));
  });
});

describe("行内の記法", () => {
  test("HTML のタグは文字として出す", () => {
    const html = render("# <script>x</script>\n\n本文に<b>タグ</b>と a&b\n");
    assert.ok(!html.includes("<script>x"));
    assert.ok(html.includes("&lt;b&gt;タグ&lt;/b&gt;"));
    assert.ok(html.includes("a&amp;b"));
  });

  test("URL の & は1回だけ文字参照にする", () => {
    assert.ok(render("# 題\n\n[x](https://example.com/?a=1&b=2)\n").includes('href="https://example.com/?a=1&amp;b=2"'));
  });

  test("角かっこを含む文字と、丸かっこを含む URL のリンク", () => {
    const wiki = "https://en.wikipedia.org/wiki/Tree_(data_structure)";
    const out = render(
      `# [[資料] 題](https://example.com/)\n\n## 本文\n\n[[2401.01234] A Paper](https://arxiv.org/abs/2401.01234)と[木](${wiki})と[\\[1\\] b](https://example.com/b)。\n\n` +
        `## 出典\n\n1. [[2401.01234] A Paper](https://arxiv.org/abs/2401.01234) — arXiv\n2. [木](${wiki}) — Wikipedia\n`,
      "--theme",
      "html",
    );
    const paper = '<a href="https://arxiv.org/abs/2401.01234" target="_blank" rel="noopener noreferrer">[2401.01234] A Paper</a>';
    const tree = `<a href="${wiki}" target="_blank" rel="noopener noreferrer">木</a>`;
    assert.ok(out.includes("<title>[資料] 題</title>"));
    assert.ok(out.includes(`<p>${paper}と${tree}と<a href="https://example.com/b" target="_blank" rel="noopener noreferrer">[1] b</a>。</p>`));
    assert.ok(out.includes(`<li id="src-1">${paper}<br/>arXiv</li><li id="src-2">${tree}<br/>Wikipedia</li>`));
  });

  test("裸の URL は、文の記号や出典の番号の手前で終わる", () => {
    const url = "https://example.com/a_(b)";
    const link = `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`;
    for (const [before, after] of [["(", ")を見る"], ["", ". Next"], ["", ", and"], ["", "（資料）"]]) {
      const out = render(`# 題\n\n## 節\n\n${before}${url}${after}\n`, "--theme", "html");
      assert.ok(out.includes(`<p>${before}${link}${after}</p>`), before + after);
    }
    const cited = render(`# 題\n\n## 節\n\n${url}〔1〕\n`, "--theme", "html");
    assert.ok(cited.includes(`<p>${link}〔<a href="#src-1">1</a>〕</p>`));
  });

  test("根拠の場所", () => {
    assert.ok(render("# 題\n\n本文〔p.5 §3.2〕\n").includes('<span class="text-sm text-muted-foreground">〔p.5 §3.2〕</span>'));
  });

  test("コードの中は、ほかの記法として読まない", () => {
    const html = render("# 題\n\n`**a** [b](https://x.example/)` と **c**\n");
    assert.ok(html.includes(">**a** [b](https://x.example/)</code>"));
    assert.ok(html.includes('<strong class="font-semibold">c</strong>'));
  });

  test("置き換えの $ を、そのまま出す", () => {
    assert.ok(render("# 題\n\n料金は $& と $1 です\n").includes("料金は $&amp; と $1 です"));
  });
});

describe("素の HTML のテーマ", () => {
  const bare = render(fixture, "--theme", "html");

  test("クラスも CSS も持たない", () => {
    assert.ok(!bare.includes("class="));
    assert.ok(!bare.includes("<style>"));
  });

  test("文書の組み立ては plain-ui のテーマと同じ", () => {
    const ids = (html) => [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    const hrefs = (html) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(ids(bare), ids(page));
    assert.deepEqual(hrefs(bare), hrefs(page).filter((h) => !h.startsWith("https://fonts.")));
    assert.ok(bare.includes("<title>さくら市のコミュニティバスは、利用者を増やせているか</title>"));
    assert.ok(bare.includes("作成日：2026-12-02　出典：3件"));
  });

  test("数値の列は右寄せにする", () => {
    assert.ok(bare.includes('<td style="text-align:right">120,000人</td>'));
  });

  test("注意書きは種類の名前を添える", () => {
    assert.ok(bare.includes('<aside role="note"><p><strong>メモ</strong></p>'));
    assert.ok(render("# 題\n\n> [!CAUTION]\n> 危ない\n", "--theme", "html").includes('<aside role="alert">'));
  });
});

describe("DADS のテーマ", () => {
  const dads = render(fixture, "--theme", "dads");
  const css = styleOf(dads);

  test("置き換えの印が残らない", () => {
    assert.ok(!dads.includes("{{"));
  });

  test("文書の組み立ては plain-ui のテーマと同じ", () => {
    const ids = (html) => [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    const hrefs = (html) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(ids(dads), ids(page));
    assert.deepEqual(
      hrefs(dads).filter((h) => !h.startsWith("https://fonts.")),
      hrefs(page).filter((h) => !h.startsWith("https://fonts.")),
    );
    assert.ok(dads.includes("<title>さくら市のコミュニティバスは、利用者を増やせているか</title>"));
    assert.ok(dads.includes("作成日：2026-12-02　出典：3件"));
  });

  test("色は DADS の値で、ライトとダークがある", () => {
    assert.ok(css.includes("--color-primary: #0017c1;"));
    assert.ok(css.includes("prefers-color-scheme: dark"));
  });

  test("HTML に出たクラスは、すべて CSS に定義がある", () => {
    const classes = new Set([...dads.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)));
    const missing = [...classes].filter((c) => !css.includes(`.${c}`));
    assert.deepEqual(missing, []);
  });

  test("数値の列は右寄せにし、1列目は行の見出しにする", () => {
    assert.ok(dads.includes('<th scope="col" class="num">利用者</th>'));
    assert.match(dads, /<td class="num">120,000人<\/td>/);
    assert.ok(dads.includes('<th scope="row">'));
  });

  test("目次がないときは1段にする", () => {
    assert.ok(dads.includes('<div class="layout">'));
    assert.ok(render("# 題\n\n## 結論\n\n- a\n", "--theme", "dads").includes('<div class="layout layout--single">'));
  });

  test("原文の引用と、論文外の補足", () => {
    const md = '# 題\n\n> 原文："We propose a method."\n\n> 論文外の補足：一般論である。\n\n根拠〔p.5 §3.2〕\n';
    const out = render(md, "--theme", "dads");
    assert.ok(out.includes('<span class="quote-label">原文</span><p class="quote-text" lang="en">'));
    assert.ok(out.includes('<div class="note" role="note"><span class="note-label">論文外の補足</span><p>一般論である。</p></div>'));
    assert.ok(out.includes('<span class="cite">〔p.5 §3.2〕</span>'));
  });
});

describe("原稿の読み方", () => {
  test("番号のあとに空白がない行が2行以上続けば、番号付きの箇条書きにする", () => {
    const out = render("# 題\n\n## 手順\n\n1.読む\n2．書く\n3)直す\n", "--theme", "html");
    assert.ok(out.includes("<ol><li>読む</li><li>書く</li><li>直す</li></ol>"));
  });

  test("1行だけのときと、数字の続き（1.5倍）は段落のまま", () => {
    const out = render("# 題\n\n## 結果\n\n1.読む\n\n1.5倍になった\n2.5倍になった\n", "--theme", "html");
    assert.ok(out.includes("<p>1.読む</p>"));
    assert.ok(!out.includes("<ol>"));
  });

  test("空行やコードで分かれた番号付きの箇条書きは、書いた番号から続ける", () => {
    const md = "# 題\n\n## 手順\n\n1. 入れる\n\n```\nnpm ci\n```\n\n2. 動かす\n3. 確かめる\n\n- 記号\n  4. 入れ子\n";
    const html = render(md, "--theme", "html");
    assert.ok(html.includes("<ol><li>入れる</li></ol>"));
    assert.ok(html.includes('<ol start="2"><li>動かす</li><li>確かめる</li></ol>'));
    assert.ok(html.includes('<ul><li>記号<ol start="4"><li>入れ子</li></ol></li></ul>'));
    assert.ok(render(md, "--theme", "dads").includes('<ol start="2">'));
    assert.match(render(md), /<ol class="[^"]*list-decimal[^"]*" start="2"><li>動かす/);
  });

  test("出典の一覧の番号は、項目の間に空行があっても本文の番号と合う", () => {
    const md = "# 題\n\n## 結論\n\na〔2〕\n\n## 出典\n\n1. [x](https://example.com/x)\n\n2. [y](https://example.com/y)\n";
    assert.match(render(md, "--theme", "html"), /<ol start="2"><li id="src-2">/);
    assert.match(render(md, "--theme", "dads"), /<ol class="sources" start="2"><li id="src-2">/);
    assert.match(render(md), /<ol class="[^"]*list-decimal[^"]*" start="2"><li id="src-2"/);
  });

  test("コードブロックの中は直さない", () => {
    const out = render("# 題\n\n## コード\n\n```\n1.a\n2.b\n```\n", "--theme", "html");
    assert.ok(out.includes("<code>1.a\n2.b</code>"));
  });

  test("箇条書きの項目の中のコードブロックは、改行を保ったコードとして項目の中に置く", () => {
    const md = "# 題\n\n## 手順\n\n1. 入れる\n   ```bash\n   npm ci\n\n     # 字下げ\n   - x\n   ```\n   終わるまで待つ\n2. 動かす\n";
    const html = render(md, "--theme", "html");
    assert.ok(html.includes("<ol><li>入れる<pre><code>npm ci\n\n  # 字下げ\n- x</code></pre><p>終わるまで待つ</p></li><li>動かす</li></ol>"));
    assert.ok(render(md, "--theme", "dads").includes("<li>入れる<pre><code>npm ci\n"));
    assert.match(render(md), /<li>入れる<pre class="[^"]*"><code>npm ci\n/);
  });

  test("入れ子の箇条書きのコードブロックは、字下げが合う項目に付ける", () => {
    const out = render("# 題\n\n## 節\n\n- 親\n  - 子\n    ```\n    a\n    ```\n  ```\n  b\n  ```\n- 次\n", "--theme", "html");
    assert.ok(out.includes("<ul><li>親<ul><li>子<pre><code>a</code></pre></li></ul><pre><code>b</code></pre></li><li>次</li></ul>"));
  });

  test("箇条書きの記号と同じ行で始まるコードブロックも、閉じるところまでをコードにする", () => {
    const out = render("# 題\n\n## 節\n\n- ```\n  a\n  ```\n- 次\n\n段落\n", "--theme", "html");
    assert.ok(out.includes("<ul><li><pre><code>a</code></pre></li><li>次</li></ul><p>段落</p>"));
  });

  test("空行のあとの字下げしたコードブロックは、``` と同じ深さまでの字下げを取り除く", () => {
    const out = render("# 題\n\n## 節\n\n1. a\n\n   ```\n   if x:\n       y\n   ```\n\n2. b\n", "--theme", "html");
    assert.ok(out.includes('</ol><pre><code>if x:\n    y</code></pre><ol start="2">'));
  });

  test("段落の直後の行の案内のコメントと区切り線を、本文に出さない", () => {
    const out = render("# 題\n\n## 節\n\n段落1\n<!-- 案内\n2行目 -->\n段落2\n---\n段落3\n***\n", "--theme", "html");
    assert.ok(out.includes("</h2><p>段落1</p><p>段落2</p><hr/><p>段落3</p><hr/></section>"));
  });

  test("表の区切りの行は、ハイフンの数や位置の指定に関わらず、データの行にしない", () => {
    for (const rule of ["|-|-|", "| -- | -: |", "|:-:|:-:|", "|---|---"]) {
      const out = render(`# 題\n\n## 節\n\n| a | b |\n${rule}\n| x | 1 |\n`, "--theme", "html");
      assert.match(out, /<tbody><tr><td>x<\/td><td[^>]*>1<\/td><\/tr><\/tbody>/, rule);
    }
    const noRule = render("# 題\n\n## 節\n\n| a | b |\n| - | 1 |\n", "--theme", "html");
    assert.match(noRule, /<tbody><tr><td>-<\/td><td[^>]*>1<\/td><\/tr><\/tbody>/);
  });

  test("論文外の補足は、それを見出しにした注意書きにする", () => {
    const md = "# 題\n\n## 補足\n\n> 論文外の補足：一般論である。\n";
    assert.ok(render(md, "--theme", "html").includes('<aside role="note"><p><strong>論文外の補足</strong></p><p>一般論である。</p></aside>'));
    assert.ok(render(md).includes("<p>論文外の補足：一般論である。</p>"));
  });
});

describe("ページの最後の注記（--footer）", () => {
  const md = "# 題\n\n## 結論\n\n- a\n";
  const footer = "括弧は根拠の場所を示します。**原文**で確かめてください。";

  test("指定しなければ置かない", () => {
    assert.ok(!render(md, "--theme", "dads").includes("<footer"));
  });

  test("どのテーマでも、行内の記法を読んでページの最後に置く", () => {
    assert.ok(render(md, "--theme", "dads", "--footer", footer).includes('<footer class="page"><p>括弧は根拠の場所を示します。<strong>原文</strong>で確かめてください。</p></footer>'));
    assert.ok(render(md, "--theme", "html", "--footer", footer).includes("<footer><p><small>括弧は根拠の場所を示します。<strong>原文</strong>"));
    assert.match(render(md, "--footer", footer), /<footer><p class="text-xs text-muted-foreground">括弧は根拠の場所を示します。<strong[^>]*>原文<\/strong>/);
  });
});

describe("コマンド", () => {
  test("知らないテーマは終了コード2", () => {
    assert.throws(() => render("# 題\n", "--theme", "none"), (e) => e.status === 2);
  });

  test("引数が足りないと終了コード2", () => {
    assert.throws(() => execFileSync(process.execPath, [script], { stdio: "pipe" }), (e) => e.status === 2);
  });

  test("原稿がないと終了コード2", () => {
    assert.throws(
      () => execFileSync(process.execPath, [script, "/nonexistent.md", "/tmp/x.html"], { stdio: "pipe" }),
      (e) => e.status === 2,
    );
  });
});
