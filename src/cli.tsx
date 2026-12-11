// 原稿（Markdown）を、1ファイルの HTML にするコマンド。
//
// 使い方:
//   node render.mjs <入力.md> <出力.html> [--date YYYY-MM-DD] [--theme plain-ui|html|dads] [--footer 文]
//
// build.mjs が、このファイルを React と各テーマ（CSS とページの外枠も）ごと1ファイルの render.mjs にまとめる。
// 使う側は Node.js だけで動かせ、npm のパッケージも、ほかのファイルも要らない。
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { renderMarkdown } from "./react/render.js";
import type { Theme } from "./react/theme.js";
import { dadsTheme } from "./themes/dads/index.js";
import { htmlTheme } from "./themes/html/index.js";
import { plainUiTheme } from "./themes/plain-ui/index.js";

const THEMES: Record<string, Theme> = { [plainUiTheme.name]: plainUiTheme, [htmlTheme.name]: htmlTheme, [dadsTheme.name]: dadsTheme };
const USAGE = `使い方: node render.mjs <入力.md> <出力.html> [--date YYYY-MM-DD] [--theme ${Object.keys(THEMES).join("|")}] [--footer 文]`;

function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** `--name 値` を args から取り除いて返す */
function takeOption(args: string[], name: string): string | undefined {
  const at = args.indexOf(name);
  if (at < 0) return undefined;
  const value = args[at + 1] ?? "";
  args.splice(at, 2);
  return value;
}

function main(argv: string[]): number {
  const args = [...argv];
  const date = takeOption(args, "--date") ?? today();
  const theme = THEMES[takeOption(args, "--theme") ?? plainUiTheme.name];
  const footer = takeOption(args, "--footer");
  if (args.length !== 2 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !theme) {
    console.error(USAGE);
    return 2;
  }
  const [src, dst] = args;
  if (!existsSync(src)) {
    console.error(`見つからない：${src}`);
    return 2;
  }
  const { html, sections, sources } = renderMarkdown(readFileSync(src, "utf8"), { theme, date, footer });
  writeFileSync(dst, html, "utf8");
  console.log(`書き出し：${dst}（節 ${sections}個、出典 ${sources}件、テーマ ${theme.name}）`);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
