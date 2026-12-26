import type { ReactNode } from 'react';

/**
 * One contract for both platforms: web in x.tsx, native in x.native.tsx. Components contain no text
 * of their own. The screens pass it, in the language of the person.
 */

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  /** One `main` button on a screen. `danger` is for what cannot be undone. */
  kind?: 'main' | 'plain' | 'danger';
}

export interface FieldProps {
  label: string;
  /** Tells the phone which keyboard to show, and what it may fill in by itself. */
  kind?: 'text' | 'email' | 'code';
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
