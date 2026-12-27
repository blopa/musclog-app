import type { AppLockArea, AppLockScope } from '@/constants/settings';

export interface LockState {
  unlocked: boolean;
  backgroundedAt: number | null;
}

export type LockEvent =
  | { type: 'unlocked' }
  | { type: 'locked' }
  | { type: 'background'; now: number }
  | { type: 'foreground'; now: number; graceMs: number };

export const INITIAL_LOCK_STATE: LockState = { unlocked: false, backgroundedAt: null };

export const APP_LOCK_GRACE_MS = 30_000;

export function lockReducer(state: LockState, event: LockEvent): LockState {
  switch (event.type) {
    case 'unlocked':
      return { unlocked: true, backgroundedAt: null };
    case 'locked':
      return { unlocked: false, backgroundedAt: null };
    case 'background':
      return state.backgroundedAt == null ? { ...state, backgroundedAt: event.now } : state;
    case 'foreground': {
      const away = state.backgroundedAt == null ? 0 : event.now - state.backgroundedAt;

      return away > event.graceMs
        ? { unlocked: false, backgroundedAt: null }
        : { ...state, backgroundedAt: null };
    }
  }
}

export function scopeRequiresLock(scopes: readonly AppLockScope[], scope: AppLockScope): boolean {
  if (scope === 'app') {
    return scopes.includes('app');
  }

  return !scopes.includes('app') && scopes.includes(scope);
}

export function isScopeLocked(
  scopes: readonly AppLockScope[] | null,
  scope: AppLockScope,
  state: LockState
): boolean {
  if (scopes === null) {
    return true;
  }

  return scopeRequiresLock(scopes, scope) && !state.unlocked;
}

export function isAreaLockProtected(scopes: readonly AppLockScope[], area: AppLockArea): boolean {
  return scopes.includes('app') || scopes.includes(area);
}

/**
 * Whether to draw the privacy cover: with any lock on, while the app is not in the foreground. The
 * OS snapshots the screen for the app switcher as the app leaves, so a lock that only appears
 * when the person comes BACK leaves the diary readable in the recent-apps list.
 */
export function isObscured(scopes: readonly AppLockScope[], state: LockState): boolean {
  return scopes.length > 0 && state.backgroundedAt != null;
}
