import { fireEvent, render, screen } from '@testing-library/react';

import { CreateExerciseButton } from '@/components/workout/CreateExerciseButton';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { name?: string }) =>
      options?.name ? `${key}:${options.name}` : key,
  }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));

const label = (name: string) => `workouts.addExercise.createNamed:${name}`;

describe('CreateExerciseButton', () => {
  it('renders nothing for an empty query', () => {
    const { container } = render(
      <CreateExerciseButton query="" exercises={[]} onPress={jest.fn()} />
    );

    expect(container.textContent).toBe('');
    expect(screen.queryByText(label(''))).toBeNull();
  });

  it('renders nothing for a whitespace-only query', () => {
    const { container } = render(
      <CreateExerciseButton query="   " exercises={[]} onPress={jest.fn()} />
    );

    expect(container.textContent).toBe('');
  });

  it('renders nothing when a listed exercise has the same name ignoring case', () => {
    const { container } = render(
      <CreateExerciseButton
        query="  bench PRESS "
        exercises={[{ name: 'Bench Press' }]}
        onPress={jest.fn()}
      />
    );

    expect(container.textContent).toBe('');
  });

  it('shows a button and calls onPress with the trimmed name', () => {
    const onPress = jest.fn();
    render(
      <CreateExerciseButton
        query="  Cable Crunch  "
        exercises={[{ name: 'Bench Press' }]}
        onPress={onPress}
      />
    );

    fireEvent.click(screen.getByText(label('Cable Crunch')));

    expect(onPress).toHaveBeenCalledWith('Cable Crunch');
  });
});
