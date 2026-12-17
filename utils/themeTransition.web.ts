export const THEME_TRANSITION_FADE_MS = 320;
export const THEME_TRANSITION_FALLBACK_MS = 1500;

const TRANSITION_CLASS = 'theme-transitioning';

let clearTimer: ReturnType<typeof setTimeout> | null = null;

export type ThemeTransitionHost = {
  depth: number;
  capture: () => Promise<void>;
  reveal: () => void;
};

export function registerThemeTransitionHost(_host: ThemeTransitionHost): () => void {
  return () => {};
}

export function revealThemeTransition(): void {}

export async function changeThemeAnimated(apply: () => Promise<void>): Promise<void> {
  if (typeof document === 'undefined') {
    await apply();
    return;
  }

  const root = document.documentElement;
  if (clearTimer !== null) {
    clearTimeout(clearTimer);
  }

  root.classList.add(TRANSITION_CLASS);
  clearTimer = setTimeout(() => {
    root.classList.remove(TRANSITION_CLASS);
    clearTimer = null;
  }, THEME_TRANSITION_FADE_MS + 80);

  await apply();
}
