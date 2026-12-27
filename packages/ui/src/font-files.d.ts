/** Metro turns a font file into a number that names it. */
declare module '*.ttf' {
  const file: number;
  export default file;
}

declare module '*.woff2' {
  const file: number;
  export default file;
}
