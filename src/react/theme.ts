// テーマの決まり。見た目（UI ライブラリの部品、クラス、CSS）はすべてテーマが持つ。
// Document.tsx は、文書の組み立て（何をどの順に置くか、id、リンク先）だけを決め、ここに挙げる部品を呼ぶ。
// 新しい見た目にしたいときは、この Theme を満たすものを themes/ に足す。
import type { ComponentType, ReactNode } from "react";
import type { CalloutKind } from "../core/ast.js";

type Children = { children: ReactNode };

export interface Components {
  /** 文書全体。header、目次、節の前の本文、節の並び、最後の注記を受け取って置く */
  Layout: ComponentType<{
    header: ReactNode;
    toc?: ReactNode;
    preamble?: ReactNode;
    footer?: ReactNode;
    children: ReactNode;
  }>;
  /** 題、リード文、作成日などのメタ情報 */
  Header: ComponentType<{ title: ReactNode; lead?: ReactNode; meta: string }>;
  /** 目次。label は記法を外した文字列 */
  Toc: ComponentType<{ items: { href: string; label: string }[] }>;
  /** 節。id は見出しに付け、目次から飛べるようにする */
  Section: ComponentType<{ id: string; title: ReactNode; children: ReactNode }>;
  Heading: ComponentType<{ level: 3 | 4; children: ReactNode }>;
  Paragraph: ComponentType<Children>;
  /** start は、番号付きの箇条書きが1から始まらないときの最初の番号 */
  List: ComponentType<{ ordered: boolean; start?: number; children: ReactNode }>;
  ListItem: ComponentType<Children>;
  CodeBlock: ComponentType<{ code: string }>;
  Separator: ComponentType;
  /** 表。numeric は、値がすべて数値の列の番号（右寄せにするため） */
  Table: ComponentType<{ head: ReactNode[]; rows: ReactNode[][]; numeric: number[] }>;
  /** 注意書き。label があれば、種類の名前の代わりに見出しとして出す */
  Callout: ComponentType<{ kind: CalloutKind; label?: string; paragraphs: ReactNode[] }>;
  /** 出典の文をそのまま引く。label は「原文」「引用」など */
  Quote: ComponentType<{ label: string; lang?: string; paragraphs: ReactNode[] }>;
  /** 出典の一覧。id は本文の出典の番号から飛ぶ先。start は、一覧が空行で分かれたときの続きの番号 */
  SourceList: ComponentType<{ start?: number; items: { id: string; title: ReactNode; rest?: ReactNode }[] }>;

  // 行内
  Link: ComponentType<{ href: string; external: boolean; children: ReactNode }>;
  Code: ComponentType<Children>;
  Strong: ComponentType<Children>;
  /** 出典の番号（〔1、3〕）。refs は番号と飛ぶ先 */
  Cite: ComponentType<{ refs: { label: string; href: string }[] }>;
  /** 根拠の場所（〔p.5 §3.2〕） */
  Locator: ComponentType<Children>;
}

export interface Theme {
  name: string;
  components: Components;
  /** 描いた本文を、1ファイルの HTML にする。title はエスケープ済み */
  page(args: { title: string; body: string }): string;
}
