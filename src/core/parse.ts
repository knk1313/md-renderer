// 原稿（Markdown）を、ブロックの並び（ast.ts の Doc）に分ける。React にも UI ライブラリにも依存しない。
// 行内の記法（太字、リンク、出典の番号など）は、ここでは文字列のまま残し、描くときに inline.ts で読む。
import type { Block, CalloutKind, Doc, List, ListItem, Section, Source } from "./ast.js";
import { LINK_REST, LINK_TEXT, linkLabel } from "./inline.js";

const SOURCES_HEADING = "出典";
const CALLOUTS: Record<string, CalloutKind> = {
  NOTE: "note",
  TIP: "tip",
  IMPORTANT: "important",
  WARNING: "warning",
  CAUTION: "caution",
};
const NUM_CELL =
  /^[\s(（]*[-+−±]?[¥$￥]?[\d.,]+\s*(%|％|pt|ms|s|x|×|倍|件|人|円|万円|億円|万|億|社|校|回|日|年|か月|ヶ月|M|B|K|k)?[\s)）]*$/;
const LIST_ITEM = /^(\s*)([-*]|\d+[.)])\s+(.*)$/;
// 番号のあとに空白がない番号付きの行（`1.読む`、`2．登録する`）。`1.5倍` のような数字の続きは除く
const LOOSE_OL_ITEM = /^(\s*)(\d+)[.)．）](?![\d\s])(.*)$/;
const BLOCK_START = /^\s*(#{1,4}\s|>|\||```|[-*]\s|\d+[.)]\s|<!--|(-{3,}|\*{3,})\s*$)/;
// 表の見出しと本体を区切る行。ハイフンは1つでもよい（GitHub と同じ）
const TABLE_RULE = /^\s*\|(\s*:?-+:?\s*(\||$))+\s*$/;
const FENCE = "```";
const JA_END = /[　-鿿＀-￯]$/;

/** 日本語の行どうしは空白なしで、英語の行どうしは空白でつなぐ */
export function joinLines(lines: string[]): string {
  let out = lines[0] ?? "";
  for (const line of lines.slice(1)) {
    out += (JA_END.test(out) ? "" : " ") + line;
  }
  return out;
}

/**
 * 番号のあとに空白がない行が2行以上続くときだけ、`1. ` の形に直して箇条書きとして読めるようにする。
 * 1行だけなら、数字で始まるふつうの文かもしれないので段落のまま残す。コードブロックの中は触らない。
 */
export function normalizeLooseLists(lines: string[]): string[] {
  const out = [...lines];
  let inCode = false;
  let run: number[] = [];
  const flush = () => {
    if (run.length >= 2) {
      for (const j of run) out[j] = out[j].replace(LOOSE_OL_ITEM, (_, indent, num, rest) => `${indent}${num}. ${rest}`);
    }
    run = [];
  };
  lines.forEach((line, j) => {
    if (line.trim().startsWith("```")) {
      flush();
      inCode = !inCode;
    } else if (!inCode && LOOSE_OL_ITEM.test(line)) {
      run.push(j);
    } else {
      flush();
    }
  });
  flush();
  return out;
}

/** 空行で区切った行のまとまりを、段落の文の並びにする */
function paragraphs(lines: string[]): string[] {
  const out: string[] = [];
  let buf: string[] = [];
  for (const line of [...lines, ""]) {
    if (line.trim()) {
      buf.push(line.trim());
    } else if (buf.length) {
      out.push(joinLines(buf));
      buf = [];
    }
  }
  return out;
}

function splitCells(row: string): string[] {
  let r = row.trim();
  if (r.startsWith("|")) r = r.slice(1);
  if (r.endsWith("|") && !r.endsWith("\\|")) r = r.slice(0, -1);
  return r.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
}

function parseTable(rows: string[]): Block {
  const head = splitCells(rows[0]);
  const hasRule = rows.length > 1 && TABLE_RULE.test(rows[1]);
  const body = (hasRule ? rows.slice(2) : rows.slice(1)).map(splitCells);
  // 値がすべて数値の列は、見出しも右寄せにする（1列目は行の見出しなので除く）
  const numeric: number[] = [];
  for (let i = 1; i < head.length; i++) {
    if (body.length && body.every((r) => i < r.length && NUM_CELL.test(r[i]))) numeric.push(i);
  }
  const rowsOut = body.map((r) => [...r, ...Array<string>(Math.max(0, head.length - r.length)).fill("")]);
  return { kind: "table", head, rows: rowsOut, numeric };
}

function parseQuote(lines: string[]): Block {
  const first = lines[0]?.trim() ?? "";
  const callout = first.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/);
  if (callout) {
    const rest = [...(callout[2] ? [callout[2]] : []), ...lines.slice(1)];
    return { kind: "callout", callout: CALLOUTS[callout[1]], paragraphs: paragraphs(rest) };
  }
  const text = lines.map((l) => l.trim()).join(" ").trim();
  const original = text.match(/^原文[：:]\s*(.*)$/);
  if (original) {
    const body = original[1];
    // 英語の引用は、読み上げで英語として読ませる
    const ascii = [...body].filter((c) => c.charCodeAt(0) < 128).length;
    const lang = ascii / Math.max([...body].length, 1) > 0.8 ? "en" : undefined;
    return { kind: "quote", label: "原文", paragraphs: [body], lang };
  }
  const outside = text.match(/^論文外の補足[：:]\s*(.*)$/);
  if (outside) return { kind: "callout", callout: "warning", label: "論文外の補足", paragraphs: [outside[1]] };
  const note = text.match(/^補足[：:]\s*(.*)$/);
  if (note) return { kind: "callout", callout: "remark", paragraphs: [note[1]] };
  return { kind: "quote", label: "引用", paragraphs: paragraphs(lines) };
}

function indentOf(s: string): number {
  return s.replace(/\t/g, "    ").length;
}

/** 箇条書きの記号（`-`、`3.`）から、番号付きかと最初の番号を決める。空行やコードで分かれた続きの番号を保つため */
function newList(marker: string): List {
  const num = parseInt(marker, 10);
  if (Number.isNaN(num)) return { ordered: false, items: [] };
  return { ordered: true, items: [], ...(num !== 1 && { start: num }) };
}

/** 箇条書きの行でコードブロックが始まるか。記号と同じ行（「- ```bash」）でもよい。1行で閉じる「```a```」は行内のコードとみなす */
function opensFence(line: string): boolean {
  const text = line.match(LIST_ITEM)?.[3] ?? line.trim();
  return text.startsWith(FENCE) && !text.slice(FENCE.length).includes("`");
}

/** lines[at] で始まるコードブロックを読み、中身と、閉じる行の次の位置を返す。indent 文字までの字下げは取り除く */
function readFence(lines: string[], at: number, indent: number): { text: string; next: number } {
  let end = at + 1;
  while (end < lines.length && !lines[end].trim().startsWith(FENCE)) end++;
  const lead = new RegExp(`^[ \\t]{0,${indent}}`);
  return { text: lines.slice(at + 1, end).map((l) => l.replace(lead, "")).join("\n"), next: end + 1 };
}

/** 2段までの入れ子に対応した箇条書き。項目の中のコードブロックも読む */
function parseList(lines: string[]): List {
  const root = newList(lines[0].match(LIST_ITEM)?.[2] ?? "-");
  const stack: { indent: number; list: List }[] = [];
  let last: ListItem | undefined;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const m = line.match(LIST_ITEM);
    const fence = opensFence(line);
    if (m) {
      const indent = indentOf(m[1]);
      if (!stack.length) {
        stack.push({ indent, list: root });
      } else if (indent > stack[stack.length - 1].indent && last) {
        const child = newList(m[2]);
        last.children.push({ kind: "list", list: child });
        stack.push({ indent, list: child });
      } else {
        while (stack.length > 1 && indent < stack[stack.length - 1].indent) stack.pop();
      }
      last = { text: fence ? "" : m[3], children: [] };
      stack[stack.length - 1].list.items.push(last);
    } else if (fence) {
      // コードは、字下げが合う深さの項目に付ける
      const indent = indentOf(line.match(/^\s*/)?.[0] ?? "");
      while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
      last = stack[stack.length - 1].list.items.at(-1);
    }
    if (fence) {
      const { text, next } = readFence(lines, i, line.indexOf(FENCE));
      last?.children.push({ kind: "code", text });
      i = next;
      continue;
    }
    if (!m && last) {
      const below = last.children.at(-1);
      if (below?.kind === "code") last.children.push({ kind: "paragraph", text: line.trim() });
      else if (below?.kind === "paragraph") below.text = joinLines([below.text, line.trim()]);
      else last.text = joinLines([last.text, line.trim()]);
    }
    i++;
  }
  return root;
}

const SOURCE_ITEM = new RegExp(`^\\[(${LINK_TEXT})\\]\\((https?://${LINK_REST})\\)\\s*(?:[—–-]+|：|:)?\\s*(.*)$`);

/** 出典の1項目 `[題](URL) — サイトの名前、日付` を、題、URL、残りに分ける */
function parseSource(num: number, text: string): Source {
  const m = text.match(SOURCE_ITEM);
  if (m) return { num, title: linkLabel(m[1]), url: m[2], rest: m[3] };
  return { num, title: text, url: "", rest: "" };
}

export function parse(md: string): Doc {
  const doc: Doc = { title: "調査レポート", lead: "", preamble: [], sections: [], sourceCount: 0 };
  const lines = normalizeLooseLists(md.split(/\r?\n/));
  let cur = doc.preamble;
  let inSources = false;
  let expectLead = false;
  let i = 0;
  const n = lines.length;
  while (i < n) {
    const line = lines[i];
    const s = line.trim();
    if (!s) {
      i++;
      continue;
    }
    if (s.startsWith("<!--")) {
      while (i < n && !lines[i].includes("-->")) i++;
      i++;
      continue;
    }
    if (s.startsWith(FENCE)) {
      const { text, next } = readFence(lines, i, line.indexOf(FENCE));
      i = next;
      cur.push({ kind: "code", text });
      expectLead = false;
      continue;
    }
    const heading = s.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2].trim();
      if (level === 1) {
        doc.title = text;
        expectLead = true;
      } else if (level === 2) {
        const section: Section = { id: `s${doc.sections.length + 1}`, title: text, blocks: [] };
        doc.sections.push(section);
        cur = section.blocks;
        inSources = text === SOURCES_HEADING;
        expectLead = false;
      } else {
        cur.push({ kind: "heading", level: level as 3 | 4, text });
        expectLead = false;
      }
      i++;
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(s)) {
      cur.push({ kind: "separator" });
      i++;
      continue;
    }
    if (s.startsWith(">")) {
      const buf: string[] = [];
      while (i < n && lines[i].trim().startsWith(">")) buf.push(lines[i++].replace(/^\s*>\s?/, ""));
      cur.push(parseQuote(buf));
      expectLead = false;
      continue;
    }
    if (s.startsWith("|")) {
      const buf: string[] = [];
      while (i < n && lines[i].trim().startsWith("|")) buf.push(lines[i++]);
      cur.push(parseTable(buf));
      expectLead = false;
      continue;
    }
    if (LIST_ITEM.test(line)) {
      const buf: string[] = [];
      while (i < n && lines[i].trim() && (LIST_ITEM.test(lines[i]) || /^[ \t]/.test(lines[i]))) {
        // コードの中の空行や、字下げのない行で、箇条書きを終わらせない
        const next = opensFence(lines[i]) ? readFence(lines, i, 0).next : i + 1;
        buf.push(...lines.slice(i, next));
        i = next;
      }
      if (inSources) {
        // 出典の番号は、字下げのない項目だけを数える（research-report の check_report.py と同じ数え方）
        const items = buf
          .filter((b) => !/^[ \t]/.test(b))
          .map((b) => b.match(LIST_ITEM))
          .filter((m): m is RegExpMatchArray => m !== null)
          .map((m, k) => parseSource(doc.sourceCount + k + 1, m[3]));
        doc.sourceCount += items.length;
        cur.push({ kind: "sources", items });
      } else {
        cur.push({ kind: "list", list: parseList(buf) });
      }
      expectLead = false;
      continue;
    }
    const buf: string[] = [];
    while (i < n && lines[i].trim() && !BLOCK_START.test(lines[i])) buf.push(lines[i++].trim());
    // どの記法にも当たらず、段落の行にもならない行は飛ばす（同じ行を読み続けないため）
    if (!buf.length) buf.push(lines[i++].trim());
    const text = joinLines(buf);
    if (expectLead && !doc.sections.length && !doc.lead) {
      doc.lead = text;
    } else {
      cur.push({ kind: "paragraph", text });
    }
    expectLead = false;
  }
  return doc;
}
