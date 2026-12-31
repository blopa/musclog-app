/**
 * @jest-environment jsdom
 */

import { act, render } from '@testing-library/react';
import { createElement } from 'react';

import { DiaryActionPanels } from '@/components/nutrition/DiaryActionPanels';
import type { DiaryActionRequest, DiaryPanelKind } from '@/components/nutrition/diaryActions';
import type { DiarySelection } from '@/components/nutrition/foodDiarySelection';
import { KEEP_MEAL_TYPES } from '@/database/models/mealTypeTarget';
import { NutritionService } from '@/database/services/NutritionService';
import { confirmHaptic } from '@/utils/feedbackHaptics';
import { handleError } from '@/utils/handleError';

type SheetProps = Record<string, any>;
let mockSheet: SheetProps = {};

const mockShowSnackbar = jest.fn();

jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}|${JSON.stringify(params)}` : key,
  }),
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'new-group' }));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn(async () => undefined) }));
jest.mock('@/utils/feedbackHaptics', () => ({ confirmHaptic: jest.fn() }));
jest.mock('@/hooks/useCopyPortionRows', () => ({ useCopyPortionRows: () => null }));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: {
    transferNutritionLogs: jest.fn(),
    splitNutritionLogsToDate: jest.fn(),
    groupNutritionLogs: jest.fn(),
  },
  scaleMealNutritionLogsToTotalGrams: jest.fn(),
}));

function mockStub(props: SheetProps) {
  mockSheet = props;
  return null;
}
jest.mock('@/components/modals/MoveCopyMealModal', () => ({ MoveCopyMealModal: mockStub }));
jest.mock('@/components/modals/ScaleMealPortionModal', () => ({ ScaleMealPortionModal: mockStub }));
jest.mock('@/components/modals/CombineIntoMealModal', () => ({ CombineIntoMealModal: mockStub }));
jest.mock('@/components/modals/IncreasePortionSheet', () => ({ IncreasePortionSheet: mockStub }));

const logs = [
  { id: 'a', date: Date.UTC(2026, 6, 14, 19, 45), timezone: '+00:00' },
  { id: 'b', date: Date.UTC(2026, 6, 14, 8, 30), timezone: '+00:00' },
];
const selection = {
  entries: logs.map((log) => ({ log, gramWeight: 100 })),
  groups: [],
  itemCount: 2,
  mealTypes: ['breakfast', 'dinner'],
  commonMealType: null,
  totalGrams: 200,
  totalNutrients: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 },
} as unknown as DiarySelection;

const selectedDate = new Date(2026, 7, 1);
const service = NutritionService as unknown as Record<string, jest.Mock>;

function mount(panel: DiaryPanelKind, over: Partial<DiaryActionRequest> = {}) {
  const callbacks = {
    onClose: jest.fn(),
    onDone: jest.fn(),
    refresh: jest.fn().mockResolvedValue(undefined),
  };
  const request: DiaryActionRequest = {
    scope: 'selection',
    panel,
    selection,
    subjectName: '',
    ...over,
  };
  render(createElement(DiaryActionPanels, { request, selectedDate, ...callbacks }));

  return callbacks;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSheet = {};
  Object.values(service).forEach((fn) => fn.mockResolvedValue(undefined));
});

describe('DiaryActionPanels', () => {
  it('mounts nothing without a request', () => {
    const { container } = render(
      createElement(DiaryActionPanels, {
        request: null,
        selectedDate,
        onClose: jest.fn(),
        onDone: jest.fn(),
        refresh: jest.fn(),
      })
    );

    expect(container.innerHTML).toBe('');
    expect(mockSheet).toEqual({});
  });

  it('copies through the one transfer method and words the success for the scope', async () => {
    const { onDone, refresh } = mount('copy');

    expect(mockSheet.allowKeepMealTypes).toBe(true);
    expect(mockSheet.keepEntryTimes).toBe(true);
    expect(mockSheet.sourceTime.getHours()).toBe(8);
    expect(mockSheet.sourceTime.getMinutes()).toBe(30);
    await act(() =>
      mockSheet.onConfirm({ targetDate: selectedDate, targetMealType: KEEP_MEAL_TYPES })
    );

    expect(service.transferNutritionLogs).toHaveBeenCalledWith(
      logs,
      'copy',
      selectedDate,
      KEEP_MEAL_TYPES,
      undefined,
      undefined
    );
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      'success',
      'food.selection.copySuccess|{"count":2}'
    );
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it.each(['copy', 'move'] as const)(
    'passes the chosen time for a single-entry %s',
    async (mode) => {
      const log = { id: 'one', date: Date.UTC(2026, 6, 14, 8, 30), timezone: '+05:30' };
      const single = {
        ...selection,
        entries: [{ log, gramWeight: 100 }],
        itemCount: 1,
        mealTypes: ['breakfast'],
        commonMealType: 'breakfast',
      } as unknown as DiarySelection;
      mount(mode, { scope: 'food', selection: single });

      expect(mockSheet.keepEntryTimes).toBe(false);
      expect(mockSheet.sourceTime.getHours()).toBe(14);
      expect(mockSheet.sourceTime.getMinutes()).toBe(0);
      const targetTime = new Date(2000, 0, 15, 17, 45);
      await act(() =>
        mockSheet.onConfirm({ targetDate: selectedDate, targetMealType: 'snack', targetTime })
      );
      expect(service.transferNutritionLogs).toHaveBeenCalledWith(
        [log],
        mode,
        selectedDate,
        'snack',
        targetTime,
        undefined
      );
    }
  );

  it.each(['copy', 'move'] as const)(
    'applies one chosen time to every entry of a multi-entry %s',
    async (mode) => {
      mount(mode);

      expect(mockSheet.keepEntryTimes).toBe(true);
      const targetTime = new Date(2000, 0, 15, 17, 45);
      await act(() =>
        mockSheet.onConfirm({ targetDate: selectedDate, targetMealType: 'snack', targetTime })
      );
      expect(service.transferNutritionLogs).toHaveBeenCalledWith(
        logs,
        mode,
        selectedDate,
        'snack',
        targetTime,
        undefined
      );
    }
  );

  it('leaves split without a source time or the keep-times option', () => {
    mount('split', { scope: 'meal' });

    expect(mockSheet.sourceTime).toBeUndefined();
    expect(mockSheet.keepEntryTimes).toBe(false);
  });

  it('splits a concrete meal, and refuses to split into "keep"', async () => {
    mount('split', { scope: 'meal' });

    await act(() =>
      mockSheet.onConfirm({
        targetDate: selectedDate,
        targetMealType: 'lunch',
        splitPercentage: 25,
      })
    );
    expect(service.splitNutritionLogsToDate).toHaveBeenCalledWith(logs, selectedDate, 'lunch', 25);

    await expect(
      mockSheet.onConfirm({
        targetDate: selectedDate,
        targetMealType: KEEP_MEAL_TYPES,
        splitPercentage: 25,
      })
    ).rejects.toThrow('concrete meal');
    expect(service.splitNutritionLogsToDate).toHaveBeenCalledTimes(1);
  });

  it('reports a failed transfer once and rethrows, so the sheet stays open with its input', async () => {
    const { onDone } = mount('move');
    service.transferNutritionLogs.mockRejectedValue(new Error('disk full'));

    await expect(
      mockSheet.onConfirm({ targetDate: selectedDate, targetMealType: 'lunch' })
    ).rejects.toThrow('disk full');

    expect(handleError).toHaveBeenCalledTimes(1);
    expect(handleError).toHaveBeenCalledWith(expect.any(Error), 'food.diary.move', {
      snackbarMessage: 'food.actions.moveError',
    });
    expect(onDone).not.toHaveBeenCalled();
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it('does not call a write that went through failed because the reload after it did', async () => {
    const { onDone, refresh } = mount('copy');
    refresh.mockRejectedValue(new Error('reload'));

    await act(() => mockSheet.onConfirm({ targetDate: selectedDate, targetMealType: 'lunch' }));

    expect(onDone).toHaveBeenCalledTimes(1);
    expect(handleError).toHaveBeenCalledTimes(1);
    expect(handleError).toHaveBeenCalledWith(expect.any(Error), 'food.diary.refresh', {
      snackbarMessage: 'food.errors.refreshFailed',
    });
  });

  it('refuses to scale a set with no gram weight, and closes', async () => {
    const { onClose } = mount('scale', {
      selection: { ...selection, totalGrams: 0 } as DiarySelection,
    });

    await act(() => mockSheet.onConfirm(150));

    expect(mockShowSnackbar).toHaveBeenCalledWith('error', 'food.actions.scaleMealPortionError');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('combines under a fresh group id', async () => {
    mount('combine');

    await act(() => mockSheet.onConfirm('Bowl', 'lunch'));

    expect(service.groupNutritionLogs).toHaveBeenCalledWith(logs, {
      groupId: 'new-group',
      mealName: 'Bowl',
      mealType: 'lunch',
    });
    expect(mockShowSnackbar).not.toHaveBeenCalled();
    expect(confirmHaptic).toHaveBeenCalledTimes(1);
  });
});
