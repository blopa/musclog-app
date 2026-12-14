/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';
import { z } from 'zod';

import { DRAFT_SAVE_INTERVAL_MS, useFormDraft } from '@/hooks/useFormDraft';
import { deleteDraft, readDraft, writeDraft } from '@/utils/drafts/draftStore';

jest.mock('@/utils/drafts/draftStore', () => ({
  readDraft: jest.fn(),
  writeDraft: jest.fn().mockResolvedValue(undefined),
  deleteDraft: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const read = readDraft as jest.Mock;
const write = writeDraft as jest.Mock;
const remove = deleteDraft as jest.Mock;

const schema = z.object({ name: z.string() });

type Props = {
  visible?: boolean;
  enabled?: boolean;
  restore?: boolean;
  name?: string;
  onRestore?: (data: { name: string }) => void;
};

function renderDraft(initial: Props = {}) {
  const onRestore = initial.onRestore ?? jest.fn();

  return renderHook(
    ({ visible = true, enabled = true, restore = true, name = '' }: Props) =>
      useFormDraft({
        kind: 'food',
        schema,
        visible,
        enabled,
        restore,
        isDirty: name !== '',
        data: { name },
        onRestore,
      }),
    { initialProps: initial }
  );
}

const flush = () => act(async () => {});

beforeEach(() => {
  jest.useFakeTimers();
  read.mockReset().mockResolvedValue(null);
  write.mockClear();
  remove.mockClear();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('useFormDraft', () => {
  it('saves what is typed and keeps the last value of a burst', async () => {
    const { rerender } = renderDraft();
    await flush();

    rerender({ name: 'O' });
    rerender({ name: 'Oa' });
    rerender({ name: 'Oats' });

    expect(write).toHaveBeenCalledTimes(1);
    act(() => jest.advanceTimersByTime(DRAFT_SAVE_INTERVAL_MS));

    expect(write).toHaveBeenLastCalledWith('food', { name: 'Oats' });
  });

  it('writes the held value when the form closes', async () => {
    const { rerender } = renderDraft();
    await flush();

    rerender({ name: 'O' });
    rerender({ name: 'Oats' });
    rerender({ name: 'Oats', visible: false });

    expect(write).toHaveBeenLastCalledWith('food', { name: 'Oats' });
    expect(remove).not.toHaveBeenCalled();
  });

  it('writes the held value when the form unmounts', async () => {
    const { rerender, unmount } = renderDraft();
    await flush();

    rerender({ name: 'O' });
    rerender({ name: 'Oats' });
    unmount();

    expect(write).toHaveBeenLastCalledWith('food', { name: 'Oats' });
  });

  it('hands a stored draft to the form and reports it', async () => {
    read.mockResolvedValue({ name: 'Oats' });
    const onRestore = jest.fn();
    const { result } = renderDraft({ onRestore });
    await flush();

    expect(onRestore).toHaveBeenCalledWith({ name: 'Oats' });
    expect(result.current.restored).toBe(true);
  });

  it('does not restore over something already typed', async () => {
    let resolve: (value: unknown) => void = () => {};
    read.mockReturnValue(new Promise((done) => (resolve = done)));
    const onRestore = jest.fn();
    const { rerender, result } = renderDraft({ onRestore });

    rerender({ name: 'Rice', onRestore });
    await act(async () => resolve({ name: 'Oats' }));

    expect(onRestore).not.toHaveBeenCalled();
    expect(result.current.restored).toBe(false);
  });

  it('leaves the stored draft alone for a form that opens with its own content', async () => {
    read.mockResolvedValue({ name: 'Oats' });
    const onRestore = jest.fn();
    const { rerender, result } = renderDraft({ restore: false, onRestore });
    await flush();

    act(() => result.current.complete());
    rerender({ restore: false, visible: false });

    expect(read).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  });

  it('touches nothing while drafts are off for the form', async () => {
    const { rerender, result } = renderDraft({ enabled: false });
    await flush();

    rerender({ enabled: false, name: 'Oats' });
    act(() => result.current.complete());

    expect(read).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it('deletes the draft after a save and does not write it again', async () => {
    const { rerender, result, unmount } = renderDraft();
    await flush();

    rerender({ name: 'O' });
    rerender({ name: 'Oats' });
    act(() => result.current.complete());
    rerender({ name: 'Oats!' });
    act(() => jest.advanceTimersByTime(DRAFT_SAVE_INTERVAL_MS * 3));
    unmount();

    expect(remove).toHaveBeenCalledWith('food');
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('still deletes the draft when the save finishes after the form closed', async () => {
    const { rerender, result } = renderDraft();
    await flush();

    rerender({ name: 'Oats' });
    rerender({ name: 'Oats', visible: false });
    act(() => result.current.complete());

    expect(remove).toHaveBeenCalledWith('food');
  });

  it('saves again once a saved form was emptied and filled anew', async () => {
    const { rerender, result } = renderDraft();
    await flush();

    rerender({ name: 'Oats' });
    act(() => result.current.complete());
    rerender({ name: '' });
    act(() => jest.advanceTimersByTime(DRAFT_SAVE_INTERVAL_MS));
    rerender({ name: 'Rice' });

    expect(write).toHaveBeenLastCalledWith('food', { name: 'Rice' });
  });

  it('deletes the draft when the person empties the form', async () => {
    const { rerender } = renderDraft();
    await flush();

    rerender({ name: 'Oats' });
    rerender({ name: '' });

    expect(remove).toHaveBeenCalledWith('food');
  });

  it('deletes the draft and hides the notice on start over', async () => {
    read.mockResolvedValue({ name: 'Oats' });
    const { rerender, result } = renderDraft();
    await flush();
    rerender({ name: 'Oats' });

    act(() => result.current.startOver());

    expect(remove).toHaveBeenCalledWith('food');
    expect(result.current.restored).toBe(false);
  });
});
