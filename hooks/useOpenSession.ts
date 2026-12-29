import { useKeyedState } from 'platework/src/hooks/useKeyedState';

export function useOpenSession(visible: boolean): number {
  const [session] = useKeyedState<number>(
    (previous) => {
      if (previous === undefined) {
        return 0;
      }

      return visible ? previous.value + 1 : previous.value;
    },
    [visible]
  );

  return session;
}
