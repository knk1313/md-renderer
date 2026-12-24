// plain-ui（@knk1313/plain-ui）のテーマ。plain-ui に依存するのは、このフォルダーだけである。
// 部品にない要素（見出し、段落、箇条書き、コード）は、plain-ui の docs/typography.md と docs/spacing/ の決まりのクラスで描く。
// CSS（build/plain-ui.css）は build.mjs が Tailwind で theme.css から作り、ページの外枠（page.html）と一緒に埋め込む。
import { Fragment } from "react";
import {
  Badge,
  Banner,
  Card,
  Separator,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TextLink,
} from "@knk1313/plain-ui/components";
import type { CalloutKind } from "../../core/ast.js";
import { fillTemplate } from "../../react/render.js";
import type { Components, Theme } from "../../react/theme.js";
import css from "../../../build/plain-ui.css";
import template from "./page.html";

/** 注意書きの種類と、plain-ui の Banner の variant の対応 */
const BANNER_VARIANT = {
  note: "info",
  tip: "success",
  important: "interactive",
  warning: "warning",
  caution: "danger",
  remark: "neutral",
} as const satisfies Record<CalloutKind, string>;

const components: Components = {
  Layout: ({ header, toc, preamble, footer, children }) => (
    <main className="mx-auto max-w-3xl space-y-8 p-4 md:p-6">
      {header}
      {toc}
      {preamble && <div className="space-y-4">{preamble}</div>}
      {children}
      {/* 12px は注釈とメタ情報だけに使う */}
      {footer && (
        <footer>
          <p className="text-xs text-muted-foreground">{footer}</p>
        </footer>
      )}
    </main>
  ),

  Header: ({ title, lead, meta }) => (
    <header className="space-y-2">
      <h1 className="text-2xl font-semibold leading-normal">{title}</h1>
      {lead && <p className="max-w-prose text-base leading-relaxed text-muted-foreground">{lead}</p>}
      {/* 12px は注釈とメタ情報だけに使う */}
      <p className="text-xs text-muted-foreground">{meta}</p>
    </header>
  ),

  Toc: ({ items }) => (
    <Card>
      <nav aria-label="目次" className="space-y-2">
        <p className="text-sm text-muted-foreground">目次</p>
        <ol className="list-decimal space-y-1 pl-6 text-sm leading-relaxed">
          {items.map((item) => (
            <li key={item.href}>
              <TextLink href={item.href}>{item.label}</TextLink>
            </li>
          ))}
        </ol>
      </nav>
    </Card>
  ),

  // 節の中（見出しと本文、段落どうし）は space-y-4、節どうしは space-y-8
  Section: ({ id, title, children }) => (
    <section aria-labelledby={id} className="space-y-4">
      <h2 id={id} className="text-xl font-semibold leading-normal">
        {title}
      </h2>
      {children}
    </section>
  ),

  // h4 は本文と同じ大きさで太さだけ変え、見出しの大きさを3段階に収める
  Heading: ({ level, children }) =>
    level === 3 ? (
      <h3 className="text-lg font-medium leading-normal">{children}</h3>
    ) : (
      <h4 className="text-base font-medium leading-normal">{children}</h4>
    ),

  /** 読ませる文章。1行は max-w-prose まで */
  Paragraph: ({ children }) => <p className="max-w-prose text-base leading-relaxed">{children}</p>,

  List: ({ ordered, start, children }) => {
    const className = `max-w-prose space-y-1 pl-6 text-base leading-relaxed ${ordered ? "list-decimal" : "list-disc"}`;
    return ordered ? (
      <ol className={className} start={start}>
        {children}
      </ol>
    ) : (
      <ul className={className}>{children}</ul>
    );
  },

  ListItem: ({ children }) => <li>{children}</li>,

  CodeBlock: ({ code }) => (
    <pre className="overflow-x-auto rounded-lg border bg-card p-4 font-mono text-sm leading-relaxed">
      <code>{code}</code>
    </pre>
  ),

  Separator: () => <Separator />,

  /** 数値の列は見出しも右寄せにし、桁の幅をそろえる。小さい画面で横にはみ出す表は、外側で横に送る */
  Table: ({ head, rows, numeric }) => {
    const isNum = (i: number) => numeric.includes(i);
    return (
      <div className="overflow-x-auto">
        <Table>
          <TableHead>
            <TableRow>
              {head.map((cell, i) => (
                <TableHeaderCell key={i} className={isNum(i) ? "text-right" : undefined}>
                  {cell}
                </TableHeaderCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row, r) => (
              <TableRow key={r}>
                {row.map((cell, i) => (
                  <TableCell key={i} className={isNum(i) ? "whitespace-nowrap text-right tabular-nums" : undefined}>
                    {cell}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  },

  // Banner は見出しを持たないので、label は最初の段落の頭に「label：」として置く
  Callout: ({ kind, label, paragraphs }) => (
    <Banner variant={BANNER_VARIANT[kind]}>
      {paragraphs.map((p, k) => (
        <p key={k}>
          {k === 0 && label && `${label}：`}
          {p}
        </p>
      ))}
    </Banner>
  ),

  /** plain-ui に引用の部品はないので、Card の中に出どころを示す Badge と文を置く */
  Quote: ({ label, lang, paragraphs }) => (
    <Card>
      <figure className="space-y-2">
        <figcaption>
          <Badge>{label}</Badge>
        </figcaption>
        <blockquote className="max-w-prose space-y-4 text-base leading-relaxed" lang={lang}>
          {paragraphs.map((p, k) => (
            <p key={k}>{p}</p>
          ))}
        </blockquote>
      </figure>
    </Card>
  ),

  /** WebSearchResults の「見つけたページ」の並べ方（題をリンクにし、その下にサイトの名前を書く）にする */
  SourceList: ({ start, items }) => (
    <ol className="max-w-prose list-decimal space-y-2 pl-6 text-sm leading-relaxed" start={start}>
      {items.map((s) => (
        <li key={s.id} id={s.id} className="min-w-0">
          <p className="break-words">{s.title}</p>
          {s.rest && <p className="break-words text-muted-foreground">{s.rest}</p>}
        </li>
      ))}
    </ol>
  ),

  Link: ({ href, external, children }) => (
    <TextLink href={href} external={external}>
      {children}
    </TextLink>
  ),

  Code: ({ children }) => <code className="rounded-sm bg-muted px-1 font-mono text-sm">{children}</code>,

  // 強調は太さで表す（色では強調しない）
  Strong: ({ children }) => <strong className="font-semibold">{children}</strong>,

  Cite: ({ refs }) => (
    <span className="text-sm">
      〔
      {refs.map((r, k) => (
        <Fragment key={r.href}>
          {k > 0 && "、"}
          <TextLink href={r.href}>{r.label}</TextLink>
        </Fragment>
      ))}
      〕
    </span>
  ),

  Locator: ({ children }) => <span className="text-sm text-muted-foreground">{children}</span>,
};

export const plainUiTheme: Theme = {
  name: "plain-ui",
  components,
  page: ({ title, body }) => fillTemplate(template, { TITLE: title, CSS: css, BODY: body }),
};
