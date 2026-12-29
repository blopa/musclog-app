import { render, screen } from '@testing-library/react';
import { Scale } from 'lucide-react-native';
import { SKIN_BOX_TONES } from 'platework/src/theme/skinBox';
import type { ReactNode } from 'react';

import { HistoryBodyMetricCard, type HistoryEntry } from '@/components/cards/HistoryBodyMetricCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({
  useDisplayFont: () =>
    (
      jest.requireMock('@/hooks/useTheme') as { useTheme: () => { skin: { displayFont: unknown } } }
    ).useTheme().skin.displayFont
      ? { fontStyle: 'italic' }
      : {},
}));
jest.mock('platework/src/utils/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
jest.mock('lucide-react-native', () => {
  const icon =
    (name: string) =>
    ({ color }: { color?: string }) =>
      require('react').createElement('svg', { 'data-icon': name, 'data-color': color });

  return new Proxy(
    { __esModule: true },
    {
      get: (target, name) =>
        name in target ? target[name as keyof typeof target] : icon(String(name)),
    }
  );
});
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Circle: host('circle'),
    G: host('g'),
    Path: host('path'),
    Polygon: host('polygon'),
    Rect: host('rect'),
  };
});

const mockedTheme = jest.mocked(useTheme);

const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];

function cssColor(color: string): string {
  const probe = document.createElement('div');
  probe.style.color = color;
  return probe.style.color;
}

function makeEntry(overrides: Partial<HistoryEntry> = {}): HistoryEntry {
  return {
    id: 'entry-1',
    date: 'Jan 15, 2026',
    value: '78.4 kg',
    change: null,
    changeType: null,
    note: 'No change',
    icon: Scale,
    iconColor: '#38bdf8',
    iconBg: 'rgba(56, 189, 248, 0.15)',
    ...overrides,
  };
}

describe('HistoryBodyMetricCard skin', () => {
  it('keeps flat opacity, icon color, and no displayFont or retro plate padding on flat skin', () => {
    mockedTheme.mockReturnValue(depth);
    const entry = makeEntry({ opacity: 0.7, note: 'Baseline', isBaseline: true });
    const { container } = render(<HistoryBodyMetricCard entry={entry} index={1} />);

    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper.style.opacity).toBe('0.7');

    expect(screen.getByText('78.4 kg').style.fontStyle).not.toBe('italic');
    expect(screen.getByText('Baseline').style.fontStyle).not.toBe('italic');
    expect(container.querySelector('[data-icon="Scale"]')?.getAttribute('data-color')).toBe(
      entry.iconColor
    );
    expect(container.querySelector('path')).toBeNull();
    expect(
      Array.from(container.querySelectorAll('div')).some(
        (node) => node.style.paddingRight === `${retro.skin.plateOffset.sm}px`
      )
    ).toBe(false);
  });

  it('renders latest entry on retro with lilac tilted sticker, displayFont value, and info SkinTag', () => {
    mockedTheme.mockReturnValue(retro);
    const tones = retro.skin.tones!;
    const entry = makeEntry({ note: 'No change' });
    const { container } = render(<HistoryBodyMetricCard entry={entry} index={0} />);

    expect(container.querySelector('[data-icon="Scale"]')?.getAttribute('data-color')).toBe(
      tones.lilac.ink
    );
    expect(
      Array.from(container.querySelectorAll('div')).some((node) =>
        node.style.transform?.includes('rotate(-3deg)')
      )
    ).toBe(true);

    expect(screen.getByText('78.4 kg').style.fontStyle).toBe('italic');

    const note = screen.getByText('No change');
    expect(note.style.fontStyle).toBe('italic');
    expect(note.style.color).toBe(cssColor(tones[SKIN_BOX_TONES.info].ink));
    expect(
      Array.from(container.querySelectorAll('div')).some(
        (node) => node.style.paddingRight === `${retro.skin.plateOffset.sm}px`
      )
    ).toBe(true);
  });

  it('renders baseline entry on retro with full opacity, dark tilted sticker, and neutral SkinTag', () => {
    mockedTheme.mockReturnValue(retro);
    const tones = retro.skin.tones!;
    const entry = makeEntry({ note: 'Baseline', isBaseline: true, opacity: 0.7 });
    const { container } = render(<HistoryBodyMetricCard entry={entry} index={1} />);

    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper.style.opacity).toBe('1');

    expect(container.querySelector('[data-icon="Scale"]')?.getAttribute('data-color')).toBe(
      tones.dark.ink
    );
    expect(
      Array.from(container.querySelectorAll('div')).some((node) =>
        node.style.transform?.includes('rotate(2deg)')
      )
    ).toBe(true);

    const note = screen.getByText('Baseline');
    expect(note.style.fontStyle).toBe('italic');
    expect(note.style.color).toBe(cssColor(retro.colors.text.primary));
    expect(
      Array.from(container.querySelectorAll('div')).some(
        (node) =>
          node.style.paddingRight === `${retro.skin.plateOffset.sm}px` &&
          node.textContent?.includes('Baseline')
      )
    ).toBe(true);
  });

  it.each([
    ['down', '-0.6 kg', 'TrendingDown', 'primary'],
    ['up', '+0.4 kg', 'TrendingUp', 'warning'],
  ] as const)(
    'renders %s change entry on retro with plated SkinBox, %s tone ink, and displayFont',
    (changeType, change, iconName, toneKey) => {
      mockedTheme.mockReturnValue(retro);
      const tones = retro.skin.tones!;
      const expectedInk = tones[SKIN_BOX_TONES[toneKey]].ink;
      const entry = makeEntry({
        change,
        changeType,
        note: 'vs previous',
      });
      const { container } = render(<HistoryBodyMetricCard entry={entry} index={2} />);

      expect(container.querySelector(`[data-icon="${iconName}"]`)?.getAttribute('data-color')).toBe(
        expectedInk
      );

      const changeLabel = screen.getByText(change);
      expect(changeLabel.style.fontStyle).toBe('italic');
      expect(changeLabel.style.color).toBe(cssColor(expectedInk));

      const note = screen.getByText('vs previous');
      expect(note.style.fontStyle).toBe('italic');

      expect(
        Array.from(container.querySelectorAll('div')).some(
          (node) =>
            node.style.paddingRight === `${retro.skin.plateOffset.sm}px` &&
            node.textContent?.includes(change)
        )
      ).toBe(true);
    }
  );
});
