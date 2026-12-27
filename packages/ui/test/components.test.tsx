// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  List,
  Loading,
  Message,
} from '../src';

afterEach(cleanup);

beforeAll(() => {
  // jsdom has no windows. The real browser is checked in e2e.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});

it('a button works once, and not when it is off', () => {
  const onPress = vi.fn();
  const { rerender } = render(<Button label="Save" onPress={onPress} />);
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  rerender(<Button disabled label="Save" onPress={onPress} />);
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('a field has a name, and is connected to its problem', () => {
  const onChangeText = vi.fn();
  const onSubmit = vi.fn();
  const props = { label: 'Name', onChangeText, onSubmit, value: 'a' };
  const { rerender } = render(<Field {...props} />);
  const input = screen.getByRole('textbox', { name: 'Name' });
  fireEvent.change(input, { target: { value: 'ab' } });
  expect(onChangeText).toHaveBeenCalledWith('ab');
  fireEvent.keyDown(input, { key: 'b' });
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onSubmit).toHaveBeenCalledTimes(1);

  rerender(<Field {...props} problem="Too long" />);
  const problem = screen.getByRole('alert');
  expect(problem.textContent).toBe('Too long');
  expect(input.getAttribute('aria-describedby')).toBe(problem.id);
  expect(input.getAttribute('aria-invalid')).toBe('true');
});

it('a list shows its entries, or says that it is empty', () => {
  const props = {
    keyOf: (entry: string) => entry,
    renderEntry: (entry: string) => entry,
    empty: <EmptyState text="Nothing here" />,
  };
  const { rerender } = render(<List {...props} entries={['a', 'b']} />);
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.queryByText('Nothing here')).toBeNull();
  rerender(<List {...props} entries={[]} />);
  expect(screen.queryByRole('list')).toBeNull();
  expect(screen.getByText('Nothing here')).toBeTruthy();
});

it('a list has a place for more, and a search field is announced as one', () => {
  render(
    <>
      <Field kind="search" label="Search" />
      <List
        empty={null}
        entries={['a']}
        footer={<button type="button">More</button>}
        keyOf={(entry) => entry}
        renderEntry={(entry) => entry}
      />
    </>,
  );
  expect(screen.getByRole('searchbox', { name: 'Search' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'More' }).closest('ul')).toBeNull();
});

it('states are announced, and an error can be tried again', () => {
  const onRetry = vi.fn();
  render(
    <>
      <Loading label="Loading" />
      <Message>For your information</Message>
      <ErrorState onRetry={onRetry} retryLabel="Try again" text="Failed" />
    </>,
  );
  expect(screen.getByRole('status').textContent).toBe('Loading');
  expect(screen.getByRole('note').textContent).toBe('For your information');
  expect(screen.getByRole('alert').textContent).toBe('Failed');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

it('a dialog asks before it acts, and Escape means no', () => {
  const [onConfirm, onCancel] = [vi.fn(), vi.fn()];
  const props = {
    title: 'Delete?',
    text: 'Forever',
    confirmLabel: 'Yes',
    cancelLabel: 'No',
    onConfirm,
    onCancel,
  };
  const { rerender } = render(<ConfirmDialog {...props} isOpen={false} />);
  expect(screen.queryByRole('alertdialog')).toBeNull();
  rerender(<ConfirmDialog {...props} isOpen />);
  const dialog = screen.getByRole('alertdialog', { name: 'Delete?' });
  fireEvent(dialog, new Event('cancel', { cancelable: true }));
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
  expect(onConfirm).toHaveBeenCalledTimes(1);

  rerender(<ConfirmDialog {...props} isBusy isOpen problem="Failed" />);
  fireEvent(dialog, new Event('cancel', { cancelable: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
  expect([onConfirm, onCancel].map((mock) => mock.mock.calls.length)).toEqual([1, 1]);
  expect(screen.getByRole('alert').textContent).toBe('Failed');
});
