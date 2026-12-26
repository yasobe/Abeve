import { lexer, type MarkedToken, type Token, type Tokens } from 'marked';

/**
 * The part of Markdown that the documents of the project use, as plain data. Anything else stops
 * the build, and HTML is never passed on, so a page can draw this without trusting the document.
 */
export type Inline =
  | { kind: 'text' | 'code'; text: string }
  | { kind: 'strong'; children: Inline[] }
  | { kind: 'link'; href: string; children: Inline[] };

export type Block =
  | { kind: 'paragraph'; children: Inline[] }
  | { kind: 'code'; text: string }
  | { kind: 'list'; start: number | null; items: Block[][] }
  | { kind: 'table'; header: Inline[][]; rows: Inline[][][] };

export interface Section {
  title: string;
  tokens: MarkedToken[];
}

/** Turns an address that was written in a document into one that works on the website. */
export type LinkTarget = (href: string) => string;

export class DocumentError extends Error {
  constructor(path: string, problem: string) {
    super(`${path}: ${problem}`);
    this.name = 'DocumentError';
  }
}

// `lexer` promises only `Token`, which also allows tokens of extensions. There are none here.
const known = (tokens: readonly Token[]) => tokens as MarkedToken[];
export const readTokens = (text: string): MarkedToken[] =>
  known(lexer(text)).filter(({ type }) => type !== 'space');

/** Splits at the headings of one level. What comes before the first one is the `intro`. */
export function splitAt(level: number, tokens: readonly MarkedToken[]) {
  const intro: MarkedToken[] = [];
  const sections: Section[] = [];
  for (const token of tokens) {
    if (token.type === 'heading' && token.depth === level) {
      sections.push({ title: plainText(token.tokens), tokens: [] });
    } else {
      (sections.at(-1)?.tokens ?? intro).push(token);
    }
  }
  return { intro, sections };
}

/** The words of tokens, without the marks around them. */
const plainText = (tokens: readonly Token[]): string =>
  known(tokens)
    .map((token) => ('tokens' in token ? plainText(token.tokens) : textOf(token)))
    .join('');
const textOf = (token: MarkedToken) => ('text' in token ? token.text : '');

export const wordsOf = (children: readonly Inline[]): string =>
  children.map((child) => ('text' in child ? child.text : wordsOf(child.children))).join('');

export function toInlines(path: string, tokens: readonly Token[], target: LinkTarget): Inline[] {
  return known(tokens).map((token): Inline => {
    switch (token.type) {
      case 'text':
      case 'escape':
        return { kind: 'text', text: token.text };
      case 'codespan':
        return { kind: 'code', text: token.text };
      case 'strong':
        return { kind: 'strong', children: toInlines(path, token.tokens, target) };
      case 'link':
        return {
          kind: 'link',
          href: target(token.href),
          children: toInlines(path, token.tokens, target),
        };
      default:
        throw new DocumentError(path, `the site cannot show "${token.raw}" (${token.type})`);
    }
  });
}

export function toBlocks(path: string, tokens: readonly Token[], target: LinkTarget): Block[] {
  const inline = (list: readonly Token[]) => toInlines(path, list, target);
  return known(tokens)
    .filter(({ type }) => type !== 'space')
    .map((token): Block => {
      switch (token.type) {
        case 'paragraph':
          return { kind: 'paragraph', children: inline(token.tokens) };
        // The text of a list item that has no empty lines around it.
        case 'text':
          return { kind: 'paragraph', children: inline(token.tokens ?? [token]) };
        case 'code':
          return { kind: 'code', text: token.text };
        case 'list':
          return {
            kind: 'list',
            start: token.ordered ? Number(token.start) : null,
            items: token.items.map((item) => toBlocks(path, item.tokens, target)),
          };
        case 'table':
          return {
            kind: 'table',
            header: token.header.map((cell) => inline(cell.tokens)),
            rows: token.rows.map((row) => row.map((cell) => inline(cell.tokens))),
          };
        default:
          throw new DocumentError(path, `the site cannot show "${token.raw}" (${token.type})`);
      }
    });
}

export const isTable = (token: MarkedToken): token is Tokens.Table => token.type === 'table';
export const isList = (token: MarkedToken): token is Tokens.List => token.type === 'list';
