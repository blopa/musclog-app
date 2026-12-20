import { waitForBootMigrations, waitForDbReady } from '@/database/dbReady';
import { ComebackProgressService } from '@/database/services/ComebackProgressService';
import { inBackground } from '@/utils/inBackground';

async function refreshWhenReady() {
  await waitForDbReady();
  await waitForBootMigrations();
  await ComebackProgressService.reconcile(Date.now(), true);
}

export function refreshComebackProgress(context: string) {
  inBackground(refreshWhenReady(), context);
}
