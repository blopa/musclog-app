import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type WeeklyReview from '@/database/models/WeeklyReview';
import type { TimeWindow } from '@/utils/timeWindow';
import {
  isDecisionLive,
  parseTrainingDecisionSnapshot,
  type TrainingDecisionSnapshot,
} from '@/utils/trainingWeekDecision';

export type ActiveTrainingWeek = {
  decision: 'repeat' | 'lighter';
  reviewId: string;
  snapshot: TrainingDecisionSnapshot;
};

export class TrainingWeekRepository {
  private static async overrides(): Promise<ActiveTrainingWeek[]> {
    const rows = await database
      .get<WeeklyReview>('weekly_reviews')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.where('training_decision', Q.oneOf(['repeat', 'lighter']))
      )
      .fetch();
    return rows.flatMap((row) => {
      const snapshot = parseTrainingDecisionSnapshot(row.trainingJson);
      return snapshot && (snapshot.decision === 'repeat' || snapshot.decision === 'lighter')
        ? [{ decision: snapshot.decision, reviewId: row.id, snapshot }]
        : [];
    });
  }

  static async activeTrainingWeek(at: number = Date.now()): Promise<ActiveTrainingWeek | null> {
    const live = (await this.overrides()).filter((week) => isDecisionLive(week.snapshot, at));
    live.sort((a, b) => b.snapshot.window.from - a.snapshot.window.from);
    return live[0] ?? null;
  }

  static async lighterWeekWindows(): Promise<TimeWindow[]> {
    return (await this.overrides())
      .filter((week) => week.decision === 'lighter')
      .map((week) => week.snapshot.window);
  }
}
