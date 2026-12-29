import { fireEvent, render, screen } from '@testing-library/react';

import { MoodSelectorCard } from '@/components/cards/MoodSelectorCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/components/Slider', () => ({ Slider: () => null }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const moodName = (value: number) => `bodyMetrics.addEntry.moods.${value}`;

it('keeps all five compact mood keys selectable and exposes the selected state', () => {
  jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-retro']);
  const onChange = jest.fn();
  const { rerender } = render(<MoodSelectorCard compact value={2} onChange={onChange} />);
  expect(screen.getAllByRole('radio')).toHaveLength(5);
  const oldChoice = screen.getByRole('radio', { name: moodName(2) });
  const newChoice = screen.getByRole('radio', { name: moodName(4) });
  expect(oldChoice.getAttribute('aria-checked')).toBe('true');
  expect(newChoice.getAttribute('aria-checked')).toBe('false');
  fireEvent.click(newChoice);
  expect(onChange).toHaveBeenCalledWith(4);
  rerender(<MoodSelectorCard compact value={4} onChange={onChange} />);
  expect(newChoice.getAttribute('aria-checked')).toBe('true');
});

it('does not make the disabled mood buttons actionable', () => {
  jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-retro']);
  const onChange = jest.fn();
  render(<MoodSelectorCard compact disabled value={2} onChange={onChange} />);
  const button = screen.getByRole('radio', { name: moodName(0) });
  expect(button.getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(button);
  expect(onChange).not.toHaveBeenCalled();
});
