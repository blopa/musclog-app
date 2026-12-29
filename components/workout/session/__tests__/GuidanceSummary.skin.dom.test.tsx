import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

import { GuidanceSummary } from '../GuidanceSummary';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => ({ ChevronRight: () => null }));
jest.mock('platework/src/components/TextButton', () => ({ TextButton: () => null }));
jest.mock('@/components/workout/useAdjustmentMessage', () => ({
  useAdjustmentMessage: () => null,
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: String }),
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  ...jest.requireActual('platework/src/skin/SkinBox'),
  SkinBox: ({ children, className }: { children: ReactNode; className?: string }) => (
    <div data-testid="guidance-box" data-classes={className}>
      {children}
    </div>
  ),
}));

const mockedTheme = jest.mocked(useTheme);

describe('GuidanceSummary box', () => {
  const classesFor = (themeId: 'kinetic-retro' | 'kinetic-depth', flat: boolean) => {
    mockedTheme.mockReturnValue(THEMES[themeId]);
    render(
      <GuidanceSummary state="learning" rule={null} units="metric" onWhy={jest.fn()} flat={flat} />
    );

    return screen.getByTestId('guidance-box').getAttribute('data-classes') ?? '';
  };

  it('has no padding of its own when it is drawn without a box', () => {
    expect(classesFor('kinetic-depth', true)).toBe('gap-1');
  });

  it.each([true, false])('pads its content whenever a skin outlines it (flat: %s)', (flat) => {
    expect(classesFor('kinetic-retro', flat).split(' ')).toContain('p-3');
  });
});
