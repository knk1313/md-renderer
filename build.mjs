// 1ファイルで動く render.mjs を作る。
//
//   node build.mjs                    dist/render.mjs を書き出す
//   node build.mjs --out <フォルダー>   <フォルダー>/render.mjs に書き出す（スキルの scripts/ など）
//   node build.mjs --check [--out ..]  書き出したものが、いまの src と依存パッケージから作ったものと同じかを確かめる
//
// render.mjs には、React、各テーマ、テーマの CSS とページの外枠まで埋め込む。使う側は Node.js だけで動かせる。
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const check = args.includes("--check");
const outAt = args.indexOf("--out");
const outDir = resolve(outAt >= 0 ? args[outAt + 1] : join(here, "dist"));
const target = join(outDir, "render.mjs");

const { version } = JSON.parse(readFileSync(join(here, "package.json"), "utf8"));
const HEADER = `md-renderer ${version}（https://github.com/knk1313/md-renderer）から生成したファイル。手で直さない。md-renderer で node build.mjs を実行して作り直す`;

// --- plain-ui のテーマの CSS ---------------------------------------------------------------
// plain-ui の tokens.css から、書体のパッケージの読み込みと、すべての部品を読ませる @source を除く
// （src/themes/plain-ui/theme.css の説明）
function writePlainUiTokens() {
  const src = join(here, "node_modules", "@knk1313", "plain-ui", "tokens", "tokens.css");
  const lines = readFileSync(src, "utf8").split("\n");
  const drop = [/^@import "@fontsource-variable\/noto-sans-jp";$/, /^@source "\.\.\/dist";$/];
  for (const re of drop) {
    if (!lines.some((l) => re.test(l))) {
      throw new Error(`plain-ui の tokens.css に ${re} の行がない。plain-ui の書き方が変わったので、build.mjs を直す`);
    }
  }
  writeFileSync(join(here, "build", "tokens.css"), lines.filter((l) => !drop.some((re) => re.test(l))).join("\n"));
}

function buildPlainUiCss() {
  writePlainUiTokens();
  execFileSync(
    join(here, "node_modules", ".bin", "tailwindcss"),
    ["-i", join(here, "src", "themes", "plain-ui", "theme.css"), "-o", join(here, "build", "plain-ui.css"), "--minify"],
    { cwd: here, stdio: ["ignore", "ignore", "inherit"] },
  );
}

// --- render.mjs ---------------------------------------------------------------------------
async function buildScript(outfile) {
  mkdirSync(join(here, "build"), { recursive: true });
  buildPlainUiCss();
  await build({
    entryPoints: [join(here, "src", "cli.tsx")],
    outfile,
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node18",
    jsx: "automatic",
    minify: true,
    legalComments: "none",
    // テーマの CSS とページの外枠は、文字列として埋め込む
    loader: { ".css": "text", ".html": "text" },
    define: { "process.env.NODE_ENV": '"production"' },
    // React のサーバー向けのコードは CommonJS で、Node.js の組み込みのモジュールを require で読むので、ESM の中で require を使えるようにする
    banner: {
      js: `#!/usr/bin/env node\n// ${HEADER}\nimport { createRequire as __createRequire } from "node:module";\nconst require = __createRequire(import.meta.url);`,
    },
    logLevel: "warning",
  });
}

if (check) {
  const dir = mkdtempSync(join(tmpdir(), "md-renderer-build-"));
  try {
    const built = join(dir, "render.mjs");
    await buildScript(built);
    if (!existsSync(target) || readFileSync(built, "utf8") !== readFileSync(target, "utf8")) {
      console.error(`作り直しが要る：${target}\nnode build.mjs --out ${outDir} を実行する`);
      process.exitCode = 1;
    } else {
      console.log(`${target} は最新`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
} else {
  mkdirSync(outDir, { recursive: true });
  await buildScript(target);
  console.log(`書き出し：${target}`);
}
