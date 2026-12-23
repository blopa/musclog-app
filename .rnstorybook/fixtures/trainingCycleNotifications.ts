import { action } from 'storybook/actions';

import type { CycleDeliveryStatus } from '@/services/CycleNotificationService';
const report = action('Cycle reminder (fixture)');
export const CycleNotificationService = {
  async getCycleDeliveryStatus(): Promise<CycleDeliveryStatus> {
    return {
      permission: 'granted' as CycleDeliveryStatus['permission'],
      appEnabled: true,
      cycleEnabled: true,
    };
  },
  async enableCycleReminders() {
    report('Enable reminders');
    return true;
  },
  async scheduleMenstrualCycleNotifications() {
    report('Schedule reminders');
  },
  async sendCycleTestNotification(style: unknown) {
    report('Test notification', style);
    return true;
  },
  async snooze(content: unknown, minutes: number) {
    report('Snooze', content, minutes);
  },
  async snoozeReminder(content: unknown) {
    report('Snooze reminder', content);
  },
  async snoozePill(content: unknown) {
    report('Snooze pill', content);
  },
  async recordPillAnswer(answer: unknown) {
    report('Pill answer', answer);
  },
};
