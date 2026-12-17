/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { database } from '@/database';
import { getInitialValues } from '@/components/modals/GenericEditModal/entityEditConfig';
import { useEditRecord } from '@/components/modals/GenericEditModal/useEditRecord';
import { handleError } from '@/utils/handleError';

jest.mock('@/database', () => ({ database: { get: jest.fn() } }));

jest.mock('@/components/modals/GenericEditModal/entityEditConfig', () => ({
  getInitialValues: jest.fn(),
  saveRecord: jest.fn(),
}));

let mockUnits: 'metric' | 'imperial' = 'metric';

jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: mockUnits }) }));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const mockFind = jest.fn();
const mockGetInitialValues = getInitialValues as jest.Mock;

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

type Props = { recordId: string | null; visible: boolean };

function setup(initialProps: Props) {
  const renders: { recordId: string | null; isLoading: boolean; values: unknown }[] = [];
  const hook = renderHook(
    ({ recordId, visible }: Props) => {
      const result = useEditRecord('meal', recordId, visible);
      renders.push({ recordId, isLoading: result.isLoading, values: result.initialValues });
      return result;
    },
    { initialProps }
  );

  return { ...hook, renders };
}

describe('useEditRecord', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUnits = 'metric';
    (database.get as jest.Mock).mockReturnValue({ find: mockFind });
    mockFind.mockImplementation(async (id: string) => ({ id }));
    mockGetInitialValues.mockImplementation(async (_type: string, record: { id: string }) => ({
      name: `meal ${record.id}`,
    }));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('loads the record when shown', async () => {
    const { result } = setup({ recordId: 'a', visible: true });
    expect(result.current.isLoading).toBe(true);

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.initialValues).toEqual({ name: 'meal a' });
    expect(result.current.error).toBeNull();
  });

  it('never reports the previous record as loaded for the next one', async () => {
    const { result, rerender, renders } = setup({ recordId: 'a', visible: true });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const before = renders.length;

    rerender({ recordId: 'b', visible: true });

    const firstForB = renders.slice(before).find((render) => render.recordId === 'b');
    expect(firstForB?.isLoading).toBe(true);
    expect(firstForB?.values).toEqual({});

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.initialValues).toEqual({ name: 'meal b' });
  });

  it('drops a slow earlier read that finishes after a newer one', async () => {
    const slow = deferred<{ id: string }>();
    mockFind.mockImplementation((id: string) =>
      id === 'a' ? slow.promise : Promise.resolve({ id })
    );

    const { result, rerender } = setup({ recordId: 'a', visible: true });
    rerender({ recordId: 'b', visible: true });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      slow.resolve({ id: 'a' });
      await slow.promise;
    });

    expect(result.current.initialValues).toEqual({ name: 'meal b' });
  });

  it('reads nothing while hidden and reads again every time it is shown', async () => {
    const { result, rerender } = setup({ recordId: 'a', visible: false });

    expect(result.current.isLoading).toBe(false);
    expect(mockFind).not.toHaveBeenCalled();

    rerender({ recordId: 'a', visible: true });
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    rerender({ recordId: 'a', visible: false });
    rerender({ recordId: 'a', visible: true });
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockFind).toHaveBeenCalledTimes(2);
  });

  it('settles with the failure message and no values when the record is gone', async () => {
    mockFind.mockResolvedValue({ id: 'a', deletedAt: 1 });

    const { result } = setup({ recordId: 'a', visible: true });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.error).toBe('Record not found or deleted');
    expect(result.current.initialValues).toEqual({});
    expect(handleError).toHaveBeenCalledWith(expect.any(Error), 'useEditRecord.load', {
      showSnackbar: false,
    });
  });

  it('shows a nutrition check-in target weight in the account unit', async () => {
    mockUnits = 'imperial';
    mockGetInitialValues.mockResolvedValue({ targetWeight: 100 });

    const { result } = renderHook(() => useEditRecord('nutritionCheckin', 'c', true));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.initialValues.targetWeight).toBeCloseTo(220.462, 2);
  });

  it('loads nothing and reports not loading while the target is null', async () => {
    const { result } = setup({ recordId: null, visible: true });

    expect(result.current.isLoading).toBe(false);
    expect(mockFind).not.toHaveBeenCalled();
    expect(result.current.initialValues).toEqual({});
  });
});
