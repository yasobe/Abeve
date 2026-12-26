import {
  AppText,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  List,
  Loading,
  Message,
  palettes,
  ThemeProvider,
  touchSize,
} from '@repo/ui/native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';

const show = (children: ReactNode, scheme: 'light' | 'dark' = 'light', direction = 'rtl') =>
  render(
    <ThemeProvider direction={direction === 'rtl' ? 'rtl' : 'ltr'} scheme={scheme}>
      {children}
    </ThemeProvider>,
  );
const styleOf = (element: { props: Record<string, unknown> }) =>
  StyleSheet.flatten(element.props['style'] as object) as Record<string, unknown>;

it('a button has a name and a size for a finger, and can be off', async () => {
  const onPress = jest.fn();
  await show(
    <>
      <Button label="Save" onPress={onPress} />
      <Button disabled label="Off" onPress={onPress} />
    </>,
  );
  const button = screen.getByRole('button', { name: 'Save' });
  expect(styleOf(button)).toMatchObject({ minHeight: touchSize, minWidth: touchSize });
  await fireEvent.press(button);
  await fireEvent.press(screen.getByRole('button', { name: 'Off' }));
  expect(screen.getByRole('button', { name: 'Off' })).toBeDisabled();
  expect(onPress).toHaveBeenCalledTimes(1);
});

it.each(['light', 'dark'] as const)('text and controls use the %s colors', async (scheme) => {
  await show(
    <>
      <AppText>Text</AppText>
      <Field label="Name" />
    </>,
    scheme,
  );
  expect(styleOf(screen.getByText('Text'))['color']).toBe(palettes[scheme].text);
  expect(styleOf(screen.getByLabelText('Name'))).toMatchObject({
    backgroundColor: palettes[scheme].surface,
    color: palettes[scheme].text,
  });
});

it.each(['rtl', 'ltr'])('text follows the direction %s, and an address never does', async (dir) => {
  await show(
    <>
      <AppText>Text</AppText>
      <Field kind="email" label="Email" />
    </>,
    'light',
    dir,
  );
  expect(styleOf(screen.getByText('Text'))['writingDirection']).toBe(dir);
  expect(styleOf(screen.getByLabelText('Email'))['writingDirection']).toBe('ltr');
});

it('nothing limits the text size of the phone', async () => {
  await show(<AppText>Text</AppText>);
  const { props } = screen.getByText('Text');
  expect(props['allowFontScaling']).not.toBe(false);
  expect(props['maxFontSizeMultiplier']).toBeUndefined();
  expect(props['numberOfLines']).toBeUndefined();
});

it('a field reads its problem aloud', async () => {
  await show(<Field label="Name" problem="Too long" />);
  expect(screen.getByLabelText('Name. Too long')).toBeTruthy();
  expect(screen.getByRole('alert')).toHaveTextContent('Too long');
});

it('a window opens without movement for people who asked for that', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValueOnce(true);
  const window = (
    <ConfirmDialog
      cancelLabel="No"
      confirmLabel="Yes"
      isOpen
      onCancel={jest.fn()}
      onConfirm={jest.fn()}
      text="Sure?"
      title="Delete"
    />
  );
  await show(window);
  await waitFor(() => {
    expect(screen.getByLabelText('Delete')).toHaveProp('animationType', 'none');
  });
});

it('states have names, and an error can be tried again', async () => {
  const onRetry = jest.fn();
  await show(
    <>
      <Loading label="Loading" />
      <Message>Note</Message>
      <ErrorState onRetry={onRetry} retryLabel="Try again" text="Failed" />
    </>,
  );
  expect(screen.getByLabelText('Loading')).toBeTruthy();
  expect(screen.getByText('Note')).toBeTruthy();
  expect(screen.getByRole('alert')).toHaveTextContent('Failed');
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

it('a list shows its entries, or says that it is empty', async () => {
  const list = (entries: string[]) => (
    <List
      empty={<EmptyState text="Nothing here" />}
      entries={entries}
      keyOf={(entry) => entry}
      renderEntry={(entry) => <AppText>{entry}</AppText>}
    />
  );
  const { unmount } = await show(list(['a', 'b']));
  expect(screen.getByText('b')).toBeTruthy();
  expect(screen.queryByText('Nothing here')).toBeNull();
  await unmount();
  await show(list([]));
  expect(screen.getByText('Nothing here')).toBeTruthy();
});

it('a dialog asks before it acts, and does not close in the middle', async () => {
  const [onConfirm, onCancel] = [jest.fn(), jest.fn()];
  const dialog = (isBusy: boolean) => (
    <ConfirmDialog
      cancelLabel="No"
      confirmLabel="Yes"
      isBusy={isBusy}
      isOpen
      onCancel={onCancel}
      onConfirm={onConfirm}
      text="Forever"
      title="Delete?"
    />
  );
  const { unmount } = await show(dialog(false));
  await fireEvent.press(screen.getByRole('button', { name: 'No' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Yes' }));
  expect([onConfirm, onCancel].map((mock) => mock.mock.calls.length)).toEqual([1, 1]);
  await unmount();
  await show(dialog(true));
  await fireEvent.press(screen.getByRole('button', { name: 'Yes' }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
});
