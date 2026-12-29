import { fireEvent, render } from '@testing-library/react';
import { Star } from 'lucide-react-native';
import { ListGroup } from 'platework/src/components/ListGroup';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import type { ReactNode } from 'react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: jest.fn() }));
jest.mock('platework/src/utils/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
jest.mock('lucide-react-native', () => {
  const icon = (name: string) => () => require('react').createElement('svg', { 'data-icon': name });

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

  return { __esModule: true, default: host('svg'), Path: host('path') };
});

const mockedTheme = jest.mocked(useTheme);
const mockedCramped = jest.mocked(useIsCramped);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

const renderCard = (overrides: Partial<Parameters<typeof SettingsCard>[0]> = {}) => {
  const onPress = jest.fn();
  const utils = render(
    <SettingsCard
      icon={<Star />}
      title="Units"
      subtitle="Metric or imperial"
      onPress={onPress}
      {...overrides}
    />
  );

  return { ...utils, onPress };
};

describe('SettingsCard on the flat skin', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(depth);
    mockedCramped.mockReturnValue(false);
  });

  it('keeps role, label, hint text and press', () => {
    const { getByRole, getByText, onPress } = renderCard();

    expect(getByRole('button').getAttribute('aria-label')).toBe('Units');
    expect(getByText('Units')).toBeTruthy();
    expect(getByText('Metric or imperial')).toBeTruthy();
    fireEvent.click(getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws no SVG surface and no plate padding', () => {
    const { container } = renderCard();

    expect(container.querySelector('path')).toBeNull();
    expect(
      Array.from(container.querySelectorAll('div')).some((d) => d.style.paddingRight !== '')
    ).toBe(false);
  });
});

describe('SettingsCard on the memphis skin', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(retro);
    mockedCramped.mockReturnValue(false);
  });

  it('keeps role, label and press and draws the plate padding', () => {
    const { getByRole, getByText, container, onPress } = renderCard();

    expect(getByRole('button').getAttribute('aria-label')).toBe('Units');
    expect(getByText('Units')).toBeTruthy();
    expect(
      Array.from(container.querySelectorAll('div')).some(
        (d) => d.style.paddingRight === `${retro.skin.plateOffset.sm}px`
      )
    ).toBe(true);
    fireEvent.click(getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('drops the icon sticker when cramped but keeps the title and press', () => {
    mockedCramped.mockReturnValue(true);
    const { getByRole, getByText, container, onPress } = renderCard();

    expect(container.querySelector('[data-icon="Star"]')).toBeNull();
    expect(getByText('Units')).toBeTruthy();
    fireEvent.click(getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows the icon sticker when not cramped', () => {
    const { container } = renderCard();

    expect(container.querySelector('[data-icon="Star"]')).not.toBeNull();
  });

  it('replaces the yellow chevron chip with a passed rightIcon', () => {
    const { container, getByTestId } = renderCard({
      rightIcon: <span data-testid="custom-right" />,
    });

    expect(getByTestId('custom-right')).toBeTruthy();
    expect(container.querySelector('[data-icon="ChevronRight"]')).toBeNull();
  });

  it('draws the yellow chevron chip by default', () => {
    const { container } = renderCard();

    expect(container.querySelector('[data-icon="ChevronRight"]')).not.toBeNull();
  });
});

describe('SettingsCard inside a ListGroup on the memphis skin', () => {
  it('keeps its row role inside the plated list', () => {
    mockedTheme.mockReturnValue(retro);
    mockedCramped.mockReturnValue(false);
    const { getByRole } = render(
      <ListGroup>
        <SettingsCard icon={<Star />} title="Units" subtitle="Metric" onPress={jest.fn()} />
      </ListGroup>
    );

    expect(getByRole('button').getAttribute('aria-label')).toBe('Units');
  });
});
