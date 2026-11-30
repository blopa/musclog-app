import { Q, Query } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import Schedule from '@/database/models/Schedule';

export class ScheduleRepository {
  static getForDay(dayOfWeek: string): Query<Schedule> {
    return database
      .get<Schedule>('schedules')
      .query(Q.where('day_of_week', dayOfWeek), Q.where('deleted_at', Q.eq(null)));
  }
}
