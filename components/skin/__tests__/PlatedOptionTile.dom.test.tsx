/**
 * @jest-environment jsdom
 */

import { render, waitFor } from '@testing-library/react';
import { PlatedOptionTile } from 'platework/src/skin/PlatedOptionRow';
import type { ReactNode } from 'react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => ({ __esModule: true, Check: () => null }));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Path: host('path'),
    Polygon: host('polygon'),
    Rect: host('rect'),
  };
});

const photo = 'https://example.com/photo.jpg';
const fallback = { uri: 'https://example.com/fallback.jpg' };

describe('PlatedOptionTile', () => {
  beforeEach(() => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-retro']);
  });

  it('shows the fallback picture only when there is no photo', async () => {
    const { container, rerender } = render(
      <PlatedOptionTile index={0} imageUrl="  " fallbackSource={fallback} />
    );
    await waitFor(() =>
      expect(container.querySelector(`img[src="${fallback.uri}"]`)).not.toBeNull()
    );

    rerender(<PlatedOptionTile index={0} imageUrl={photo} fallbackSource={fallback} />);
    await waitFor(() => expect(container.querySelector(`img[src="${photo}"]`)).not.toBeNull());
    expect(container.querySelector(`img[src="${fallback.uri}"]`)).toBeNull();
  });
});
