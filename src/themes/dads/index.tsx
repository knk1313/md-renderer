// デジタル庁デザインシステム（DADS）のテーマ。UI ライブラリは使わず、page.html に埋め込んだ CSS のクラスで描く。
// 見た目は paper-analysis の render_html.py と assets/template.html に合わせている。
import { Fragment } from "react";
import type { CalloutKind } from "../../core/ast.js";
import { fillTemplate } from "../../react/render.js";
import type { Components, Theme } from "../../react/theme.js";
import template from "./page.html";

/** 注意書きの種類と、名前、枠のクラスの対応 */
const CALLOUT = {
  note: { label: "メモ", className: "note note--info" },
  tip: { label: "ヒント", className: "note note--info" },
  important: { label: "重要", className: "note note--info" },
  warning: { label: "注意", className: "note" },
  caution: { label: "警告", className: "note" },
  remark: { label: "補足", className: "note note--neutral" },
} as const satisfies Record<CalloutKind, { label: string; className: string }>;

const components: Components = {
  Layout: ({ header, toc, preamble, footer, children }) => (
    <div className={toc ? "layout" : "layout layout--single"}>
      {header}
      {toc}
      <main>
        {preamble && <section>{preamble}</section>}
        {children}
      </main>
      {footer && (
        <footer className="page">
          <p>{footer}</p>
        </footer>
      )}
    </div>
  ),
  Header: ({ title, lead, meta }) => (
    <header className="page">
      <h1>{title}</h1>
      {lead && <p className="subtitle">{lead}</p>}
      <p className="meta">{meta}</p>
    </header>
  ),
  Toc: ({ items }) => (
    <nav className="toc" aria-label="目次">
      <h2>目次</h2>
      <ol>
        {items.map((item) => (
          <li key={item.href}>
            <a href={item.href}>{item.label}</a>
          </li>
        ))}
      </ol>
    </nav>
  ),
  Section: ({ id, title, children }) => (
    <section aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  ),
  Heading: ({ level, children }) => (level === 3 ? <h3>{children}</h3> : <h4>{children}</h4>),
  Paragraph: ({ children }) => <p>{children}</p>,
  List: ({ ordered, start, children }) => (ordered ? <ol start={start}>{children}</ol> : <ul>{children}</ul>),
  ListItem: ({ children }) => <li>{children}</li>,
  CodeBlock: ({ code }) => (
    <pre>
      <code>{code}</code>
    </pre>
  ),
  Separator: () => <hr />,
  // 1列目は行の見出しにする
  Table: ({ head, rows, numeric }) => {
    const num = (i: number) => (numeric.includes(i) ? "num" : undefined);
    return (
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {head.map((cell, i) => (
                <th key={i} scope="col" className={num(i)}>
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, i) =>
                  i === 0 ? (
                    <th key={i} scope="row" className={num(i)}>
                      {cell}
                    </th>
                  ) : (
                    <td key={i} className={num(i)}>
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  },
  Callout: ({ kind, label, paragraphs }) => (
    <div className={CALLOUT[kind].className} role={kind === "caution" ? "alert" : "note"}>
      <span className="note-label">{label ?? CALLOUT[kind].label}</span>
      {paragraphs.map((p, k) => (
        <p key={k}>{p}</p>
      ))}
    </div>
  ),
  Quote: ({ label, lang, paragraphs }) => (
    <blockquote>
      <span className="quote-label">{label}</span>
      {paragraphs.map((p, k) => (
        <p key={k} className="quote-text" lang={lang}>
          {p}
        </p>
      ))}
    </blockquote>
  ),
  SourceList: ({ start, items }) => (
    <ol className="sources" start={start}>
      {items.map((s) => (
        <li key={s.id} id={s.id}>
          {s.title}
          {s.rest && <span className="source-rest">{s.rest}</span>}
        </li>
      ))}
    </ol>
  ),
  Link: ({ href, external, children }) =>
    external ? (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    ) : (
      <a href={href}>{children}</a>
    ),
  Code: ({ children }) => <code>{children}</code>,
  Strong: ({ children }) => <strong>{children}</strong>,
  Cite: ({ refs }) => (
    <span className="cite">
      〔
      {refs.map((r, k) => (
        <Fragment key={r.href}>
          {k > 0 && "、"}
          <a href={r.href}>{r.label}</a>
        </Fragment>
      ))}
      〕
    </span>
  ),
  Locator: ({ children }) => <span className="cite">{children}</span>,
};

export const dadsTheme: Theme = {
  name: "dads",
  components,
  page: ({ title, body }) => fillTemplate(template, { TITLE: title, BODY: body }),
};
