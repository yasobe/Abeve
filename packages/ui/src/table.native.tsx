import { Fragment, type ReactNode } from 'react';
import { StyleSheet, View, type Role } from 'react-native';
import type { TableProps } from './component.types';
import { Line } from './line.native';
import { AppText } from './text.native';
import { spacing } from './tokens';

function Cell({ role, children }: { role: Role; children: ReactNode }) {
  return (
    <View role={role} style={styles.cell}>
      <AppText isBold={role !== 'cell'} kind="small">
        {children}
      </AppText>
    </View>
  );
}

/** Two or three short columns. More than that does not fit a phone, and should be a list. */
export function Table({ caption, columns, rows }: TableProps) {
  return (
    <View aria-label={caption} role="table">
      <View role="row" style={styles.row}>
        {columns.map((column) => (
          <Cell key={column} role="columnheader">
            {column}
          </Cell>
        ))}
      </View>
      {rows.map((cells, row) => (
        <Fragment key={row}>
          <Line />
          <View role="row" style={styles.row}>
            {cells.map((cell, index) => (
              <Cell key={columns[index]} role={index === 0 ? 'rowheader' : 'cell'}>
                {cell}
              </Cell>
            ))}
          </View>
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.medium, paddingVertical: 10 },
  cell: { flexBasis: 0, flexGrow: 1, flexShrink: 1 },
});
