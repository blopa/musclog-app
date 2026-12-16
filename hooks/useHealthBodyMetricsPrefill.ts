import { UserMetricService } from '@/database/services/UserMetricService';
import { fetchHealthProfile } from '@/services/healthBodyMetricsPrefill';
import { healthConnectService } from '@/services/healthConnect';
import { freshBodyFat, type HealthProfile, toDisplayPrefill } from '@/utils/healthProfilePrefill';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';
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
  /** The Health profile the values came from; null when they came from the app's own history. */
  health: HealthProfile | null;
}

const EMPTY_PREFILL: HealthPrefillResult = { weight: '', height: '', bodyFat: null, health: null };

/** What this app already stores, in the display units; `found` is false when it holds none of it. */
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

/**
 * Prefill for a body screen: the app's own latest values first, then Health, which is only
 * readable when the person already allowed it (the quick setup asks on its body screen).
 */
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
    const health = await fetchHealthProfile(now);
    const display = toDisplayPrefill(health, units);
    const bodyFat = freshBodyFat(health, now);

    return {
      weight: display.weight,
      height: display.height,
      bodyFat: bodyFat ? roundToDecimalPlaces(bodyFat.pct, 1) : null,
      health,
    };
  } catch {
    return EMPTY_PREFILL;
  }
}
