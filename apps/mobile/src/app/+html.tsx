import { DEFAULT_LOCALE, directionOf } from '@repo/shared';
import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { ReactNode } from 'react';

/** The page shell when the app runs in a browser. lib/platform.ts changes the language later. */
export default function Html({ children }: { children: ReactNode }) {
  // Styles and scripts arrive through these nodes. Without them the page never becomes interactive.
  const { headNodes, bodyNodes, htmlAttributes, bodyAttributes } = useServerDocumentContext();

  return (
    <html {...htmlAttributes} lang={DEFAULT_LOCALE} dir={directionOf(DEFAULT_LOCALE)}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <ScrollViewStyleReset />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
