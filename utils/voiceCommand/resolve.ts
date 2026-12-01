import type { CameraMode } from '@/constants/camera';
import { localCalendarDayDate, localCalendarDayPlusDays } from '@/utils/calendarDate';
import { mealTypeForHour } from '@/utils/mealTypeForHour';
import { isFoodSaid, isMostlySaid } from '@/utils/voiceCommand/grounding';
import { mealOfWord } from '@/utils/voiceCommand/mealWords';
import { readSpokenBodyFat } from '@/utils/voiceCommand/spokenBodyFat';
import { readSpokenActivity, readSpokenCardio } from '@/utils/voiceCommand/spokenCardio';
import { readSpokenMeasurementEntries } from '@/utils/voiceCommand/spokenMeasurement';
import { mentionsBodyWeight, readSpokenWeight } from '@/utils/voiceCommand/spokenWeight';
import {
  VOICE_WEEKDAYS,
  type VoiceCameraMode,
  type VoiceCommand,
  type VoiceDay,
  type VoiceResolution,
  type VoiceResolveContext,
  type VoiceSourceDay,
  type VoiceWeekday,
  type VoiceWeightUnit,
} from '@/utils/voiceCommand/types';
import { LB_TO_KG } from '@/utils/workoutImport/parseNumber';

const DAY_OFFSET: Record<VoiceDay, number> = { today: 0, yesterday: -1, tomorrow: 1 };

const CAMERA_MODES: Record<VoiceCameraMode, CameraMode> = {
  barcode: 'barcode-scan',
  food_photo: 'ai-meal-photo',
  label: 'ai-label-scan',
};

const MIN_BODY_WEIGHT_KG = 20;
const MAX_BODY_WEIGHT_KG = 400;

function isWeekday(day: VoiceSourceDay): day is VoiceWeekday {
  return (VOICE_WEEKDAYS as readonly string[]).includes(day);
}

function relativeDay(day: VoiceDay | null, now: Date): Date {
  return localCalendarDayPlusDays(localCalendarDayDate(now), DAY_OFFSET[day ?? 'today']);
}

function lastWeekdayBefore(weekday: VoiceWeekday, before: Date): Date {
  const wanted = (VOICE_WEEKDAYS.indexOf(weekday) + 1) % 7;
  const daysBack = ((before.getDay() - wanted + 6) % 7) + 1;

  return localCalendarDayPlusDays(before, -daysBack);
}

function sourceDay(day: VoiceSourceDay, now: Date, targetDay: Date): Date {
  if (isWeekday(day)) {
    return lastWeekdayBefore(day, targetDay);
  }

  const offset = { today: 0, yesterday: -1, two_days_ago: -2 }[day];

  return localCalendarDayPlusDays(localCalendarDayDate(now), offset);
}

export function resolveCopyMeal(
  command: VoiceCommand,
  { now, chosen }: VoiceResolveContext
): VoiceResolution {
  const targetDay = relativeDay(command.day, now);
  let from = command.fromDay ? sourceDay(command.fromDay, now, targetDay) : null;
  if (from && from.getTime() >= targetDay.getTime()) {
    if (!chosen) {
      return { ok: false, reason: 'sourceNotEarlier' };
    }

    from = null;
  }

  const source = command.fromMeal ?? command.meal;
  const target = command.meal ?? command.fromMeal;

  return {
    ok: true,
    action: {
      kind: 'copyMeal',
      targetDay,
      sourceDay: from,
      meals: source && target ? { source, target } : null,
    },
  };
}

export function resolveSearchFood(
  command: VoiceCommand,
  context: VoiceResolveContext
): VoiceResolution {
  const { now, transcript, chosen } = context;
  let query = command.food?.trim() ?? '';
  if (chosen && (!isFoodSaid(query, transcript) || mealOfWord(query))) {
    query = '';
  }

  if (!chosen) {
    if (!query) {
      return { ok: false, reason: 'missingFood' };
    }

    if (!isFoodSaid(query, transcript)) {
      return { ok: false, reason: 'cantDetermine' };
    }
  }

  const meal = mealOfWord(query);
  if (meal) {
    return resolveCopyMeal(
      {
        ...command,
        meal: command.meal ?? meal,
        fromMeal: meal,
        fromDay: null,
        day: command.day === 'tomorrow' ? 'tomorrow' : null,
      },
      context
    );
  }

  return {
    ok: true,
    action: {
      kind: 'searchFood',
      day: relativeDay(command.day, now),
      mealType: command.meal ?? mealTypeForHour(now.getHours()),
      query,
    },
  };
}

function bodyWeightKg(value: number, unit: VoiceWeightUnit): number | null {
  const kilograms = unit === 'lb' ? value * LB_TO_KG : value;

  return kilograms >= MIN_BODY_WEIGHT_KG && kilograms <= MAX_BODY_WEIGHT_KG ? kilograms : null;
}

export function resolveLogWeight(
  command: VoiceCommand,
  { now, transcript, weightUnit, chosen }: VoiceResolveContext
): VoiceResolution {
  const spoken = readSpokenWeight(transcript);
  const weightKg = spoken ? bodyWeightKg(spoken.value, spoken.unit ?? weightUnit) : null;
  if (!chosen) {
    const named = command.weight ? readSpokenWeight(command.weight) : null;
    const agrees =
      spoken !== null &&
      weightKg !== null &&
      named !== null &&
      Math.abs(named.value - spoken.value) < 0.01;
    if (!agrees || command.day === 'tomorrow' || !mentionsBodyWeight(transcript)) {
      return { ok: false, reason: 'cantDetermine' };
    }
  }

  const day = command.day === 'tomorrow' ? null : command.day;

  return {
    ok: true,
    action: { kind: 'logWeight', day: relativeDay(day, now), weightKg },
  };
}

export function resolveLogBodyFat(
  command: VoiceCommand,
  { now, transcript, chosen }: VoiceResolveContext
): VoiceResolution {
  const percentage = readSpokenBodyFat(transcript);
  if (!chosen && (percentage === null || command.day === 'tomorrow')) {
    return { ok: false, reason: 'cantDetermine' };
  }

  const day = command.day === 'tomorrow' ? null : command.day;

  return {
    ok: true,
    action: { kind: 'logBodyFat', day: relativeDay(day, now), percentage },
  };
}

export function resolveLogMeasurement(
  command: VoiceCommand,
  { now, transcript, units, chosen }: VoiceResolveContext
): VoiceResolution {
  const entries = readSpokenMeasurementEntries(transcript, units);
  if (!chosen) {
    const namesItsPart =
      command.bodyPart === null || entries.some((entry) => entry.type === command.bodyPart);
    if (entries.length === 0 || !namesItsPart || command.day === 'tomorrow') {
      return { ok: false, reason: 'cantDetermine' };
    }
  }

  const day = command.day === 'tomorrow' ? null : command.day;

  return {
    ok: true,
    action: { kind: 'logMeasurement', day: relativeDay(day, now), entries },
  };
}

export function resolveLogMeal(
  command: VoiceCommand,
  { now, transcript }: VoiceResolveContext
): VoiceResolution {
  return {
    ok: true,
    action: {
      kind: 'logMeal',
      day: relativeDay(command.day, now),
      mealType: command.meal ?? mealTypeForHour(now.getHours()),
      description: transcript.trim(),
    },
  };
}

export function resolveAddNote(
  command: VoiceCommand,
  { transcript }: VoiceResolveContext
): VoiceResolution {
  const said = command.text && isMostlySaid(command.text, transcript) ? command.text : null;

  return { ok: true, action: { kind: 'addNote', body: said ?? transcript.trim() } };
}

export function resolveGoTo(
  command: VoiceCommand,
  { chosen }: VoiceResolveContext
): VoiceResolution {
  if (!command.screen && !chosen) {
    return { ok: false, reason: 'cantDetermine' };
  }

  return { ok: true, action: { kind: 'goTo', screen: command.screen ?? 'home' } };
}

export function resolveAskCoach(
  _command: VoiceCommand,
  { transcript }: VoiceResolveContext
): VoiceResolution {
  return { ok: true, action: { kind: 'askCoach', text: transcript.trim() } };
}

export function resolveOpenCamera(command: VoiceCommand): VoiceResolution {
  const mode = command.cameraMode ? CAMERA_MODES[command.cameraMode] : null;

  return { ok: true, action: { kind: 'openCamera', mode } };
}

export function resolveStartWorkout(
  _command: VoiceCommand,
  { transcript }: VoiceResolveContext
): VoiceResolution {
  return { ok: true, action: { kind: 'startWorkout', said: transcript.trim() } };
}

export function resolveLogCardio(
  command: VoiceCommand,
  { now, transcript, units, chosen }: VoiceResolveContext
): VoiceResolution {
  const { distanceM, durationS, measured } = readSpokenCardio(transcript, units);
  if (!chosen && (!measured || command.day === 'tomorrow')) {
    return { ok: false, reason: 'cantDetermine' };
  }

  const day = command.day === 'tomorrow' ? null : command.day;

  return {
    ok: true,
    action: {
      kind: 'logCardio',
      day: relativeDay(day, now),
      activity: command.activity ?? readSpokenActivity(transcript) ?? 'run',
      distanceM,
      durationS,
    },
  };
}
