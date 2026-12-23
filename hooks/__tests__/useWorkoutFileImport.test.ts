import { act, renderHook, waitFor } from '@testing-library/react';

import { WorkoutImportService } from '@/database/services/WorkoutImportService';
import { useWorkoutFileImport } from '@/hooks/useWorkoutFileImport';
import { canSaveImport, unresolvedNames } from '@/utils/workoutImport/importFlow';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/utils/pickTextFile', () => ({ pickTextFile: jest.fn() }));
jest.mock('@/database/services/WorkoutImportService', () => ({
  WorkoutImportService: {
    existingKeys: jest.fn(),
    loadMatchInputs: jest.fn(),
    commit: jest.fn(),
  },
}));

const service = WorkoutImportService as jest.Mocked<typeof WorkoutImportService>;

describe('useWorkoutFileImport with pasted text', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    service.existingKeys.mockResolvedValue(new Set());
    service.loadMatchInputs.mockResolvedValue({ candidates: [], aliases: [] });
  });

  it('holds an unmatched exercise for the person before anything is saved', async () => {
    const { result } = renderHook(() => useWorkoutFileImport());

    await act(() =>
      result.current.importPasted([
        {
          title: 'Legs',
          date: '2020-01-02',
          exercises: [{ name: 'Mystery machine', sets: [{ reps: 8, weight: 40 }] }],
        },
      ])
    );
    await waitFor(() => expect(result.current.state.matchesLoading).toBe(false));

    expect(result.current.state).toMatchObject({ step: 'review', source: 'pasted' });
    expect(unresolvedNames(result.current.state)).toEqual(['Mystery machine']);
    expect(canSaveImport(result.current.state)).toBe(false);
    await act(() => result.current.save());
    expect(service.commit).not.toHaveBeenCalled();

    act(() => result.current.choose('Mystery machine', { kind: 'create' }));
    expect(canSaveImport(result.current.state)).toBe(true);
  });

  it('fails as pasted text when nothing can be read', async () => {
    const { result } = renderHook(() => useWorkoutFileImport());

    await act(() => result.current.importPasted([{ title: 'x', date: 'soon', exercises: [] }]));

    expect(result.current.state).toMatchObject({
      step: 'failed',
      failure: 'noRows',
      source: 'pasted',
    });
  });
});
