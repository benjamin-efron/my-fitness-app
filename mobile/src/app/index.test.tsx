import { fireEvent, render, screen } from '@testing-library/react-native';

import Index from './index';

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
});
