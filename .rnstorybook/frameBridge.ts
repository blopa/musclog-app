import type { FrameState } from './storyFrame';

export function useFrameState(fallback: FrameState): FrameState | null {
  return fallback;
}
