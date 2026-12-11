// ライブラリとして使うときの入り口。テーマは含めない（plain-ui に依存させないため）。
// テーマは themes/ から個別に読むか、Theme を満たすものを自分で作って renderMarkdown に渡す。
export type * from "./core/ast.js";
export { parse } from "./core/parse.js";
export { parseInline, plainText } from "./core/inline.js";
export type { Components, Theme } from "./react/theme.js";
export { renderMarkdown, fillTemplate, escapeHtml } from "./react/render.js";
