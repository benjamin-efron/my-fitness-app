import { render } from '@testing-library/react-native';

import RootLayout from './_layout';

const mockStack = jest.fn();

jest.mock('expo-router', () => ({
  Stack: (props: unknown) => {
    mockStack(props);
    return null;
  },
}));

describe('RootLayout', () => {
  it('keeps the header opaque so screens start below it instead of behind it', async () => {
    await render(<RootLayout />);

    expect(mockStack).toHaveBeenCalledWith(
      expect.objectContaining({ screenOptions: expect.objectContaining({ headerTransparent: false }) })
    );
  });
});
