// 行内の記法を、InlineNode の並びにする。
// 前から順に、いちばん早く現れる記法を1つずつ読む。同じ位置で重なるときは、コード、リンク、裸の URL、
// 出典の番号、太字の順に先に読む。コードとリンクの中身は、ほかの記法として読まない。
import type { InlineNode } from "./ast.js";

/** リンクの文字。組になった角かっこ（「[2401.01234] 題」）を1段まで含められる */
export const LINK_TEXT = "(?:\\\\.|[^\\[\\]\\\\]|\\[(?:\\\\.|[^\\[\\]\\\\])*\\])+";
/** リンク先の、`https://` などに続く部分。組になった丸かっこ（「/Tree_(data_structure)」）を1段まで含められる */
export const LINK_REST = "(?:[^()\\s]|\\([^()\\s]*\\))+";
// 裸の URL の文字。組になっていない「)」と、日本語の括弧や句読点で終わる
const URL_CHAR = "[^\\s<>()（）「」『』〔〕、。]";

const PATTERN = new RegExp(
  [
    "`(?<code>[^`]+)`",
    `\\[(?<linkText>${LINK_TEXT})\\]\\((?<linkHref>(?:https?://|#)${LINK_REST})\\)`,
    // 文の終わりの「.」「,」などは、URL に含めない
    `(?<url>https?://(?:${URL_CHAR}|\\(${URL_CHAR}*\\))+(?<![.,;:!?'"*_~]))`,
    "〔(?<ref>[^〕]+)〕",
    "\\*\\*(?<bold>.+?)\\*\\*",
  ].join("|"),
  "g",
);
const CITE_NUMS = /^\d+(\s*[、,]\s*\d+)*$/;

/** リンクの文字の `\[` `\]` を、角かっこに戻す */
export function linkLabel(text: string): string {
  return text.replace(/\\([[\]])/g, "$1");
}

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
      out.push({ type: "link", href: g.linkHref, external: isExternal(g.linkHref), text: linkLabel(g.linkText) });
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
    .replace(new RegExp(`\\[(${LINK_TEXT})\\]\\(${LINK_REST}\\)`, "g"), (_, label: string) => linkLabel(label))
    .replace(/\*\*(.+?)\*\*/g, "$1");
}
