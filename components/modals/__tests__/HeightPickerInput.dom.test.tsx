/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react';

import { HeightPickerInput } from '@/components/modals/HeightPickerInput';

jest.mock('@/utils/sentry', () => ({}));
jest.mock('@/components/skin/SkinBox', () => {
  const { Pressable } = jest.requireActual('react-native');

  return { SkinPressable: Pressable };
});
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    iconSize: { sm: 16, xs: 12 },
    colors: {
      status: { indigo20: '#000' },
      accent: { primary: '#000' },
      text: { secondary: '#000' },
    },
  }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

describe('HeightPickerInput required marker', () => {
  it('shows an asterisk and marks the button required when required', () => {
    render(<HeightPickerInput totalInches={70} onPress={jest.fn()} label="Height" required />);

    expect(screen.getByText('*')).toBeTruthy();
    const button = screen.getByRole('button');
    expect(button.getAttribute('aria-required')).toBe('true');
  });

  it('shows no asterisk and no required mark by default', () => {
    render(<HeightPickerInput totalInches={70} onPress={jest.fn()} label="Height" />);

    expect(screen.queryByText('*')).toBeNull();
    expect(screen.getByRole('button').getAttribute('aria-required')).not.toBe('true');
  });
});
