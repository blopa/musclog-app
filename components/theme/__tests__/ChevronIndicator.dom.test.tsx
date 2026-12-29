import { render, screen } from '@testing-library/react';
import { ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { IconButton } from 'platework/src/components/IconButton';
import { TextButton } from 'platework/src/components/TextButton';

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

it('leaves the flat variants without a plate', () => {
  jest.mocked(useTheme).mockReturnValue(flat);
  render(
    <>
      <IconButton icon={ChevronLeft} variant="ghost" accessibilityLabel="Previous" />
      <IconButton icon={ChevronRight} variant="ghost" accessibilityLabel="Next" disabled />
      <IconButton icon={X} variant="ghost" accessibilityLabel="Close" />
      <TextButton icon={ChevronDown} iconPosition="right" label="Details" />
    </>
  );
  for (const button of screen.getAllByRole('button')) expect(hasPlate(button)).toBe(false);
});
