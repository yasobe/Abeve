import { render } from '@testing-library/react-native';
import DesignRoute from '@/app/(app)/design';
import { config } from '@/lib/env';

const mockRedirect = jest.fn<null, [{ href: string }]>(() => null);
const mockScreen = jest.fn<null, []>(() => null);
jest.mock('expo-router', () => ({
  Redirect: (props: { href: string }) => mockRedirect(props),
  useRouter: () => ({ dismissTo: jest.fn() }),
}));
jest.mock('@/design-screen', () => ({ DesignScreen: () => mockScreen() }));
jest.mock('@/lib/env', () => ({ config: { appEnv: 'development', supabase: null } }));

beforeEach(() => {
  jest.clearAllMocks();
});

it('shows the design page outside production', async () => {
  await render(<DesignRoute />);
  expect(mockScreen).toHaveBeenCalled();
  expect(mockRedirect).not.toHaveBeenCalled();
});

it('sends a link to the design page home in production', async () => {
  jest.replaceProperty(config, 'appEnv', 'production');
  await render(<DesignRoute />);
  expect(mockRedirect).toHaveBeenCalledWith({ href: '/' });
  expect(mockScreen).not.toHaveBeenCalled();
});
