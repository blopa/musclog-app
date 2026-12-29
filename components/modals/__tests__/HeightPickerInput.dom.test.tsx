/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react';

import { HeightPickerInput } from '@/components/modals/HeightPickerInput';

jest.mock('@/utils/sentry', () => ({}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('platework/src/skin/SkinBox', () => {
  const { View } = jest.requireActual('react-native');

  return { SkinBox: View };
});
jest.mock('platework/src/skin/FieldSurface', () => ({ FieldSurface: () => null }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    skin: { plateOffset: { md: 0 } },
    iconSize: { sm: 16 },
    colors: { text: { tertiary: '#000' } },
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
