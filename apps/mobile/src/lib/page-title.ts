/** The title of the browser tab, which a screen reader says first. page-title.native.ts is the phone. */
export function setPageTitle(title: string): void {
  document.title = title;
}
