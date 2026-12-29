import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import { UserMetricService } from '@/database/services/UserMetricService';
import { fetchHealthProfile } from '@/services/healthBodyMetricsPrefill';
import { healthConnectService } from '@/services/healthConnect';
import {
  freshBodyFat,
  type HealthProfile,
  toDisplayPrefill,
  usableHealthProfile,
} from '@/utils/healthProfilePrefill';
import {
  cmToDisplay,
  kgToDisplay,
  storedHeightToCm,
  storedWeightToKg,
} from '@/utils/unitConversion';

export interface HealthPrefillResult {
  weight: string;
  height: string;
  bodyFat: number | null;
  health: HealthProfile | null;
}

const EMPTY_PREFILL: HealthPrefillResult = { weight: '', height: '', bodyFat: null, health: null };

export async function getLocalBodyMetricsPrefill(
  units: 'metric' | 'imperial'
): Promise<HealthPrefillResult & { found: boolean }> {
  try {
    const [weightMetric, heightMetric, bodyFatMetric] = await Promise.all([
      UserMetricService.getLatest('weight'),
      UserMetricService.getLatest('height'),
      UserMetricService.getLatest('body_fat'),
    ]);
    const [weight, height, bodyFat] = await Promise.all([
      weightMetric?.getDecrypted(),
      heightMetric?.getDecrypted(),
      bodyFatMetric?.getDecrypted(),
    ]);

    return {
      weight: weight
        ? String(
            roundToDecimalPlaces(kgToDisplay(storedWeightToKg(weight.value, weight.unit), units), 1)
          )
        : '',
      height: height
        ? String(
            roundToDecimalPlaces(cmToDisplay(storedHeightToCm(height.value, height.unit), units), 1)
          )
        : '',
      bodyFat: bodyFat ? roundToDecimalPlaces(bodyFat.value, 1) : null,
      health: null,
      found: Boolean(weightMetric || heightMetric || bodyFatMetric),
    };
  } catch {
    return { ...EMPTY_PREFILL, found: false };
  }
}

export async function getHealthBodyMetricsPrefill(
  units: 'metric' | 'imperial'
): Promise<HealthPrefillResult> {
  const local = await getLocalBodyMetricsPrefill(units);
  if (local.found) {
    const { found: _found, ...prefill } = local;

    return prefill;
  }

  try {
    if (!(await healthConnectService.hasAnyPermission())) {
      return EMPTY_PREFILL;
    }

    const now = Date.now();
    const health = usableHealthProfile(await fetchHealthProfile(now));
    const display = toDisplayPrefill(health, units);
    const bodyFat = freshBodyFat(health, now);

    return {
      weight: display.weight,
      height: display.height,
      bodyFat: bodyFat ? roundToDecimalPlaces(bodyFat.value, 1) : null,
      health,
    };
  } catch {
    return EMPTY_PREFILL;
  }
}
