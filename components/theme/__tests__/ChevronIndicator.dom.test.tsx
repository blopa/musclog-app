import { fireEvent, render, screen } from '@testing-library/react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, X } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { IconButton } from 'platework/src/components/IconButton';
import { TextButton } from 'platework/src/components/TextButton';
import { Pressable, Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { resolveTheme } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const flat = resolveTheme('kinetic-scope', { isPlated: false });
const plated = resolveTheme('kinetic-scope', { isPlated: true });
const hasPlate = (node: HTMLElement) =>
  Array.from(node.querySelectorAll('div')).some(
    (part) =>
      part.style.paddingRight === `${plated.skin.plateOffset.sm}px` &&
      part.style.paddingBottom === `${plated.skin.plateOffset.sm}px`
  );

it.each([ChevronDown, ChevronLeft, ChevronRight, ChevronUp])(
  'adds the same visual plate without adding a nested action',
  (icon) => {
    jest.mocked(useTheme).mockReturnValue(plated);
    const toggle = jest.fn();
    render(
      <Pressable onPress={toggle} accessibilityRole="button">
        <Text>Details</Text>
        <ChevronIndicator icon={icon} size={16} color="#888888" />
      </Pressable>
    );
    expect(screen.getAllByRole('button')).toHaveLength(1);
    const row = screen.getByRole('button', { name: 'Details' });
    expect(hasPlate(row)).toBe(true);
    const cue = row.querySelector('[aria-hidden="true"]');
    expect(cue).not.toBeNull();
    fireEvent.click(cue!);
    expect(toggle).toHaveBeenCalledTimes(1);
  }
);

it('keeps ghost chevron controls interactive and leaves close and flat variants alone', () => {
  jest.mocked(useTheme).mockReturnValue(plated);
  const onPress = jest.fn();
  const controls = () => (
    <>
      <IconButton
        icon={ChevronLeft}
        variant="ghost"
        accessibilityLabel="Previous"
        onPress={onPress}
      />
      <IconButton
        icon={ChevronRight}
        variant="ghost"
        accessibilityLabel="Next"
        disabled
        onPress={onPress}
      />
      <IconButton icon={X} variant="ghost" accessibilityLabel="Close" />
      <TextButton icon={ChevronDown} iconPosition="right" label="Details" />
    </>
  );
  const { rerender } = render(controls());
  expect(hasPlate(screen.getByRole('button', { name: 'Previous' }))).toBe(true);
  expect(hasPlate(screen.getByRole('button', { name: 'Next' }))).toBe(false);
  expect(screen.getByRole('button', { name: 'Next' }).innerHTML).toContain('dashed');
  expect(hasPlate(screen.getByRole('button', { name: 'Details' }))).toBe(true);
  expect(hasPlate(screen.getByRole('button', { name: 'Close' }))).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(onPress).toHaveBeenCalledTimes(1);

  jest.mocked(useTheme).mockReturnValue(flat);
  rerender(controls());
  for (const button of screen.getAllByRole('button')) expect(hasPlate(button)).toBe(false);
});
