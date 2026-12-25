// Doc（core/ast.ts）を、テーマの部品で描く。ここでは UI ライブラリもクラスも使わない。
// 決めるのは、要素の並べ方、id とリンク先、文言（作成日、出典の数）だけである。
import { createContext, Fragment, useContext, type ReactNode } from "react";
import type { Block, Doc, InlineNode, List } from "../core/ast.js";
import { parseInline, plainText } from "../core/inline.js";
import type { Components } from "./theme.js";

/** 節がこの数以上なら目次を付ける */
const TOC_MIN_SECTIONS = 4;

const ComponentsContext = createContext<Components | null>(null);

export const ComponentsProvider = ComponentsContext.Provider;

function useComponents(): Components {
  const c = useContext(ComponentsContext);
  if (!c) throw new Error("ComponentsProvider の中で描く");
  return c;
}

export const sourceId = (num: number | string) => `src-${num}`;

function InlineNodes({ nodes }: { nodes: InlineNode[] }): ReactNode {
  const c = useComponents();
  return nodes.map((n, k) => {
    switch (n.type) {
      case "text":
        return <Fragment key={k}>{n.text}</Fragment>;
      case "code":
        return <c.Code key={k}>{n.text}</c.Code>;
      case "link":
        return (
          <c.Link key={k} href={n.href} external={n.external}>
            {n.text}
          </c.Link>
        );
      case "strong":
        return (
          <c.Strong key={k}>
            <InlineNodes nodes={n.children} />
          </c.Strong>
        );
      case "cite":
        return <c.Cite key={k} refs={n.nums.map((num) => ({ label: String(num), href: `#${sourceId(num)}` }))} />;
      case "locator":
        return <c.Locator key={k}>〔{n.text}〕</c.Locator>;
    }
  });
}

export function Inline({ text }: { text: string }) {
  return <InlineNodes nodes={parseInline(text)} />;
}

function ListView({ list }: { list: List }) {
  const c = useComponents();
  return (
    <c.List ordered={list.ordered} start={list.start}>
      {list.items.map((item, k) => (
        <c.ListItem key={k}>
          <Inline text={item.text} />
          {item.children.map((child, j) => (
            <BlockView key={j} block={child} />
          ))}
        </c.ListItem>
      ))}
    </c.List>
  );
}

const inlines = (texts: string[]) => texts.map((t, k) => <Inline key={k} text={t} />);

function BlockView({ block }: { block: Block }): ReactNode {
  const c = useComponents();
  switch (block.kind) {
    case "heading":
      return (
        <c.Heading level={block.level}>
          <Inline text={block.text} />
        </c.Heading>
      );
    case "paragraph":
      return (
        <c.Paragraph>
          <Inline text={block.text} />
        </c.Paragraph>
      );
    case "code":
      return <c.CodeBlock code={block.text} />;
    case "separator":
      return <c.Separator />;
    case "table":
      return (
        <c.Table
          head={inlines(block.head)}
          rows={block.rows.map((row) => inlines(row))}
          numeric={block.numeric}
        />
      );
    case "callout":
      return <c.Callout kind={block.callout} label={block.label} paragraphs={inlines(block.paragraphs)} />;
    case "quote":
      return <c.Quote label={block.label} lang={block.lang} paragraphs={inlines(block.paragraphs)} />;
    case "list":
      return <ListView list={block.list} />;
    case "sources":
      return (
        <c.SourceList
          start={block.items[0]?.num > 1 ? block.items[0].num : undefined}
          items={block.items.map((s) => ({
            id: sourceId(s.num),
            title: s.url ? (
              <c.Link href={s.url} external>
                {s.title}
              </c.Link>
            ) : (
              <Inline text={s.title} />
            ),
            rest: s.rest ? <Inline text={s.rest} /> : undefined,
          }))}
        />
      );
  }
}

function Blocks({ blocks }: { blocks: Block[] }) {
  return blocks.map((block, k) => <BlockView key={k} block={block} />);
}

export function DocumentView({ doc, date, footer }: { doc: Doc; date: string; footer?: string }) {
  const c = useComponents();
  const meta = `作成日：${date}` + (doc.sourceCount ? `　出典：${doc.sourceCount}件` : "");
  return (
    <c.Layout
      header={
        <c.Header
          title={<Inline text={doc.title} />}
          lead={doc.lead ? <Inline text={doc.lead} /> : undefined}
          meta={meta}
        />
      }
      toc={
        doc.sections.length >= TOC_MIN_SECTIONS ? (
          // 見出しの中のリンクを、目次のリンクの中に入れ子にしないため、記法を外した文字にする
          <c.Toc items={doc.sections.map((s) => ({ href: `#${s.id}`, label: plainText(s.title) }))} />
        ) : undefined
      }
      preamble={doc.preamble.length ? <Blocks blocks={doc.preamble} /> : undefined}
      footer={footer ? <Inline text={footer} /> : undefined}
    >
      {doc.sections.map((s) => (
        <c.Section key={s.id} id={s.id} title={<Inline text={s.title} />}>
          <Blocks blocks={s.blocks} />
        </c.Section>
      ))}
    </c.Layout>
  );
}
