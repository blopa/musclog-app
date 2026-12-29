import { render } from '@testing-library/react';
import { NumericTextField } from 'platework/src/components/NumericTextField';
import type { ReactNode } from 'react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/utils/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Path: host('path') };
});

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];

describe('NumericTextField on the flat skin', () => {
  it('draws no plate and keeps its value and placeholder', () => {
    mockedTheme.mockReturnValue(depth);
    const { container, getByLabelText, getByText } = render(
      <NumericTextField
        value=""
        placeholder="0"
        onChangeText={jest.fn()}
        accessibilityLabel="Reps"
      />
    );

    expect(container.querySelector('svg')).toBeNull();
    expect((getByLabelText('Reps') as HTMLInputElement).value).toBe('');
    expect(getByText('0')).toBeTruthy();
  });
});
