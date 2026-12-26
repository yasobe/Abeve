// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ItemCard } from '../src';

it('shows the title and subtitle as text, never as HTML', () => {
  render(<ItemCard title="<b>Item</b>" subtitle="1.1.2026" />);
  expect(screen.getByText('<b>Item</b>')).toBeTruthy();
  expect(screen.getByText('1.1.2026')).toBeTruthy();
});
