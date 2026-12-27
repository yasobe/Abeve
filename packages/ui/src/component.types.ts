import type { ReactNode } from 'react';

/**
 * One contract for both platforms: web in x.tsx, native in x.native.tsx. Components contain no text
 * of their own. The screens pass it, in the language of the person.
 */

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  /**
   * One `main` button on a screen. `quiet` has no edges, for a row of actions. `danger` is for what
   * cannot be undone.
   */
  kind?: 'main' | 'plain' | 'quiet' | 'danger';
}

export interface FieldProps {
  label: string;
  /** Tells the phone which keyboard to show, and what it may fill in by itself. */
  kind?: 'text' | 'search' | 'email' | 'code';
  value?: string;
  onChangeText?: (text: string) => void;
  onSubmit?: () => void;
  /** What is wrong with this value. Read aloud together with the field. */
  problem?: string | null;
  /** While the value is being sent. */
  isReadOnly?: boolean;
}

export interface MessageProps {
  /** `problem` is read aloud as soon as it appears. */
  kind?: 'notice' | 'problem';
  children: ReactNode;
}

export interface LoadingProps {
  label: string;
}

export interface ErrorStateProps {
  text: string;
  retryLabel: string;
  onRetry: () => void;
}

export interface EmptyStateProps {
  text: string;
  /** What the person can do about it, usually a button. */
  children?: ReactNode;
}

export interface ListProps<Entry> {
  entries: readonly Entry[];
  keyOf: (entry: Entry) => string;
  renderEntry: (entry: Entry) => ReactNode;
  /** Shown instead of the list when there is nothing in it. */
  empty: ReactNode;
  /** Scrolls together with the list, so large text never pushes the list off the screen. */
  header?: ReactNode;
  /** After the last one, such as a button that loads more. */
  footer?: ReactNode;
}

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  isBusy?: boolean;
  problem?: string | null;
}

export interface SheetProps {
  isOpen: boolean;
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}

export interface MenuProps<Id extends string> {
  /** What the button that opens the menu says. */
  label: string;
  items: readonly { id: Id; label: string }[];
  /** The one that is on now, when the menu is a choice. */
  chosen?: Id;
  onSelect: (id: Id) => void;
  /** Only the phone has a button that closes the menu. */
  closeLabel: string;
}

export interface TabsProps {
  /** What the tabs choose between, for a screen reader. */
  label: string;
  tabs: readonly { id: string; label: string; content: ReactNode }[];
}

export interface TableProps {
  /** What the table shows. */
  caption: string;
  columns: readonly string[];
  /** One cell for every column. The first one names the row. */
  rows: readonly (readonly ReactNode[])[];
}

export interface BarChartProps {
  title: string;
  /** Every value is also written next to its bar, so nothing depends on seeing the length. */
  bars: readonly { label: string; value: number }[];
}

export interface DateFieldProps {
  label: string;
  /** Like 2026-12-31. Empty when nothing was chosen. */
  value?: string;
  onChange?: (value: string) => void;
}
