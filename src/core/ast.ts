// 原稿（Markdown）を読んだ結果の形。React にも UI ライブラリにも依存しない。
// 見た目に関わる名前（色、部品の名前）は持たず、意味だけを持つ。

/** 注意書きの種類。GitHub のアラートの5種類と、中立の補足（remark） */
export type CalloutKind = "note" | "tip" | "important" | "warning" | "caution" | "remark";

export interface List {
  ordered: boolean;
  /** 番号付きの箇条書きの、最初の番号。1のときと番号なしのときは持たない */
  start?: number;
  items: ListItem[];
}

export interface ListItem {
  text: string;
  /** 項目の文の下に置くもの。入れ子の箇条書き、コード、コードのあとに続く文を、書いた順に持つ */
  children: Extract<Block, { kind: "list" | "code" | "paragraph" }>[];
}

export interface Source {
  num: number;
  /** 題。URL がないときは、行内の記法を含む文 */
  title: string;
  url: string;
  /** サイトの名前と日付など */
  rest: string;
}

/** ブロック。行内の記法は文字列のまま持ち、描くときに parseInline で読む */
export type Block =
  | { kind: "heading"; level: 3 | 4; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "code"; text: string }
  | { kind: "separator" }
  | { kind: "table"; head: string[]; rows: string[][]; numeric: number[] }
  /** label は、種類の名前の代わりに出す見出し（「論文外の補足」など）。ないときはテーマが種類から決める */
  | { kind: "callout"; callout: CalloutKind; label?: string; paragraphs: string[] }
  | { kind: "quote"; label: string; paragraphs: string[]; lang?: string }
  | { kind: "list"; list: List }
  | { kind: "sources"; items: Source[] };

export interface Section {
  id: string;
  title: string;
  blocks: Block[];
}

export interface Doc {
  title: string;
  lead: string;
  preamble: Block[];
  sections: Section[];
  sourceCount: number;
}

/** 行内の要素 */
export type InlineNode =
  | { type: "text"; text: string }
  | { type: "code"; text: string }
  | { type: "link"; href: string; external: boolean; text: string }
  | { type: "strong"; children: InlineNode[] }
  /** 出典の番号（〔1〕〔1、3〕） */
  | { type: "cite"; nums: number[] }
  /** 根拠の場所（〔p.5 §3.2〕） */
  | { type: "locator"; text: string };
