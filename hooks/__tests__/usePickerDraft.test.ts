import { act, renderHook } from '@testing-library/react';

import { usePickerDraft } from '../usePickerDraft';

const renderDraft = (initial: { visible: boolean; value: number }) =>
  renderHook(({ visible, value }) => usePickerDraft(visible, value, (inches) => inches || 70), {
    initialProps: initial,
  });

describe('usePickerDraft', () => {
  it('seeds the draft from the value', () => {
    expect(renderDraft({ visible: true, value: 0 }).result.current.draft).toBe(70);
    expect(renderDraft({ visible: false, value: 64 }).result.current.draft).toBe(64);
  });

  it('drops an unconfirmed draft and remounts the picker when it opens again', () => {
    const { result, rerender } = renderDraft({ visible: true, value: 64 });
    const { pickerKey } = result.current;

    act(() => result.current.setDraft(75));
    rerender({ visible: false, value: 64 });
    expect(result.current.draft).toBe(75);

    rerender({ visible: true, value: 64 });
    expect(result.current.draft).toBe(64);
    expect(result.current.pickerKey).toBeGreaterThan(pickerKey);
  });
});
