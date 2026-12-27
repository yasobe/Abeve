// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { BarChart, DateField, Menu, Table, Tabs } from '../src';

afterEach(cleanup);

const items = [
  { id: 'a', label: 'First' },
  { id: 'b', label: 'Second' },
] as const;

it('a menu opens on the one that is chosen, and the keyboard goes around it', () => {
  const onSelect = vi.fn();
  render(<Menu chosen="b" closeLabel="Close" items={items} label="Order" onSelect={onSelect} />);
  const button = screen.getByRole('button', { name: 'Order' });
  expect(screen.queryByRole('menu')).toBeNull();
  fireEvent.click(button);
  const second = screen.getByRole('menuitemradio', { name: 'Second', checked: true });
  expect(document.activeElement).toBe(second);
  fireEvent.keyDown(second, { key: 'ArrowDown' });
  const first = screen.getByRole('menuitemradio', { name: 'First', checked: false });
  expect(document.activeElement).toBe(first);
  fireEvent.click(first);
  expect(onSelect).toHaveBeenCalledExactlyOnceWith('a');
  expect(screen.queryByRole('menu')).toBeNull();
  expect(document.activeElement).toBe(button);
});

it('Escape closes a menu without choosing, and so does leaving it', () => {
  const onSelect = vi.fn();
  render(
    <>
      <Menu closeLabel="Close" items={items} label="Actions" onSelect={onSelect} />
      <button type="button">Other</button>
    </>,
  );
  const button = screen.getByRole('button', { name: 'Actions' });
  fireEvent.click(button);
  fireEvent.keyDown(screen.getByRole('menuitem', { name: 'First' }), { key: 'Escape' });
  expect(screen.queryByRole('menu')).toBeNull();
  expect(document.activeElement).toBe(button);
  fireEvent.click(button);
  screen.getByRole('button', { name: 'Other' }).focus();
  fireEvent.blur(screen.getByRole('menuitem', { name: 'First' }), {
    relatedTarget: screen.getByRole('button', { name: 'Other' }),
  });
  expect(screen.queryByRole('menu')).toBeNull();
  expect(onSelect).not.toHaveBeenCalled();
});

it.each([
  ['rtl', 'ArrowLeft', 'ArrowRight'],
  ['ltr', 'ArrowRight', 'ArrowLeft'],
])('in %s the arrows move between the tabs the way they are drawn', (dir, next, previous) => {
  const tabs = ['One', 'Two', 'Three'].map((label) => ({
    id: label,
    label,
    content: `About ${label}`,
  }));
  render(
    <div style={{ direction: dir as 'rtl' | 'ltr' }}>
      <Tabs label="Parts" tabs={tabs} />
    </div>,
  );
  expect(screen.getByRole('tabpanel', { name: 'One' }).textContent).toBe('About One');
  const move = (key: string) => {
    fireEvent.keyDown(document.activeElement ?? document.body, { key });
    return screen.getByRole('tab', { selected: true }).textContent;
  };
  screen.getByRole('tab', { name: 'One' }).focus();
  expect([move(next), move(previous), move(previous), move('Home'), move('End')]).toEqual([
    'Two',
    'One',
    'Three',
    'One',
    'Three',
  ]);
  expect(screen.getByRole('tabpanel', { name: 'Three' }).textContent).toBe('About Three');
});

it('a table names its columns and its rows', () => {
  render(<Table caption="Items" columns={['Name', 'Count']} rows={[['A', 1]]} />);
  expect(screen.getByRole('table', { name: 'Items' })).toBeTruthy();
  expect(screen.getByRole('columnheader', { name: 'Count' })).toBeTruthy();
  expect(screen.getByRole('rowheader', { name: 'A' })).toBeTruthy();
});

it('a chart writes every value, and measures all the bars by the longest', () => {
  const draw = (values: number[]) => {
    cleanup();
    render(
      <BarChart bars={values.map((value) => ({ label: `v${value}`, value }))} title="Count" />,
    );
    return screen.getAllByRole('listitem').map((bar) => {
      const line = bar.querySelector('i');
      return [bar.querySelector('b')?.textContent, line?.style.getPropertyValue('--part')];
    });
  };
  expect(draw([10, 5, 0])).toEqual([
    ['10', '100%'],
    ['5', '50%'],
    ['0', '0%'],
  ]);
  expect(draw([0])).toEqual([['0', '0%']]);
});

it('a date field sends the day, and works in a form without a handler', () => {
  const onChange = vi.fn();
  render(<DateField label="Day" onChange={onChange} value="" />);
  fireEvent.change(screen.getByLabelText('Day'), { target: { value: '2026-12-31' } });
  expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-12-31');
  cleanup();
  render(<DateField defaultValue="2026-01-02" label="From" name="from" />);
  expect(screen.getByLabelText<HTMLInputElement>('From').value).toBe('2026-01-02');
});
