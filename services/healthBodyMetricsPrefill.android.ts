import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import {
  getPermissionDismissals,
  isPermissionPromptLocked,
  recordPermissionOutcome,
} from '@/utils/healthPermissionCancellations';
import {
  EMPTY_HEALTH_PROFILE,
  type HealthProfile,
  type HealthProfileAccess,
  type HealthReading,
} from '@/utils/healthProfilePrefill';
import { nutritionRules } from '@/utils/rules/nutrition';

import type { ReadHealthDataHistoryPermission } from 'react-native-health-connect';

import {
  healthConnectService,
  HealthConnectStatus,
  REQUIRED_PERMISSIONS,
  type RequestablePermission,
} from './healthConnect';
import { HealthDataTransformer, TimestampConverter } from './healthDataTransform';

/**
 * Lets the app read data older than 30 days before the first grant, such as a height recorded years
 * ago. Never added to `REQUIRED_PERMISSIONS`: devices without the feature could otherwise never
 * satisfy `hasAllRequiredPermissions`.
 */
const READ_HEALTH_DATA_HISTORY_PERMISSION: ReadHealthDataHistoryPermission = {
  accessType: 'read',
  recordType: 'ReadHealthDataHistory',
};

export async function isHealthProfileAvailable(): Promise<boolean> {
  try {
    await healthConnectService.initializeHealthConnect();

    return healthConnectService.getStatus() === HealthConnectStatus.AVAILABLE;
  } catch {
    return false;
  }
}

/**
 * Asks for the full set the app uses today (a partial grant is fine) and, on devices whose Health
 * Connect has the feature, for the history permission, so a height recorded years ago is readable.
 * Dismissals are recorded like the Health screen does, so its two-dismissal lock stays right.
 */
export async function requestHealthProfileAccess(): Promise<HealthProfileAccess> {
  try {
    if (isPermissionPromptLocked(await getPermissionDismissals())) {
      return { grantedAny: await healthConnectService.hasAnyPermission() };
    }

    const permissions: RequestablePermission[] = [...REQUIRED_PERMISSIONS];
    if (await healthConnectService.isReadHistoryAvailable()) {
      permissions.push(READ_HEALTH_DATA_HISTORY_PERMISSION);
    }

    const grantedBefore = await healthConnectService
      .getGrantedPermissions()
      .then((granted) => granted.length)
      .catch(() => 0);
    const result = await healthConnectService.requestPermissions(permissions);
    await recordPermissionOutcome({
      grantedBefore,
      grantedAfter: result.granted.length,
      deniedAfter: result.denied.length,
    });

    return {
      grantedAny: result.granted.some(
        (permission) => permission.recordType !== READ_HEALTH_DATA_HISTORY_PERMISSION.recordType
      ),
    };
  } catch {
    return { grantedAny: false };
  }
}

type NewestReading = HealthReading & { value: number };

async function readNewest(
  recordType: 'Weight' | 'Height' | 'BodyFat',
  lookbackDays: number,
  nowMs: number,
  transform: (record: any) => { value: number; date: number }
): Promise<NewestReading | undefined> {
  const result = await healthConnectService.readRecords(
    recordType,
    {
      operator: 'between',
      startTime: TimestampConverter.unixToIso(nowMs - lookbackDays * MS_PER_SOLAR_DAY),
      endTime: TimestampConverter.unixToIso(nowMs),
    },
    { pageSize: 1, ascendingOrder: false }
  );
  const record = result.records[0] as { metadata?: { id?: string } } | undefined;
  if (!record) {
    return undefined;
  }

  const { value, date } = transform(record);

  return { value, measuredAtMs: date, externalId: record.metadata?.id };
}

const settledValue = <T>(result: PromiseSettledResult<T | undefined>): T | undefined =>
  result.status === 'fulfilled' ? result.value : undefined;

/** The newest weight, height and body fat, each looked up inside its own window. */
export async function fetchHealthProfile(nowMs: number = Date.now()): Promise<HealthProfile> {
  const { weightLookbackDays, heightLookbackDays, bodyFatMaxAgeDays } =
    nutritionRules.healthPrefill;

  try {
    const [weightResult, heightResult, bodyFatResult] = await Promise.allSettled([
      readNewest('Weight', weightLookbackDays, nowMs, (record) =>
        HealthDataTransformer.transformWeight(record)
      ),
      readNewest('Height', heightLookbackDays, nowMs, (record) =>
        HealthDataTransformer.transformHeight(record)
      ),
      readNewest('BodyFat', bodyFatMaxAgeDays, nowMs, (record) =>
        HealthDataTransformer.transformBodyFat(record)
      ),
    ]);
    const weight = settledValue(weightResult);
    const height = settledValue(heightResult);
    const bodyFat = settledValue(bodyFatResult);

    return {
      ...(weight
        ? {
            weight: {
              kg: weight.value,
              measuredAtMs: weight.measuredAtMs,
              externalId: weight.externalId,
            },
          }
        : {}),
      ...(height
        ? {
            height: {
              cm: height.value,
              measuredAtMs: height.measuredAtMs,
              externalId: height.externalId,
            },
          }
        : {}),
      ...(bodyFat
        ? {
            bodyFat: {
              pct: bodyFat.value,
              measuredAtMs: bodyFat.measuredAtMs,
              externalId: bodyFat.externalId,
            },
          }
        : {}),
    };
  } catch {
    return EMPTY_HEALTH_PROFILE;
  }
}
