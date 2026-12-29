import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { DataLogFilterButton, DataLogFilterChips } from '@/components/modals/DataLogFilterChips';
import { DataLogFilterSheet } from '@/components/modals/DataLogFilterSheet';
import {
  type DataLogFilterState,
  EMPTY_FILTERS,
  FILTER_SECTIONS,
  type FilterField,
  pickOption,
} from '@/utils/dataLogFilters';

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
  }),
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    visible,
    title,
    children,
    footer,
  }: {
    visible: boolean;
    title: string;
    children?: ReactNode;
    footer?: ReactNode;
  }) =>
    visible ? (
      <div data-testid="bottom-popup">
        <div>{title}</div>
        <div>{children}</div>
        <div>{footer}</div>
      </div>
    ) : null,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress?: () => void }) => (
    <button type="button" onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/Chip', () => ({
  Chip: ({
    label,
    onPress,
    selected,
    accessibilityLabel,
  }: {
    label: string;
    onPress?: () => void;
    selected?: boolean;
    accessibilityLabel?: string;
  }) => (
    <button
      type="button"
      aria-label={accessibilityLabel ?? label}
      aria-pressed={selected}
      onClick={onPress}
    >
      {label}
    </button>
  ),
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinPressable: ({
    children,
    onPress,
    accessibilityLabel,
  }: {
    children?: ReactNode;
    onPress?: () => void;
    accessibilityLabel?: string;
  }) => (
    <button type="button" aria-label={accessibilityLabel} onClick={onPress}>
      {children}
    </button>
  ),
}));

function pick(state: DataLogFilterState, field: FilterField, ...ids: string[]): DataLogFilterState {
  const section = FILTER_SECTIONS[state.variant].find((candidate) => candidate.field === field);
  if (!section) {
    throw new Error(`no ${field} section`);
  }

  return ids.reduce((current, id) => pickOption(current, section, id), state);
}

describe('DataLogFilterSheet', () => {
  it('commits draft edits only when Apply is pressed and closes', () => {
    const onApply = jest.fn();
    const onClose = jest.fn();

    render(
      <DataLogFilterSheet
        visible
        onClose={onClose}
        filters={EMPTY_FILTERS.nutrition_log}
        onApply={onApply}
      />
    );

    fireEvent.click(screen.getByText('common.dataLogFilters.range.7d'));
    fireEvent.click(screen.getByText('food.meals.breakfast'));
    expect(onApply).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('common.dataLogFilters.apply'));

    expect(onApply).toHaveBeenCalledWith({
      variant: 'nutrition_log',
      selected: { range: ['7d'], mealTypes: ['breakfast'] },
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('resets back to the variant empty filters when Reset is pressed', () => {
    const onApply = jest.fn();
    const onClose = jest.fn();
    const active = pick(pick(EMPTY_FILTERS.food, 'sources', 'user'), 'favorites', 'only');

    render(<DataLogFilterSheet visible onClose={onClose} filters={active} onApply={onApply} />);

    fireEvent.click(screen.getByText('common.dataLogFilters.reset'));

    expect(onApply).toHaveBeenCalledWith(EMPTY_FILTERS.food);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('DataLogFilterButton and DataLogFilterChips', () => {
  it('shows the active filter count badge only when filters are active', () => {
    const onPress = jest.fn();
    const { rerender } = render(
      <DataLogFilterButton filters={EMPTY_FILTERS.workoutLog} onPress={onPress} />
    );

    expect(screen.getByLabelText('common.a11y.filter')).toBeTruthy();
    expect(screen.queryByText('2')).toBeNull();

    const active = pick(pick(EMPTY_FILTERS.workoutLog, 'types', 'strength'), 'range', '30d');
    rerender(<DataLogFilterButton filters={active} onPress={onPress} />);

    expect(screen.getByLabelText('common.dataLogFilters.buttonActive:{"count":2}')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('renders a removable chip per active filter and removes only the tapped one', () => {
    const onChange = jest.fn();
    const active = pick(pick(EMPTY_FILTERS.nutrition_log, 'mealTypes', 'lunch'), 'range', '7d');

    render(<DataLogFilterChips filters={active} onChange={onChange} />);

    fireEvent.click(screen.getByText('food.meals.lunch'));

    expect(onChange).toHaveBeenCalledWith({
      variant: 'nutrition_log',
      selected: { range: ['7d'], mealTypes: [] },
    });
  });
});
