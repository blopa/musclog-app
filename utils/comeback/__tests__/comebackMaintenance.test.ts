import { DEFAULT_COMEBACK_STATE } from '@/utils/comeback/comebackState';
import { beginMaintenance, maintenanceWeek } from '@/utils/comeback/comebackMaintenance';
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
  expect(
    maintenanceWeek(
      { ...state, support: { pauses: [], maintenanceAt: day(28), maintenanceDismissed: true } },
      day(30)
    )
  ).toBeNull();
});
