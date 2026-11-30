import type { AppLockScope } from '@/constants/settings';

export type ScopeChangeResult = 'changed' | 'noCredential' | 'cancelled';

type ScopeChangeDeps = {
  canEnable: () => Promise<boolean>;
  unlock: () => Promise<boolean>;
  read: () => Promise<AppLockScope[]>;
  write: (scopes: AppLockScope[]) => Promise<void>;
};

export async function changeLockScope(
  scope: AppLockScope,
  enabled: boolean,
  { canEnable, unlock, read, write }: ScopeChangeDeps
): Promise<ScopeChangeResult> {
  if (enabled && !(await canEnable())) {
    return 'noCredential';
  }

  if (!(await unlock())) {
    return 'cancelled';
  }

  const current = await read();
  await write(enabled ? [...current, scope] : current.filter((candidate) => candidate !== scope));

  return 'changed';
}
