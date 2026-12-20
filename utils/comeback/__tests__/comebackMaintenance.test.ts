import {
  beginMaintenance,
  dismissMaintenance,
  maintenanceWeek,
} from '@/utils/comeback/comebackProgram';
import { DEFAULT_COMEBACK_STATE } from '@/utils/comeback/comebackState';
import { startedState } from '@/utils/comeback/comebackTransitions';

const day = (n: number) => new Date(2026, 8, 1 + n).getTime();
const start = () =>
  startedState(DEFAULT_COMEBACK_STATE, {
    today: day(0),
    track: 'workout',
    answers: { daysPerWeek: 2 },
  });

it('maintenance is finite and can be dismissed', () => {
  const state = beginMaintenance(start(), day(28));
  expect(maintenanceWeek(state, day(28))).toBe(1);
  expect(maintenanceWeek(state, day(49))).toBe(4);
  expect(maintenanceWeek(state, day(56))).toBeNull();

  const dismissed = dismissMaintenance(state);
  expect(dismissed.support).toEqual({
    pauses: [],
    maintenanceAt: day(28),
    maintenanceDismissed: true,
  });
  expect(state.support.maintenanceDismissed).toBeUndefined();
  expect(maintenanceWeek(dismissed, day(30))).toBeNull();
});
