import { fireEvent, render } from '@testing-library/react';
import { CheckRadioBox } from 'platework/src/components/CheckRadioBox';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/utils/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: React.ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Path: host('path') };
});

const mockedTheme = jest.mocked(useTheme);

describe('CheckRadioBox on the flat skin', () => {
  it('draws no plate and toggles on press', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const onValueChange = jest.fn();
    const { container, getByText } = render(
      <CheckRadioBox label="Metric" value={false} onValueChange={onValueChange} />
    );

    expect(container.querySelector('svg')).toBeNull();
    fireEvent.click(getByText('Metric'));
    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});

describe('CheckRadioBox on the memphis skin', () => {
  it('plates the box and keeps label and toggle', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    const onValueChange = jest.fn();
    const { container, getByText } = render(
      <CheckRadioBox label="Metric" value={true} onValueChange={onValueChange} type="radio" />
    );

    expect(container.innerHTML).toContain(`${THEMES['kinetic-retro'].skin.outline.regular}px`);
    fireEvent.click(getByText('Metric'));
    expect(onValueChange).toHaveBeenCalledWith(false);
  });
});
