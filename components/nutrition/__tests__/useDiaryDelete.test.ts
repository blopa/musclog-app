/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import type { DiaryActionTarget } from '@/components/nutrition/diaryActions';
import type { DiarySelection } from '@/components/nutrition/foodDiarySelection';
import { useDiaryDelete } from '@/components/nutrition/useDiaryDelete';
import { NutritionService } from '@/database/services/NutritionService';
import { handleError } from '@/utils/handleError';

const mockShowSnackbar = jest.fn();

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}|${JSON.stringify(params)}` : key,
  }),
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn(async () => undefined) }));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: {
    deleteNutritionLogsBatch: jest.fn(),
    restoreNutritionLogsBatch: jest.fn(),
  },
}));

const service = NutritionService as unknown as Record<string, jest.Mock>;
const logs = [{ id: 'a' }, { id: 'b' }];
const target: DiaryActionTarget = {
  scope: 'food',
  subjectName: 'Oats',
  selection: {
    entries: logs.map((log) => ({ log, gramWeight: 100 })),
    itemCount: 1,
  } as unknown as DiarySelection,
};

function setup() {
  const onDeleted = jest.fn();
  const refresh = jest.fn().mockResolvedValue(undefined);
  const { result } = renderHook(() => useDiaryDelete({ onDeleted, refresh }));

  return { remove: result.current, onDeleted, refresh };
}

beforeEach(() => {
  jest.clearAllMocks();
  service.deleteNutritionLogsBatch.mockResolvedValue(undefined);
  service.restoreNutritionLogsBatch.mockResolvedValue(undefined);
});

describe('useDiaryDelete', () => {
  it('deletes at once and offers Undo instead of asking first', async () => {
    const { remove, onDeleted, refresh } = setup();

    await act(() => remove(target));

    expect(service.deleteNutritionLogsBatch).toHaveBeenCalledWith(logs);
    expect(onDeleted).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      'success',
      'food.actions.deleteSuccess|{"count":1,"foodName":"Oats"}',
      expect.objectContaining({ action: 'snackbar.undo' })
    );
  });

  it('puts the same entries back when Undo is pressed', async () => {
    const { remove, refresh } = setup();
    await act(() => remove(target));
    const { onAction } = mockShowSnackbar.mock.calls[0][2];

    await act(async () => {
      onAction();
      await Promise.resolve();
    });

    expect(service.restoreNutritionLogsBatch).toHaveBeenCalledWith(logs);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('reports a failed Undo instead of pretending it worked', async () => {
    const { remove, refresh } = setup();
    await act(() => remove(target));
    service.restoreNutritionLogsBatch.mockRejectedValue(new Error('locked'));
    const { onAction } = mockShowSnackbar.mock.calls[0][2];

    await act(async () => {
      onAction();
      await Promise.resolve();
    });

    expect(handleError).toHaveBeenCalledWith(expect.any(Error), 'food.diary.undoDelete', {
      snackbarMessage: 'snackbar.undoFailed',
    });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('runs a delete once however fast it is pressed twice', async () => {
    let finish: () => void = () => undefined;
    service.deleteNutritionLogsBatch.mockReturnValue(new Promise<void>((r) => (finish = r)));
    const { remove, onDeleted } = setup();

    let presses: Promise<void>[] = [];
    await act(async () => {
      presses = [remove(target), remove(target)];
    });
    await act(async () => {
      finish();
      await Promise.all(presses);
    });

    expect(service.deleteNutritionLogsBatch).toHaveBeenCalledTimes(1);
    expect(onDeleted).toHaveBeenCalledTimes(1);
  });

  it('reports a failed delete and offers no Undo', async () => {
    service.deleteNutritionLogsBatch.mockRejectedValue(new Error('locked'));
    const { remove, onDeleted } = setup();

    await act(() => remove(target));

    expect(handleError).toHaveBeenCalledWith(expect.any(Error), 'food.diary.delete', {
      snackbarMessage: 'food.actions.deleteError',
    });
    expect(onDeleted).not.toHaveBeenCalled();
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });
});
