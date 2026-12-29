import { fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { CalorieTargetCard } from '@/components/nutrition/CalorieTargetCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key }),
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
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

const estimate = {
  hint: 'Hint text',
  balance: 'deficit' as const,
  balanceLabel: 'Balance label',
  tissueHint: 'Tissue hint text',
};

function renderCard(overrides: Partial<Parameters<typeof CalorieTargetCard>[0]> = {}) {
  const props = {
    value: '2000',
    unit: 'kcal',
    isEditing: false,
    inputRef: { current: null },
    inputValue: '2000',
    onChangeText: jest.fn(),
    onBlur: jest.fn(),
    onSubmitEditing: jest.fn(),
    onPressValue: jest.fn(),
    onDecrease: jest.fn(),
    onIncrease: jest.fn(),
    estimate: null,
    ...overrides,
  };

  return { props, ...render(<CalorieTargetCard {...props} />) };
}

describe.each([
  ['flat', depth],
  ['memphis', retro],
])('CalorieTargetCard on the %s skin', (_name, theme) => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(theme);
  });

  it('shows the value and unit', () => {
    const { getByText } = renderCard();

    expect(getByText('2000')).toBeTruthy();
    expect(getByText('kcal')).toBeTruthy();
  });

  it('calls the decrease and increase handlers', () => {
    const { getByLabelText, props } = renderCard();

    fireEvent.click(getByLabelText('common.a11y.decrease'));
    fireEvent.click(getByLabelText('common.a11y.increase'));

    expect(props.onDecrease).toHaveBeenCalledTimes(1);
    expect(props.onIncrease).toHaveBeenCalledTimes(1);
  });

  it('calls onPressValue when the value is pressed', () => {
    const { getByText, props } = renderCard();

    fireEvent.click(getByText('2000'));

    expect(props.onPressValue).toHaveBeenCalledTimes(1);
  });

  it('renders an input holding inputValue while editing', () => {
    const { container } = renderCard({ isEditing: true, inputValue: '1800' });

    const input = container.querySelector('input') as HTMLInputElement;
    expect(input).not.toBeNull();
    expect(input.value).toBe('1800');
  });

  it('shows the estimate hint, balance label and tissue hint', () => {
    const { getByText } = renderCard({ estimate });

    expect(getByText('Hint text')).toBeTruthy();
    expect(getByText('Balance label')).toBeTruthy();
    expect(getByText('Tissue hint text')).toBeTruthy();
  });

  it('shows none of the estimate lines when estimate is null', () => {
    const { queryByText } = renderCard({ estimate: null });

    expect(queryByText('Hint text')).toBeNull();
    expect(queryByText('Balance label')).toBeNull();
    expect(queryByText('Tissue hint text')).toBeNull();
  });
});

describe('CalorieTargetCard test id', () => {
  it('has the calorie-target-card test id on the memphis skin only', () => {
    mockedTheme.mockReturnValue(retro);
    const retroRender = renderCard();
    expect(retroRender.queryByTestId('calorie-target-card')).not.toBeNull();
    retroRender.unmount();

    mockedTheme.mockReturnValue(depth);
    const flatRender = renderCard();
    expect(flatRender.queryByTestId('calorie-target-card')).toBeNull();
  });
});
