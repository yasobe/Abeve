import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { loadAsync } from 'expo-font';
import { DesignScreen } from '@/design-screen';
import { renderScreen } from './support';

jest.mock('expo-font', () => ({ loadAsync: jest.fn(() => Promise.resolve()) }));
const press = (name: RegExp | string) => fireEvent.press(screen.getByRole('button', { name }));

async function chooseLook(name: string) {
  await press(/^ערכת עיצוב/);
  await fireEvent.press(await screen.findByRole('radio', { name }));
}

it('changes the look of the whole app and remembers it', async () => {
  const { store, applyTheme } = await renderScreen(<DesignScreen onClose={jest.fn()} />);
  await screen.findByRole('heading', { name: 'עמוד העיצוב' });
  await chooseLook('נועז');
  await waitFor(() => {
    expect(applyTheme).toHaveBeenLastCalledWith('system', '#f6b9cf');
  });
  expect(store.get()?.look).toBe('bold');
});

it('works also when the fonts could not be read', async () => {
  const report = jest.spyOn(console, 'error').mockImplementation();
  jest.mocked(loadAsync).mockRejectedValue(new Error('no file'));
  const { store } = await renderScreen(<DesignScreen onClose={jest.fn()} />);
  await screen.findByRole('heading', { name: 'עמוד העיצוב' });
  await chooseLook('ידידותי');
  await waitFor(() => {
    expect(store.get()?.look).toBe('friendly');
  });
  expect(screen.getByRole('heading', { name: 'עמוד העיצוב' })).toBeOnTheScreen();
  expect(report).toHaveBeenCalled();
});
