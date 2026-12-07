export interface FitnessSyncCounts {
  totalRead: number;
  written: number;
  updated: number;
  deleted: number;
  skipped: number;
}

export interface UserMetricWriteParams {
  metricId: string;
  type: string;
  value: number;
  date: number;
  recording?: 'scale';
}

export async function writeUserMetricToHealthConnect(
  _params: UserMetricWriteParams
): Promise<string | undefined> {
  return undefined;
}

export async function syncFitnessMetrics(
  _timeRange?: { startTime: number; endTime: number },
  _options?: { retryAttempts?: number; skipValidation?: boolean; reportErrors?: boolean }
): Promise<FitnessSyncCounts> {
  return { totalRead: 0, written: 0, updated: 0, deleted: 0, skipped: 0 };
}

export async function syncDailySteps(_timeRange: {
  startTime: number;
  endTime: number;
}): Promise<Pick<FitnessSyncCounts, 'totalRead' | 'written' | 'updated'>> {
  return { totalRead: 0, written: 0, updated: 0 };
}
