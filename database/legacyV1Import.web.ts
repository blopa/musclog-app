import type { LegacyV1Dump } from '@/utils/legacyV1Backup';

export async function restoreLegacyV1Database(_dump: LegacyV1Dump): Promise<void> {
  throw new Error('Musclog 1.x backups can only be imported in the Android or iOS app.');
}
