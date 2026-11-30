import { REMINDER_LEAD_MINUTES, type ReminderLeadMinutes } from '@/utils/notificationPolicy';

export interface WorkoutReminderContext {
  templateId: string;
  dayIndex: number;
  reminderTime: string;
  leadMinutes: ReminderLeadMinutes;
  fromPlan: boolean;
}

export const WORKOUT_REMINDER_ROUTE = '/app/workout/workouts';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const isLead = (value: number): value is ReminderLeadMinutes =>
  (REMINDER_LEAD_MINUTES as readonly number[]).includes(value);

export function workoutReminderRoute(data: Record<string, unknown>): string {
  const templateId = data['templateId'];
  if (typeof templateId !== 'string' || !templateId) {
    return WORKOUT_REMINDER_ROUTE;
  }

  const query = new URLSearchParams({ reminderTemplateId: templateId });
  const dayIndex = data['dayIndex'];
  const reminderTime = data['reminderTime'];
  const leadMinutes = data['leadMinutes'];
  if (typeof dayIndex === 'number') {
    query.set('reminderDay', String(dayIndex));
  }

  if (typeof reminderTime === 'string') {
    query.set('reminderTime', reminderTime);
  }

  if (typeof leadMinutes === 'number') {
    query.set('reminderLead', String(leadMinutes));
  }

  query.set('reminderPlan', data['fromPlan'] === true ? '1' : '0');

  return `${WORKOUT_REMINDER_ROUTE}?${query.toString()}`;
}

type Param = string | string[] | undefined;

const first = (value: Param): string | undefined => (Array.isArray(value) ? value[0] : value);

export function parseWorkoutReminderParams(params: {
  reminderTemplateId?: Param;
  reminderDay?: Param;
  reminderTime?: Param;
  reminderLead?: Param;
  reminderPlan?: Param;
}): (Partial<WorkoutReminderContext> & { templateId: string }) | null {
  const templateId = first(params.reminderTemplateId)?.trim();
  if (!templateId) {
    return null;
  }

  const day = Number(first(params.reminderDay));
  const time = first(params.reminderTime);
  const lead = Number(first(params.reminderLead));
  const plan = first(params.reminderPlan);

  return {
    templateId,
    ...(first(params.reminderDay) != null && Number.isInteger(day) && day >= 0 && day <= 6
      ? { dayIndex: day }
      : {}),
    ...(time && TIME_PATTERN.test(time) ? { reminderTime: time } : {}),
    ...(first(params.reminderLead) != null && isLead(lead) ? { leadMinutes: lead } : {}),
    ...(plan === '1' || plan === '0' ? { fromPlan: plan === '1' } : {}),
  };
}

export function weekdayReferenceDate(dayIndex: number): Date {
  return new Date(2024, 0, 1 + dayIndex);
}
