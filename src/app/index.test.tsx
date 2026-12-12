import { fireEvent, render, screen } from '@testing-library/react-native';

import Index from './index';

const mockPush = jest.fn();

/**
 * `Link` is mocked the same way `router.push` is mocked in
 * `calibrate/index.test.tsx` and `useLocalSearchParams` in
 * `calibrate/[id].test.tsx` — the real `expo-router` navigator needs a
 * root layout/route table to resolve `href`s, which is unrelated to
 * what this screen owns. The stub renders `href` as a pressable text
 * node so the test can assert on what a user actually perceives
 * (a link they can tap) without standing up real navigation.
 */
jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
      <Text accessibilityRole="link" onPress={() => mockPush(href)}>
        {children}
      </Text>
    ),
  };
});

describe('Index', () => {
  afterEach(() => {
    mockPush.mockClear();
  });

  it('shows Start workout as the first link', async () => {
    await render(<Index />);

    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveTextContent('Start workout');
  });

  it('navigates to /workout when Start workout is pressed', async () => {
    await render(<Index />);

    await fireEvent.press(screen.getByText('Start workout'));

    expect(mockPush).toHaveBeenCalledWith('/workout');
  });

  it('lists History right below Start workout, then This week, above calibration, the program builder and My Gym, with Debug tools last', async () => {
    await render(<Index />);

    expect(screen.getAllByRole('link').map((link) => link.props.children)).toEqual([
      'Start workout',
      'History',
      'This week',
      'Start Exercise Calibration',
      'Program Builder',
      'My Gym',
      'Debug tools',
    ]);
  });

  it('navigates to /debug when Debug tools is pressed', async () => {
    await render(<Index />);

    await fireEvent.press(screen.getByText('Debug tools'));

    expect(mockPush).toHaveBeenCalledWith('/debug');
  });

  it('navigates to /gym when My Gym is pressed', async () => {
    await render(<Index />);

    await fireEvent.press(screen.getByText('My Gym'));

    expect(mockPush).toHaveBeenCalledWith('/gym');
  });

  it('navigates to /week when This week is pressed', async () => {
    await render(<Index />);

    await fireEvent.press(screen.getByText('This week'));

    expect(mockPush).toHaveBeenCalledWith('/week');
  });

  it('navigates to /history when History is pressed', async () => {
    await render(<Index />);

    await fireEvent.press(screen.getByText('History'));

    expect(mockPush).toHaveBeenCalledWith('/history');
  });

  it('renders a link to the exercise calibration list', async () => {
    await render(<Index />);

    expect(screen.getByText('Start Exercise Calibration')).toBeOnTheScreen();
  });

  it('renders a link to the program builder', async () => {
    await render(<Index />);

    expect(screen.getByText('Program Builder')).toBeOnTheScreen();
  });

  it('navigates to /calibrate when the calibration link is pressed', async () => {
    await render(<Index />);

    await fireEvent.press(screen.getByText('Start Exercise Calibration'));

    expect(mockPush).toHaveBeenCalledWith('/calibrate');
  });

  it('navigates to /program when the program builder link is pressed', async () => {
    await render(<Index />);

    await fireEvent.press(screen.getByText('Program Builder'));

    expect(mockPush).toHaveBeenCalledWith('/program');
  });
});
