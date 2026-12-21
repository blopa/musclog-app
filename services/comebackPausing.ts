import { ComebackService } from '@/database/services/ComebackService';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import type { ComebackState } from '@/utils/comeback/comebackState';
import { inBackground } from '@/utils/inBackground';

export async function pauseComebackAndReschedule(): Promise<ComebackState> {
  const state = await ComebackService.pause();
  inBackground(refreshAllNotifications(), 'comebackPausing.pause');
  return state;
}

export async function resumeComebackAndReschedule(): Promise<ComebackState> {
  const state = await ComebackService.resume();
  inBackground(refreshAllNotifications(), 'comebackPausing.resume');
  return state;
}
