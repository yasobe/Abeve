import type { ListProps } from './component.types';
import { spacing } from './tokens';

export function List<Entry>({ entries, keyOf, renderEntry, empty, header }: ListProps<Entry>) {
  return (
    <>
      {header}
      {entries.length === 0 ? (
        empty
      ) : (
        <ul
          style={{ display: 'grid', gap: spacing.small, listStyle: 'none', margin: 0, padding: 0 }}
        >
          {entries.map((entry) => (
            <li key={keyOf(entry)}>{renderEntry(entry)}</li>
          ))}
        </ul>
      )}
    </>
  );
}
