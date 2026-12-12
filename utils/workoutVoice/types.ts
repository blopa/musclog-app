import type { VoiceActionTool, VoiceWeightUnit } from '@/utils/voiceCommand/types';

export const WORKOUT_VOICE_COMMAND_CLASSES = [
  'log_set',
  'skip_set',
  'next_exercise',
  'rest_timer',
  'session_note',
] as const;

export type WorkoutVoiceCommandClass = (typeof WORKOUT_VOICE_COMMAND_CLASSES)[number];

export const WORKOUT_VOICE_CLASSES = [...WORKOUT_VOICE_COMMAND_CLASSES, 'none'] as const;

export type WorkoutVoiceClass = (typeof WORKOUT_VOICE_CLASSES)[number];

export const WORKOUT_SESSION_EXCLUDED_TOOLS: readonly VoiceActionTool[] = [
  'start_workout',
  'log_cardio',
  'open_camera',
  'add_note',
];

export type WorkoutVoiceRoute = {
  label: WorkoutVoiceClass;
  probability: number;
};

export type ParsedLogSet = {
  reps: number | null;
  weight: { value: number; unit: VoiceWeightUnit | null } | null;
  rir: number | null;
};

export type ParsedRestTimer =
  | { action: 'skip' }
  | { action: 'adjust'; deltaSeconds: number }
  | { action: 'start'; seconds: number | null };

export type WorkoutVoiceAction =
  | { kind: 'logSet'; slots: ParsedLogSet }
  | { kind: 'skipSet' }
  | { kind: 'nextExercise' }
  | { kind: 'restTimer'; command: ParsedRestTimer }
  | { kind: 'sessionNote'; text: string };

export type WorkoutVoiceResolution =
  { ok: true; action: WorkoutVoiceAction } | { ok: false; label: WorkoutVoiceCommandClass };
