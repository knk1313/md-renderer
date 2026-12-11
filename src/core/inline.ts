// 行内の記法を、InlineNode の並びにする。
// 前から順に、いちばん早く現れる記法を1つずつ読む。同じ位置で重なるときは、コード、リンク、裸の URL、
// 出典の番号、太字の順に先に読む。コードとリンクの中身は、ほかの記法として読まない。
import type { InlineNode } from "./ast.js";

const PATTERN = new RegExp(
  [
    "`(?<code>[^`]+)`",
    "\\[(?<linkText>[^\\]]+)\\]\\((?<linkHref>https?://[^)\\s]+|#[^)\\s]+)\\)",
    "(?<url>https?://[^\\s<>）」』、。]+)",
    "〔(?<ref>[^〕]+)〕",
    "\\*\\*(?<bold>.+?)\\*\\*",
  ].join("|"),
  "g",
);
const CITE_NUMS = /^\d+(\s*[、,]\s*\d+)*$/;

export function isExternal(href: string): boolean {
  return /^https?:\/\//.test(href);
}

export function parseInline(text: string): InlineNode[] {
  const out: InlineNode[] = [];
  let last = 0;
  for (const m of text.matchAll(PATTERN)) {
    const g = m.groups ?? {};
    const at = m.index ?? 0;
    if (at > last) out.push({ type: "text", text: text.slice(last, at) });
    if (g.code !== undefined) {
      out.push({ type: "code", text: g.code });
    } else if (g.linkText !== undefined) {
      out.push({ type: "link", href: g.linkHref, external: isExternal(g.linkHref), text: g.linkText });
    } else if (g.url !== undefined) {
      out.push({ type: "link", href: g.url, external: true, text: g.url });
    } else if (g.ref !== undefined) {
      out.push(
        CITE_NUMS.test(g.ref)
          ? { type: "cite", nums: g.ref.split(/\s*[、,]\s*/).map(Number) }
          : { type: "locator", text: g.ref },
      );
    } else if (g.bold !== undefined) {
      out.push({ type: "strong", children: parseInline(g.bold) });
    }
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ type: "text", text: text.slice(last) });
  return out;
}

/** title 要素や目次に使う、記法を取り除いた文字列 */
export function plainText(text: string): string {
  return text
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, "$1")
    .replace(/\*\*(.+?)\*\*/g, "$1");
}
