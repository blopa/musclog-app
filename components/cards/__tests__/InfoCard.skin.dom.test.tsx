import { fireEvent, render, screen } from '@testing-library/react';
import { Bell } from 'lucide-react-native';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import type { ReactNode } from 'react';

import { InfoCard, type InsightCardVariant } from '@/components/cards/InfoCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('platework/src/utils/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Svg: host('svg'), Path: host('path') };
});

const mockedTheme = jest.mocked(useTheme);
const mockedCramped = jest.mocked(useIsCramped);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

const cssColor = (color: string) => {
  const probe = document.createElement('div');
  probe.style.color = color;

  return probe.style.color;
};

describe('InfoCard skin', () => {
  beforeEach(() => {
    mockedCramped.mockReturnValue(false);
  });

  it('writes in the theme text colour on a flat skin', () => {
    mockedTheme.mockReturnValue(depth);
    render(<InfoCard variant="warning" icon={Bell} label="Reminder" message="Log it" />);

    expect(screen.getByText('Log it').style.color).toBe(cssColor(depth.colors.text.primary));
    expect(screen.getByText('Reminder').style.color).toBe(cssColor(depth.colors.status.warning));
  });

  it.each([
    ['accent', 'cyan'],
    ['success', 'primary'],
    ['warning', 'orange'],
    ['neutral', 'dark'],
  ] as [InsightCardVariant, 'cyan' | 'primary' | 'orange' | 'dark'][])(
    'writes the %s card in the ink of its %s tone',
    (variant, tone) => {
      mockedTheme.mockReturnValue(retro);
      render(<InfoCard variant={variant} icon={Bell} label="Reminder" message="Log it" />);
      const ink = cssColor(retro.skin.tones![tone].ink);

      expect(screen.getByText('Reminder').style.color).toBe(ink);
      expect(screen.getByText('Log it').style.color).toBe(ink);
    }
  );

  it('drops the sticker when the layout is cramped', () => {
    mockedTheme.mockReturnValue(retro);
    const roomy = render(<InfoCard variant="accent" icon={Bell} label="A" message="B" />);
    const roomyViews = roomy.container.querySelectorAll('div').length;
    roomy.unmount();

    mockedCramped.mockReturnValue(true);
    const cramped = render(<InfoCard variant="accent" icon={Bell} label="A" message="B" />);

    expect(cramped.container.querySelectorAll('div').length).toBeLessThan(roomyViews);
  });

  it.each([depth, retro])('expands and dismisses on the $skin.id skin', (theme) => {
    mockedTheme.mockReturnValue(theme);
    const onDismiss = jest.fn();
    render(
      <InfoCard
        variant="accent"
        icon={Bell}
        label="Insight"
        message="A long message"
        onDismiss={onDismiss}
      />
    );
    const truncated = screen.getByText('A long message').className;

    fireEvent.click(screen.getByText('A long message'));
    expect(screen.getByText('A long message').className).not.toBe(truncated);

    fireEvent.click(screen.getByRole('button', { name: /dismiss/i }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
