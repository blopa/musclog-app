import 'react-native-css-interop/dist/runtime/components';

import { fireEvent, render } from '@testing-library/react';
import { Button } from 'platework/src/components/Button';
import { getButtonSkinLook } from 'platework/src/components/buttonMetrics';
import type { ReactNode } from 'react';
import { Platform, View } from 'react-native';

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

describe('Button on the flat skin', () => {
  it('draws no plate and keeps its role, label and press', () => {
    mockedTheme.mockReturnValue(depth);
    const onPress = jest.fn();
    const { container, getByRole } = render(
      <Button label="Save" onPress={onPress} testID="save" />
    );

    expect(container.querySelector('svg')).toBeNull();
    const button = getByRole('button');
    expect(button.textContent).toBe('Save');
    fireEvent.click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('ignores platedTone and stickerTone on the flat skin', () => {
    mockedTheme.mockReturnValue(depth);
    const onPress = jest.fn();
    const { container, getByRole, getByTestId } = render(
      <Button
        label="Finish workout"
        variant="outline"
        platedTone="lilac"
        stickerTone="primary"
        icon={() => <View testID="action-icon" />}
        onPress={onPress}
      />
    );

    expect(container.querySelector('svg')).toBeNull();
    expect(getByTestId('action-icon')).toBeTruthy();
    const button = getByRole('button');
    expect(button.textContent).toBe('Finish workout');
    fireEvent.click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('Button on the memphis skin', () => {
  it('prints the label in the primary tone ink on its fill and keeps role and press', () => {
    mockedTheme.mockReturnValue(retro);
    const onPress = jest.fn();
    const { getByRole, getByText } = render(<Button label="Save" onPress={onPress} />);

    const button = getByRole('button');
    fireEvent.click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(getByText('Save')).toBeTruthy();
    const label = getByText('Save') as HTMLElement;
    expect(label.style.color).not.toBe('');
  });

  it('pads the wrapper by the plate and keeps a disabled button plate-free, dashed and unpressable', () => {
    mockedTheme.mockReturnValue(retro);
    const onPress = jest.fn();
    const { container, getByRole, getByText } = render(
      <Button label="Save" size="md" disabled onPress={onPress} testID="save" />
    );

    const button = getByRole('button');
    fireEvent.click(button);
    expect(onPress).not.toHaveBeenCalled();
    const padded = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
      (node) => node.style.paddingRight === `${retro.skin.plateOffset.sm}px`
    );
    expect(padded).toHaveLength(0);
    const dashed = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
      (node) => node.style.borderTopStyle === 'dashed'
    );
    expect(dashed.length).toBeGreaterThan(0);
    expect((getByText('Save') as HTMLElement).style.fontStyle).toBe('italic');
  });

  it('draws the plate for an enabled button including outline', () => {
    mockedTheme.mockReturnValue(retro);
    const { container } = render(<Button label="Save" size="md" />);

    const padded = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
      (node) => node.style.paddingRight === `${retro.skin.plateOffset.sm}px`
    );
    expect(padded.length).toBeGreaterThan(0);

    const outline = render(<Button label="Cancel" variant="outline" size="md" />);
    const outlinePadded = Array.from(outline.container.querySelectorAll<HTMLElement>('div')).filter(
      (node) => node.style.paddingRight === `${retro.skin.plateOffset.sm}px`
    );
    expect(outlinePadded.length).toBeGreaterThan(0);
  });

  it('renders a sticker and plated slab when platedTone and stickerTone are enabled', () => {
    mockedTheme.mockReturnValue(retro);
    const onPress = jest.fn();
    const { container, getByRole, getByTestId } = render(
      <Button
        label="Finish workout"
        variant="outline"
        platedTone="lilac"
        stickerTone="primary"
        size="md"
        icon={() => <View testID="action-icon" />}
        onPress={onPress}
      />
    );

    const slabPadded = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
      (node) => node.style.paddingRight === `${retro.skin.plateOffset.md}px`
    );
    expect(slabPadded.length).toBeGreaterThan(0);

    const stickerPadded = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
      (node) => node.style.paddingRight === `${retro.skin.plateOffset.sm}px`
    );
    expect(stickerPadded.length).toBeGreaterThan(0);
    expect(getByTestId('action-icon')).toBeTruthy();

    fireEvent.click(getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('drops the plate and shows a dashed disabled border when platedTone and stickerTone are disabled', () => {
    mockedTheme.mockReturnValue(retro);
    const onPress = jest.fn();
    const { container, getByRole, getByTestId } = render(
      <Button
        label="Finish workout"
        variant="outline"
        platedTone="lilac"
        stickerTone="primary"
        size="md"
        icon={() => <View testID="action-icon" />}
        disabled
        onPress={onPress}
      />
    );

    const plated = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
      (node) =>
        node.style.paddingRight === `${retro.skin.plateOffset.md}px` ||
        node.style.paddingRight === `${retro.skin.plateOffset.sm}px`
    );
    expect(plated).toHaveLength(0);

    const dashed = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
      (node) => node.style.borderTopStyle === 'dashed'
    );
    expect(dashed.length).toBeGreaterThan(0);
    expect(getByTestId('action-icon')).toBeTruthy();

    const button = getByRole('button');
    fireEvent.click(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe.each(['auto', 'full', 'flex-1', 'flex-2'] as const)(
  'Button style on the memphis skin at width %s',
  (width) => {
    beforeEach(() => mockedTheme.mockReturnValue(retro));

    it.each([
      ['enabled', {}],
      ['disabled', { disabled: true }],
      ['presentation only', { presentationOnly: true }],
    ])('reaches the box of an %s button', (_state, props) => {
      const { getByTestId } = render(
        <Button label="Save" width={width} style={{ marginBottom: 12 }} testID="save" {...props} />
      );

      expect(getByTestId('save').style.marginBottom).toBe('12px');
    });

    it.each([
      ['enabled', {}],
      ['disabled', { disabled: true }],
    ])('sits an %s button at the start of its parent only when label-sized', (_state, props) => {
      const { getByTestId } = render(
        <Button label="Save" width={width} testID="save" {...props} />
      );

      expect(getByTestId('save').style.alignSelf).toBe(width === 'auto' ? 'flex-start' : '');
    });
  }
);

it('leaves a label-sized button to its parent on a phone, unless the caller aligns it', () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  mockedTheme.mockReturnValue(retro);

  const { getByTestId } = render(
    <>
      <Button label="Save" testID="plain" />
      <Button label="Save" style={{ alignSelf: 'center' }} testID="centred" />
    </>
  );

  expect(getByTestId('plain').style.alignSelf).toBe('');
  expect(getByTestId('centred').style.alignSelf).toBe('center');
  jest.restoreAllMocks();
});

describe('getButtonSkinLook', () => {
  it('gives the accent button the primary tone, a slab only when large', () => {
    expect(getButtonSkinLook('accent', 'md', false)).toEqual({
      tone: 'primary',
      plate: 'sm',
      tier: 'rect',
    });
    expect(getButtonSkinLook('accent', 'xl', false)).toEqual({
      tone: 'primary',
      plate: 'md',
      tier: 'slab',
    });
  });

  it('gives outline buttons a small dark plate when enabled and no plate when disabled', () => {
    expect(getButtonSkinLook('outline', 'lg', false)).toEqual({
      tone: 'dark',
      plate: 'sm',
      tier: 'rect',
    });
    expect(getButtonSkinLook('roseOutline', 'lg', false)).toEqual({
      tone: 'dark',
      plate: 'sm',
      tier: 'rect',
    });
    expect(getButtonSkinLook('accent', 'lg', true)).toEqual({
      tone: 'dark',
      plate: 'none',
      tier: 'rect',
    });
  });

  it('maps the rose and gradient variants onto pink and yellow', () => {
    expect(getButtonSkinLook('rose', 'md', false).tone).toBe('pink');
    expect(getButtonSkinLook('discard', 'md', false).tone).toBe('pink');
    expect(getButtonSkinLook('gradientCta', 'md', false).tone).toBe('yellow');
  });
});

describe('Button width="auto" on web', () => {
  it('leaves alignment to the parent, so a centred column centres it', () => {
    mockedTheme.mockReturnValue(depth);
    // By file: Jest resolves the override's `./FlatButton` to the native one, as Metro would not.
    const WebButton = jest.requireActual('@/components/theme/flat/FlatButton.web').FlatButton;
    const { getByRole } = render(
      <WebButton label="Show all time" width="auto" onPress={jest.fn()} />
    );
    const style = getByRole('button').getAttribute('style') ?? '';

    expect(style).not.toContain('align-self');
  });
});

it.each([
  ['flat', depth],
  ['plated', retro],
] as const)('shows a static %s button face without an interactive role', (_skin, theme) => {
  mockedTheme.mockReturnValue(theme);
  const onPress = jest.fn();
  const { getByText, queryByRole } = render(
    <Button label="Example" presentationOnly onPress={onPress} />
  );

  fireEvent.click(getByText('Example'));
  expect(queryByRole('button')).toBeNull();
  expect(onPress).not.toHaveBeenCalled();
});
