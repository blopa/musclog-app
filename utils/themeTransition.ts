import { AccessibilityInfo } from 'react-native';

export const THEME_TRANSITION_FADE_MS = 320;
export const THEME_TRANSITION_FALLBACK_MS = 1500;
const FRAMES_BEFORE_REVEAL = 2;

export type ThemeTransitionHost = {
  depth: number;
  capture: () => Promise<void>;
  reveal: () => void;
};

const hosts = new Set<ThemeTransitionHost>();
let generation = 0;
let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

export function registerThemeTransitionHost(host: ThemeTransitionHost): () => void {
  hosts.add(host);

  return () => {
    hosts.delete(host);
  };
}

function hostOnScreen(): ThemeTransitionHost | undefined {
  let found: ThemeTransitionHost | undefined;
  hosts.forEach((host) => {
    if (!found || host.depth >= found.depth) {
      found = host;
    }
  });

  return found;
}

function clearFallbackTimer(): void {
  if (fallbackTimer === null) {
    return;
  }

  clearTimeout(fallbackTimer);
  fallbackTimer = null;
}

function revealAll(): void {
  clearFallbackTimer();
  hosts.forEach((host) => host.reveal());
}

function waitForFrames(count: number): Promise<void> {
  return new Promise((resolve) => {
    const step = (remaining: number) => {
      if (remaining === 0) {
        resolve();
        return;
      }

      requestAnimationFrame(() => step(remaining - 1));
    };

    step(count);
  });
}

export function revealThemeTransition(): void {
  const startedAt = generation;
  void waitForFrames(FRAMES_BEFORE_REVEAL).then(() => {
    if (startedAt === generation) {
      revealAll();
    }
  });
}

export async function changeThemeAnimated(apply: () => Promise<void>): Promise<void> {
  generation += 1;
  clearFallbackTimer();

  const reduceMotion = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
  const onScreen = hostOnScreen();
  if (reduceMotion || !onScreen) {
    await apply();
    return;
  }

  await onScreen.capture().catch(() => {});

  const startedAt = generation;
  fallbackTimer = setTimeout(() => {
    if (startedAt === generation) {
      revealAll();
    }
  }, THEME_TRANSITION_FALLBACK_MS);

  try {
    await apply();
  } catch (error) {
    revealAll();
    throw error;
  }
}
