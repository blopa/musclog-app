import { AppState } from 'react-native';

/**
 * Re-checks at the next day boundary, and whenever the app returns to the foreground (a
 * suspended timer does not fire while the phone sleeps through it).
 */
export function subscribeToDayBoundary(
  onChange: () => void,
  boundaryMinutes: () => number
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = () => {
    const now = new Date();
    const minutes = boundaryMinutes();
    let next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, minutes);
    if (next.getTime() <= now.getTime()) {
      next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, minutes);
    }

    timer = setTimeout(
      () => {
        onChange();
        arm();
      },
      next.getTime() - now.getTime() + 1_000
    );
  };

  arm();
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      onChange();
    }
  });

  return () => {
    clearTimeout(timer);
    subscription.remove();
  };
}
