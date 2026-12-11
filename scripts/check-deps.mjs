// 層の決まりを確かめる。
// - src/core/ は、React にも UI ライブラリにも依存しない
// - @knk1313/plain-ui を読むのは、src/themes/plain-ui/ だけ
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const src = join(root, "src");
const IMPORT = /(?:from|import)\s*["']([^"']+)["']/g;

function* files(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* files(p);
    else if (/\.tsx?$/.test(e.name)) yield p;
  }
}

const errors = [];
for (const file of files(src)) {
  const rel = relative(src, file);
  for (const [, spec] of readFileSync(file, "utf8").matchAll(IMPORT)) {
    if (rel.startsWith("core/") && !spec.startsWith(".")) errors.push(`${rel}：core は外のパッケージを読まない（${spec}）`);
    if (rel.startsWith("core/") && /\/(react|themes)\//.test(spec)) errors.push(`${rel}：core は react/ と themes/ を読まない（${spec}）`);
    if (spec.startsWith("@knk1313/plain-ui") && !rel.startsWith("themes/plain-ui/")) {
      errors.push(`${rel}：plain-ui を読むのは themes/plain-ui/ だけ（${spec}）`);
    }
  }
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log("層の依存は決まりどおり");
}
