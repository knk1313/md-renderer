# md-renderer

Markdownの原稿を、1ファイルのHTMLにする。見た目は「テーマ」として差し替えられ、plain-uiはテーマの1つである。

もとはresearch-reportの`renderer/`で、plain-uiに依存する部分をテーマに切り出して作り直した。

## 構成

```mermaid
flowchart LR
  MD[原稿.md] --> P["core/parse.ts<br/>ブロックに分ける"]
  P --> D["react/Document.tsx<br/>組み立て（並び、id、リンク先）"]
  D --> T{テーマの部品}
  T --> PU["themes/plain-ui"]
  T --> H["themes/html"]
  T --> DA["themes/dads"]
  PU --> HTML[1ファイルのHTML]
  H --> HTML
  DA --> HTML
```

| 層 | 依存してよいもの | 持つもの |
| --- | --- | --- |
| `src/core/` | なし | 原稿の形（AST）、ブロックと行内の記法の読み方 |
| `src/react/` | React、`core/` | テーマの決まり（`Theme`）と、文書の組み立て |
| `src/themes/*/` | React、`react/`、各UIライブラリ | 見た目のすべて（部品、クラス、CSS、ページの外枠） |

`@knk1313/plain-ui`を読むのは`src/themes/plain-ui/`だけである。`npm run check:deps`で確かめる。版は、GitHub Actions（`update-plain-ui.yml`）が毎日、検査を通してから最新に上げる。スキルに置いた`render.mjs`は変わらないので、作り直すまで前の版のままになる。

```
md-renderer/
├── build.mjs               # dist/render.mjs を1ファイルにまとめる（CSS と外枠も埋め込む）
├── scripts/
│   └── check-deps.mjs      # 層の依存の決まりを確かめる
├── src/
│   ├── index.ts            # ライブラリの入り口（テーマは含めない）
│   ├── cli.tsx             # コマンド
│   ├── core/
│   │   ├── ast.ts          # 原稿の形
│   │   ├── parse.ts        # ブロックの記法
│   │   └── inline.ts       # 行内の記法
│   ├── react/
│   │   ├── theme.ts        # テーマが用意する部品の決まり
│   │   ├── Document.tsx    # 組み立て
│   │   └── render.tsx      # 原稿 → HTML の文字列
│   └── themes/
│       ├── plain-ui/       # index.tsx、theme.css（Tailwind の入り口）、page.html
│       ├── html/           # クラスを持たない素の HTML
│       └── dads/           # デジタル庁デザインシステム（DADS）の見た目。index.tsx、page.html（CSS を含む外枠）
└── test/
```

## 使い方

```bash
npm ci
npm run build          # dist/render.mjs を作る
node dist/render.mjs 原稿.md 出力.html [--date YYYY-MM-DD] [--theme plain-ui|html|dads] [--footer 文]
```

`--footer`には、ページの最後に置く注記を渡す。行内の記法（太字、リンクなど）を書ける。

スキルなどに置くときは、書き出し先を渡す。`render.mjs`は1ファイルで動き、ほかのファイルを読まない。先頭の行に、作ったmd-rendererの版（`package.json`の`version`）を書く。

```bash
node build.mjs --out ../research-report/skills/research-report/scripts
node build.mjs --check --out ../research-report/skills/research-report/scripts
```

## テーマ

| 名前 | 見た目 |
| --- | --- |
| `plain-ui` | plain-uiの部品とTailwindのCSS。何も指定しないときはこれになる |
| `html` | クラスもCSSも持たない素のHTML |
| `dads` | デジタル庁デザインシステム（DADS）の色と文字。paper-analysisの`render_html.py`と同じ見た目で、目次は横に固定する |

## テーマを足す

`src/react/theme.ts`の`Theme`を満たすものを`src/themes/<名前>/index.tsx`に書き、`src/cli.tsx`の`THEMES`に足す。手本は`src/themes/html/`である。

## 記法

| 記法 | 意味 |
| --- | --- |
| `#` | 題。直後の段落はリード文 |
| `##` | 節。4つ以上で目次を付ける。`## 出典`の下の箇条書きは出典の一覧 |
| `###`、`####` | 小見出し |
| 段落、箇条書き（2段まで）、表、コード、`---` | そのまま。コードは、字下げして箇条書きの項目の中にも置ける |
| `1.読む`のように番号のあとに空白がない行 | 2行以上続けば番号付きの箇条書き。1行だけなら段落 |
| `> [!NOTE]`など（GitHubのアラート5種類） | 注意書き |
| `> 補足：`、`> 論文外の補足：` | 中立の注意書き、「論文外の補足」を見出しにした警告の注意書き |
| `> 原文：`、ふつうの`>` | 引用 |
| `〔1〕`、`〔1、3〕` | 出典の番号（一覧へのリンク） |
| `〔p.5 §3.2〕` | 根拠の場所 |
| `` `code` ``、`**太字**`、`[文字](URL)`、裸のURL | 行内の記法 |

## 確かめる

```bash
npm run check:types && npm run check:deps && npm run lint && npm run build && npm test
```
