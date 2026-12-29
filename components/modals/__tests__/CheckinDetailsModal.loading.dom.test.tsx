/** @jest-environment jsdom */
import { act, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import { CheckinDetailsModal } from '@/components/modals/CheckinDetailsModal';
import { NutritionCheckinService } from '@/database/services/NutritionCheckinService';
import { handleError } from '@/utils/handleError';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric', intuitiveEatingMode: false }),
}));
jest.mock('@/hooks/useEnergyUnit', () => {
  const value = {
    formatEnergy: (v: number) => String(v),
    formatEnergyWithUnit: (v: number) => `${v} kcal`,
    unitLabel: 'kcal',
  };
  return { useEnergyUnit: () => value };
});
jest.mock('@/hooks/useFormatAppNumber', () => {
  const value = {
    formatDecimal: (v: number) => String(v),
    formatInteger: (v: number) => String(v),
  };
  return { useFormatAppNumber: () => value };
});
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: () => false }));
jest.mock('@/hooks/useNutritionGoalForDate', () => ({
  useNutritionGoalForDate: () => ({ goal: null }),
}));
jest.mock('@/hooks/useDefaultNutritionGoals', () => ({
  useDefaultNutritionGoals: () => ({ defaults: {} }),
}));
jest.mock('@/hooks/useConfettiTrigger', () => ({
  useConfettiTrigger: () => ({ triggerConfetti: jest.fn(), showConfetti: false }),
}));
jest.mock('@/hooks/useSubModalVisibility', () => ({
  useSubModalVisibility: () => [false, jest.fn()],
}));
jest.mock('@/hooks/useNestedModalGuard', () => ({
  useCloseAfterNestedModals: () => ({ closeAfterNested: jest.fn() }),
  NestedModalScope: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  useSkinInk: () => undefined,
}));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/charts/BarChart', () => ({ BarChart: () => null }));
const mockRenderedButtonLabels: string[] = [];
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => {
    mockRenderedButtonLabels.push(label);
    return <button onClick={onPress}>{label}</button>;
  },
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    footer,
    title,
  }: {
    children?: React.ReactNode;
    footer?: React.ReactNode;
    title?: string;
  }) => (
    <div>
      <span>{title}</span>
      {children}
      {footer}
    </div>
  ),
}));
jest.mock('@/components/modals/NutritionGoalsModal', () => ({ NutritionGoalsModal: () => null }));
jest.mock('@/context/ConfettiInteractionsContext', () => ({
  ConfettiActivity: { FIRST_MANUAL_NUTRITION_GOAL: 'first' },
}));
jest.mock('@/database/models', () => ({ EatingPhase: {} }));
jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: {},
}));
jest.mock('@/database/services/NutritionCheckinService', () => ({
  NutritionCheckinService: {
    getById: jest.fn(),
    getCheckinMetrics: jest.fn(),
    update: jest.fn(),
  },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function checkinFor(id: string) {
  return {
    id,
    targetWeight: 70,
    targetBodyFat: null,
    status: 'onTrack',
  };
}

function metricsFor(id: string) {
  return {
    trendWeight: 71,
    targetWeightDelta: -1,
    avgCalories: 2000,
    consistency: 80,
    avgBodyFat: null,
    activeMinutes: 100,
    activeMinutesTrend: null,
    dailyWeights: [71, 71, 71, 71, 71, 71, 71],
    workoutsCount: 2,
    weekInfo: { current: 1, total: 4 },
    status: 'onTrack',
    hasEnoughData: true,
    hasTrendData: true,
    id,
  };
}

const getById = NutritionCheckinService.getById as jest.Mock;
const getCheckinMetrics = NutritionCheckinService.getCheckinMetrics as jest.Mock;

const READJUST = 'nutrition.checkin.readjust';

describe('CheckinDetailsModal loading state', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the loading state for a new check-in id instead of the previous check-in data', async () => {
    getById.mockImplementation(async (id: string) => checkinFor(id));
    getCheckinMetrics.mockImplementation(async (checkin: { id: string }) => metricsFor(checkin.id));

    const { rerender } = render(<CheckinDetailsModal checkinId="a" visible onClose={jest.fn()} />);
    await waitFor(() => expect(screen.getByText(READJUST)).toBeTruthy());

    const pending = deferred<ReturnType<typeof checkinFor>>();
    getById.mockImplementation((id: string) => (id === 'b' ? pending.promise : null));

    mockRenderedButtonLabels.length = 0;
    rerender(<CheckinDetailsModal checkinId="b" visible onClose={jest.fn()} />);

    expect(mockRenderedButtonLabels).not.toContain(READJUST);
    expect(getById).toHaveBeenCalledWith('b');

    await act(async () => {
      pending.resolve(checkinFor('b'));
    });
  });

  it('loads nothing and does not report an error when the id is null', async () => {
    render(<CheckinDetailsModal checkinId={null} visible onClose={jest.fn()} />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(getById).not.toHaveBeenCalled();
    expect(getCheckinMetrics).not.toHaveBeenCalled();
    expect(screen.queryByText(READJUST)).toBeNull();
    expect(handleError).not.toHaveBeenCalled();
  });
});
