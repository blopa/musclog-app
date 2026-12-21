import type { PrepReservation } from './mealPrepUi';

export function plannedMealsOn(reservations: PrepReservation[], date: string) {
  return reservations.filter((item) => item.date === date && item.status === 'planned');
}
