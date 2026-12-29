/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react';
import { Share2 } from 'lucide-react-native';
import { IconButton } from 'platework/src/components/IconButton';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-native', () => ({
  ...jest.requireActual('react-native'),
  Pressable: ({
    accessibilityLabel,
    accessibilityHint,
  }: {
    accessibilityLabel?: string;
    accessibilityHint?: string;
  }) =>
    require('react').createElement('button', {
      'aria-label': accessibilityLabel,
      'data-hint': accessibilityHint,
    }),
}));

describe('IconButton', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)(
    'passes its accessibility hint to the key on %s',
    (id) => {
      jest.mocked(useTheme).mockReturnValue(THEMES[id]);
      render(
        <IconButton
          icon={Share2}
          variant="header"
          accessibilityLabel="Share"
          accessibilityHint="Sends a summary of the session"
        />
      );

      expect(screen.getByLabelText('Share').getAttribute('data-hint')).toBe(
        'Sends a summary of the session'
      );
    }
  );
});
