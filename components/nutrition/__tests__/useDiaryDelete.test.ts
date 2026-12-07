/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import type { DiaryActionTarget } from '@/components/nutrition/diaryActions';
import type { DiarySelection } from '@/components/nutrition/foodDiarySelection';
import { useDiaryDelete } from '@/components/nutrition/useDiaryDelete';
import { NutritionService } from '@/database/services/NutritionService';
import { handleError } from '@/utils/handleError';

const mockShowUndoSnackbar = jest.fn();

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}|${JSON.stringify(params)}` : key,
  }),
}));
jest.mock('@/utils/undoSnackbar', () => ({
  showUndoSnackbar: (params: unknown) => mockShowUndoSnackbar(params),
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
    expect(mockShowUndoSnackbar).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'food.actions.deleteSuccess|{"count":1,"foodName":"Oats"}',
        context: 'food.diary.undoDelete',
      })
    );
  });

  it('puts the same entries back and reloads when Undo runs', async () => {
    const { remove, refresh } = setup();
    await act(() => remove(target));
    const { undo } = mockShowUndoSnackbar.mock.calls[0][0];

    await act(() => undo());

    expect(service.restoreNutritionLogsBatch).toHaveBeenCalledWith(logs);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('lets a failed Undo reject so the snackbar can report it', async () => {
    const { remove } = setup();
    await act(() => remove(target));
    service.restoreNutritionLogsBatch.mockRejectedValue(new Error('locked'));
    const { undo } = mockShowUndoSnackbar.mock.calls[0][0];

    await expect(undo()).rejects.toThrow('locked');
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
    expect(mockShowUndoSnackbar).not.toHaveBeenCalled();
  });
});
