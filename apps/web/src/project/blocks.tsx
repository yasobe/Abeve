import type { Block, Inline } from '@repo/shared/project';
import { Fragment, type ReactNode } from 'react';
import { SmartLink } from './smart-link';

/** The documents are in Hebrew, also when the site is in English. */
export function Hebrew({ children, inline = false }: { children: ReactNode; inline?: boolean }) {
  const Tag = inline ? 'span' : 'div';
  return (
    <Tag dir="rtl" lang="he">
      {children}
    </Tag>
  );
}

/** A line of a document. Drawn as text, so nothing in it can run. */
export function Words({ of: children }: { of: readonly Inline[] }) {
  return children.map((child, i) => {
    switch (child.kind) {
      case 'text':
        return <Fragment key={i}>{child.text}</Fragment>;
      case 'code':
        return (
          <code dir="ltr" key={i}>
            {child.text}
          </code>
        );
      case 'strong':
        return (
          <strong key={i}>
            <Words of={child.children} />
          </strong>
        );
      case 'link':
        return (
          <SmartLink href={child.href} key={i}>
            <Words of={child.children} />
          </SmartLink>
        );
    }
  });
}

/** Paragraphs, lists and tables of a document. */
export function Blocks({ of: blocks }: { of: readonly Block[] }) {
  return blocks.map((block, i) => {
    switch (block.kind) {
      case 'paragraph':
        return (
          <p key={i}>
            <Words of={block.children} />
          </p>
        );
      case 'code':
        return (
          <pre dir="ltr" key={i}>
            <code>{block.text}</code>
          </pre>
        );
      case 'list': {
        const items = block.items.map((item, at) => (
          <li key={at}>
            <Blocks of={item} />
          </li>
        ));
        return block.start === null ? (
          <ul key={i}>{items}</ul>
        ) : (
          <ol key={i} start={block.start}>
            {items}
          </ol>
        );
      }
      case 'table':
        return <Rows block={block} key={i} />;
    }
  });
}

/** Two columns fit on a phone. More of them become a list, with the name of the column on each line. */
function Rows({ block: { header, rows } }: { block: Extract<Block, { kind: 'table' }> }) {
  if (header.length <= 2) {
    return (
      <table className="ui-table">
        <thead>
          <tr>
            {header.map((cell, i) => (
              <th key={i} scope="col">
                <Words of={cell} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, at) => (
                <td key={at}>
                  <Words of={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  return (
    <ul className="lines">
      {rows.map((row, i) => (
        <li key={i}>
          <dl className="facts">
            {row.map((cell, at) => (
              <div key={at}>
                <dt>
                  <Words of={header[at] ?? []} />
                </dt>
                <dd>
                  <Words of={cell} />
                </dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  );
}
