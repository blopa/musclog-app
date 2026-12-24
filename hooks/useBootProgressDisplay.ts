import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';

import { getBootProgressSnapshot, subscribeBootProgress } from '@/utils/bootProgress';

const TRICKLE_INTERVAL_MS = 100;
const TRICKLE_EASING = 0.05;
const TRICKLE_MIN_STEP = 0.0004;

export function useBootProgressDisplay(): { visible: boolean; ratio: number } {
  const progress = useSyncExternalStore(
    subscribeBootProgress,
    getBootProgressSnapshot,
    getBootProgressSnapshot
  );
  const [displayed, setDisplayed] = useState(0);

  const tick = useEffectEvent(() => {
    const { active, completed, total, target } = progress;

    if (!active || total <= 0) {
      setDisplayed((current) => (current === 0 ? current : 0));
      return;
    }

    const real = completed / total;
    const ceiling = target / total;

    setDisplayed((current) => {
      const base = current < real ? real : current;
      const next = Math.min(base + (ceiling - base) * TRICKLE_EASING, ceiling);
      return next - current < TRICKLE_MIN_STEP ? current : next;
    });
  });

  useEffect(() => {
    const id = setInterval(() => tick(), TRICKLE_INTERVAL_MS);

    return () => clearInterval(id);
  }, []);

  return { visible: progress.visible, ratio: displayed };
}
