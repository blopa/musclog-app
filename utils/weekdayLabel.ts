import { prompts } from '@/utils/promptText';

export function weekdayLabel(day: number): string {
  const { sun, mon, tue, wed, thu, fri, sat } = prompts.history.weekdays;

  return [sun, mon, tue, wed, thu, fri, sat][day];
}
