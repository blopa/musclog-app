import { fireEvent, render, screen } from '@testing-library/react';

import { TemplateSetCard } from '@/components/workout/template/TemplateSetCard';
import { useTheme } from '@/hooks/useTheme';
import { resolveTheme } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: { second?: string }) => values?.second ?? key,
  }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: String, locale: 'en-US' }),
}));
jest.mock('platework/src/skin/PlatedBandCard', () => ({
  PlatedBandCard: ({
    title,
    tone,
    trailing,
    children,
  }: {
    title: string;
    tone: string;
    trailing: unknown;
    children: unknown;
  }) => (
    <div data-testid={`band-${tone}`}>
      {title}
      {trailing as never}
      {children as never}
    </div>
  ),
}));

const renderCard = (number: number, isPlated: boolean) => {
  jest.mocked(useTheme).mockReturnValue(resolveTheme('kinetic-scope', { isPlated }));
  const onPressType = jest.fn();
  const onRemove = jest.fn();
  render(
    <TemplateSetCard
      canRemove
      number={number}
      onChange={jest.fn()}
      onPressType={onPressType}
      onRemove={onRemove}
      set={{ reps: 8, weight: 60, restTimeAfter: 90, setType: 'warmup' }}
      showLoad
      units="metric"
    />
  );

  return { onPressType, onRemove };
};

const pressBoth = () => {
  fireEvent.click(screen.getByText('workouts.addExercise.setType.warmup'));
  fireEvent.click(screen.getByLabelText('createWorkout.editExercise.removeSet'));
};

describe('template set card', () => {
  it.each([
    [1, 'band-cyan'],
    [2, 'band-pink'],
  ])('draws set %i as a band card in its own tone when plated', (number, testId) => {
    renderCard(number, true);

    expect(screen.getByTestId(testId)).toBeTruthy();
  });

  it.each([true, false])('changes the set type and removes the set, plated %s', (isPlated) => {
    const { onPressType, onRemove } = renderCard(1, isPlated);
    pressBoth();

    expect(onPressType).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('keeps the plain card when flat', () => {
    renderCard(1, false);

    expect(screen.queryByTestId(/^band-/)).toBeNull();
  });
});
