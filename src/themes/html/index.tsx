// 素の HTML のテーマ。クラスも CSS も持たず、要素の意味だけで描く。
// UI ライブラリなしで動くことの確かめと、ほかのテーマを作るときの手本に使う。
import { Fragment } from "react";
import { fillTemplate } from "../../react/render.js";
import type { Components, Theme } from "../../react/theme.js";

const LABELS = {
  note: "メモ",
  tip: "ヒント",
  important: "重要",
  warning: "注意",
  caution: "警告",
  remark: "補足",
} as const;

const components: Components = {
  Layout: ({ header, toc, preamble, footer, children }) => (
    <>
      <main>
        {header}
        {toc}
        {preamble}
        {children}
      </main>
      {footer && (
        <footer>
          <p>
            <small>{footer}</small>
          </p>
        </footer>
      )}
    </>
  ),
  Header: ({ title, lead, meta }) => (
    <header>
      <h1>{title}</h1>
      {lead && <p>{lead}</p>}
      <p>
        <small>{meta}</small>
      </p>
    </header>
  ),
  Toc: ({ items }) => (
    <nav aria-label="目次">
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
  Table: ({ head, rows, numeric }) => {
    const align = (i: number) => (numeric.includes(i) ? { textAlign: "right" as const } : undefined);
    return (
      <table>
        <thead>
          <tr>
            {head.map((cell, i) => (
              <th key={i} style={align(i)}>
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, i) => (
                <td key={i} style={align(i)}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  },
  Callout: ({ kind, label, paragraphs }) => (
    <aside role={kind === "caution" ? "alert" : "note"}>
      <p>
        <strong>{label ?? LABELS[kind]}</strong>
      </p>
      {paragraphs.map((p, k) => (
        <p key={k}>{p}</p>
      ))}
    </aside>
  ),
  Quote: ({ label, lang, paragraphs }) => (
    <figure>
      <figcaption>{label}</figcaption>
      <blockquote lang={lang}>
        {paragraphs.map((p, k) => (
          <p key={k}>{p}</p>
        ))}
      </blockquote>
    </figure>
  ),
  SourceList: ({ start, items }) => (
    <ol start={start}>
      {items.map((s) => (
        <li key={s.id} id={s.id}>
          {s.title}
          {s.rest && <br />}
          {s.rest}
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
    <>
      〔
      {refs.map((r, k) => (
        <Fragment key={r.href}>
          {k > 0 && "、"}
          <a href={r.href}>{r.label}</a>
        </Fragment>
      ))}
      〕
    </>
  ),
  Locator: ({ children }) => <small>{children}</small>,
};

const TEMPLATE = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{{TITLE}}</title>
</head>
<body>
{{BODY}}
</body>
</html>
`;

export const htmlTheme: Theme = {
  name: "html",
  components,
  page: ({ title, body }) => fillTemplate(TEMPLATE, { TITLE: title, BODY: body }),
};
