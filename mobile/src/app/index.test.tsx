import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { setItemAsync } from 'expo-secure-store';

import Index from './index';
import { resetSecureStore, secureStoreUses } from '@/testing/secureStore';
import { makeServers, PHONE_SETTINGS } from '@/testing/servers';

const mockPush = jest.fn();

// Real navigation needs the whole route table: links just record where they go, and the header title shows as text.
jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
      <Text accessibilityRole="link" onPress={() => mockPush(href)}>
        {children}
      </Text>
    ),
    Stack: { Screen: ({ options }: { options: { title: string } }) => <Text>{`Title: ${options.title}`}</Text> },
  };
});

beforeEach(() => mockPush.mockClear());

describe('Home', () => {
  it('shows Home as the header title', async () => {
    await render(<Index />);

    expect(screen.getByText('Title: Home')).toBeOnTheScreen();
  });

  it('lists Start workout, History, Calibration, Program, My Gym and Debug tools, in that order', async () => {
    await render(<Index />);

    expect(screen.getAllByRole('link').map((link) => link.props.children)).toEqual([
      'Start workout',
      'History',
      'Calibration',
      'Program',
      'My Gym',
      'Debug tools',
    ]);
  });

  it.each([
    ['Start workout', '/workout'],
    ['History', '/history'],
    ['Calibration', '/calibrate'],
    ['Program', '/program'],
    ['My Gym', '/gym'],
    ['Debug tools', '/debug'],
  ])('%s opens %s', async (label, href) => {
    await render(<Index />);

    await fireEvent.press(screen.getByRole('link', { name: label }));

    expect(mockPush).toHaveBeenCalledWith(href);
  });

  describe('when signing in is set up', () => {
    const environment = { ...process.env };
    const realFetch = globalThis.fetch;

    beforeEach(() => {
      Object.assign(process.env, PHONE_SETTINGS);
      delete process.env.EXPO_PUBLIC_COGNITO_ENDPOINT;
    });
    afterEach(() => {
      process.env = { ...environment };
      globalThis.fetch = realFetch;
      resetSecureStore();
    });

    const links = () => screen.getAllByRole('link').map((link) => link.props.children);

    it('links to Account, before Debug tools', async () => {
      await render(<Index />);

      expect(links().slice(-3)).toEqual(['My Gym', 'Account', 'Debug tools']);
      await fireEvent.press(screen.getByRole('link', { name: 'Account' }));
      expect(mockPush).toHaveBeenCalledWith('/account');
    });

    it('links to it when a setting is wrong', async () => {
      process.env.EXPO_PUBLIC_API_URL = 'http://api.example.com';

      await render(<Index />);

      expect(links()).toContain('Account');
    });

    it("contacts nobody and doesn't read the sign-in", async () => {
      const servers = makeServers();
      globalThis.fetch = servers.fetch as typeof fetch;
      await setItemAsync('signIn.example.accessToken', 'a token');
      const uses = secureStoreUses().length;

      await render(<Index />);
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

      expect(servers.requests).toEqual([]);
      expect(secureStoreUses()).toHaveLength(uses);
    });
  });
});
