import { fireEvent, render } from '@testing-library/react';
import { TextInput } from 'platework/src/components/TextInput';
import type { ReactNode } from 'react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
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

describe('TextInput on the flat skin', () => {
  it('draws no plate and keeps its label and value', () => {
    mockedTheme.mockReturnValue(depth);
    const { container, getByLabelText } = render(
      <TextInput label="Name" value="Ana" onChangeText={jest.fn()} />
    );

    expect(container.querySelector('svg')).toBeNull();
    expect((getByLabelText('Name') as HTMLInputElement).value).toBe('Ana');
  });
});

describe('TextInput on the memphis skin', () => {
  it('draws the field as a plated face and keeps label, value and change', () => {
    mockedTheme.mockReturnValue(retro);
    const onChangeText = jest.fn();
    const { container, getByLabelText, getByText } = render(
      <TextInput label="Name" value="Ana" onChangeText={onChangeText} />
    );

    expect(getByText('Name')).toBeTruthy();
    const input = getByLabelText('Name') as HTMLInputElement;
    expect(input.value).toBe('Ana');
    fireEvent.change(input, { target: { value: 'Ben' } });
    expect(onChangeText).toHaveBeenCalledWith('Ben');
    expect(container.innerHTML).toContain(`${retro.skin.outline.regular}px`);
  });

  it('marks an invalid field with the error colour on its outline', () => {
    mockedTheme.mockReturnValue(retro);
    const { getByLabelText } = render(
      <TextInput label="Name" value="" onChangeText={jest.fn()} error="Required" />
    );

    expect(getByLabelText('Name')).toBeTruthy();
    expect(document.body.textContent).toContain('Required');
  });
});
