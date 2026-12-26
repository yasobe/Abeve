/** next.config.ts and vitest.config.mjs load a document as its text. */
declare module '*.md' {
  const text: string;
  export default text;
}
