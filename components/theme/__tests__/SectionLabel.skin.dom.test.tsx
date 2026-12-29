import { render } from '@testing-library/react';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import type { ReactNode } from 'react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Path: host('path') };
});

const mockedTheme = jest.mocked(useTheme);

describe('SectionLabel on the flat skin', () => {
  it('draws no underline bar and keeps the header role and text', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const { container, getByRole } = render(<SectionLabel>Goals</SectionLabel>);

    expect(container.querySelector('svg')).toBeNull();
    expect(getByRole('heading').textContent).toBe('Goals');
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBe(0);
  });
});

describe('SectionLabel on the memphis skin', () => {
  it('adds a hidden primary-tone bar under the text and keeps the header role', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    const { getByRole, getByText } = render(<SectionLabel>Goals</SectionLabel>);

    expect(getByRole('heading').textContent).toBe('Goals');
    const label = getByText('Goals');
    const bar = label.parentElement?.lastElementChild as HTMLElement;
    expect(bar).toBeTruthy();
    expect(bar.textContent).toBe('');
    expect(bar.parentElement).toBe(label.parentElement);
  });
});
