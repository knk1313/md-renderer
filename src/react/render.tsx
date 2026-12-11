// 原稿（Markdown）を、テーマを使って1ファイルの HTML にする。どのテーマを使うかは呼ぶ側が決める。
import { renderToStaticMarkup } from "react-dom/server";
import { plainText } from "../core/inline.js";
import { parse } from "../core/parse.js";
import { ComponentsProvider, DocumentView } from "./Document.js";
import type { Theme } from "./theme.js";

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export interface RenderResult {
  html: string;
  sections: number;
  sources: number;
}

/** footer は、ページの最後に置く注記（行内の記法を書ける） */
export function renderMarkdown(
  md: string,
  { theme, date, footer }: { theme: Theme; date: string; footer?: string },
): RenderResult {
  const doc = parse(md);
  const body = renderToStaticMarkup(
    <ComponentsProvider value={theme.components}>
      <DocumentView doc={doc} date={date} footer={footer} />
    </ComponentsProvider>,
  );
  const html = theme.page({ title: escapeHtml(plainText(doc.title)), body });
  return { html, sections: doc.sections.length, sources: doc.sourceCount };
}

/** ページの外枠の {{TITLE}} などを置き換える。置き換える文字列の $ をパターンとして読ませないため、関数で渡す */
export function fillTemplate(template: string, values: Record<string, string>): string {
  let out = template;
  for (const [key, value] of Object.entries(values)) out = out.replace(`{{${key}}}`, () => value);
  return out;
}
