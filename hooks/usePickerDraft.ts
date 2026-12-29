import { useKeyedState } from 'platework/src/hooks/useKeyedState';

export function usePickerDraft<T>(
  visible: boolean,
  value: T,
  toDraft: (value: T) => T = (same) => same
) {
  const deps = [visible ? value : null];
  const [draft, setDraft] = useKeyedState<T>(
    (previous) => (previous === undefined || visible ? toDraft(value) : previous.value),
    deps
  );
  const [pickerKey] = useKeyedState<number>(
    (previous) => (previous === undefined ? 0 : previous.value + (visible ? 1 : 0)),
    deps
  );

  return { draft, setDraft, pickerKey };
}
