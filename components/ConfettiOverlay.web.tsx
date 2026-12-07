import { handleError } from '@/utils/handleError';

import confetti from 'canvas-confetti';
import { useEffect } from 'react';

import { LoggyCameo } from '@/components/LoggyCameo';
import type { LoggyPoseName } from '@/components/LoggyPose';

type Props = {
  withLoggy?: boolean;
  pose?: LoggyPoseName;
};

const ConfettiOverlay = ({ withLoggy = true, pose }: Props) => {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.style.cssText =
      'position:fixed;top:0;left:0;width:100vw;height:100vh;pointer-events:none;z-index:999999';
    document.body.appendChild(canvas);

    const myConfetti = confetti.create(canvas, { resize: true });
    void Promise.resolve(
      myConfetti({
        particleCount: 150,
        spread: 80,
        origin: { y: 0.4 },
      })
    ).catch((error: unknown) => {
      void handleError(error, 'ConfettiOverlay.myConfetti', { showSnackbar: false });
    });

    return () => {
      myConfetti.reset();
      canvas.remove();
    };
  }, []);

  if (!withLoggy) {
    return null;
  }

  return (
    <div
      aria-hidden
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 999999,
      }}
    >
      <LoggyCameo pose={pose} />
    </div>
  );
};

export default ConfettiOverlay;
