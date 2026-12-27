import type { ListProps } from './component.types';

export function List<Entry>({
  entries,
  keyOf,
  renderEntry,
  empty,
  header,
  footer,
}: ListProps<Entry>) {
  return (
    <>
      {header}
      {entries.length === 0 ? (
        empty
      ) : (
        <ul className="ui-list">
          {entries.map((entry) => (
            <li key={keyOf(entry)}>{renderEntry(entry)}</li>
          ))}
        </ul>
      )}
      {footer}
    </>
  );
}
