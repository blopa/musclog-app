import { prompts, promptText } from '@/utils/promptText';
import {
  resolveAddNote,
  resolveAskCoach,
  resolveCopyMeal,
  resolveGoTo,
  resolveLogBodyFat,
  resolveLogCardio,
  resolveLogMeal,
  resolveLogMeasurement,
  resolveLogWeight,
  resolveOpenCamera,
  resolveSearchFood,
  resolveStartWorkout,
} from '@/utils/voiceCommand/resolve';
import type { VoiceSlotKey } from '@/utils/voiceCommand/schema';
import type {
  VoiceActionTool,
  VoiceCommand,
  VoiceNonActionTool,
  VoiceRejection,
  VoiceResolution,
  VoiceResolveContext,
} from '@/utils/voiceCommand/types';

export type VoiceExample = { say: string; arguments: string };

export type VoicePromptExample = { say: string; command: string };

export type VoiceToolEffect = 'navigate' | 'prefill' | 'confirm';

export type VoiceToolDefinition = {
  effect: VoiceToolEffect;
  promptLine: string;
  promptExamples: readonly VoicePromptExample[];
  titleKey: string;
  labelKey: string;
  needsCamera?: boolean;
  pastOnly?: true;
  native: {
    description: string;
    slots: Partial<Record<VoiceSlotKey, string>>;
    examples: readonly VoiceExample[];
    dropsOtherMeal?: boolean;
    logsFood?: boolean;
  };
  resolve: (command: VoiceCommand, context: VoiceResolveContext) => VoiceResolution;
};

export const VOICE_TOOLS: Record<VoiceActionTool, VoiceToolDefinition> = {
  copy_meal: {
    effect: 'prefill',
    promptLine: prompts.voice.tools.copy_meal.promptLine,
    promptExamples: prompts.voice.tools.copy_meal.promptExamples,
    titleKey: 'voiceInput.command.tool.copyMeal',
    labelKey: 'voiceInput.command.capability.copyMeal',
    native: { ...prompts.voice.tools.copy_meal.native, logsFood: true },
    resolve: resolveCopyMeal,
  },
  search_food: {
    effect: 'prefill',
    promptLine: prompts.voice.tools.search_food.promptLine,
    promptExamples: prompts.voice.tools.search_food.promptExamples,
    titleKey: 'voiceInput.command.tool.searchFood',
    labelKey: 'voiceInput.command.capability.searchFood',
    native: { ...prompts.voice.tools.search_food.native, logsFood: true, dropsOtherMeal: true },
    resolve: resolveSearchFood,
  },
  log_weight: {
    effect: 'confirm',
    pastOnly: true,
    promptLine: prompts.voice.tools.log_weight.promptLine,
    promptExamples: prompts.voice.tools.log_weight.promptExamples,
    titleKey: 'voiceInput.command.tool.logWeight',
    labelKey: 'voiceInput.command.capability.logWeight',
    native: prompts.voice.tools.log_weight.native,
    resolve: resolveLogWeight,
  },
  log_meal: {
    effect: 'prefill',
    promptLine: prompts.voice.tools.log_meal.promptLine,
    promptExamples: prompts.voice.tools.log_meal.promptExamples,
    titleKey: 'voiceInput.command.tool.logMeal',
    labelKey: 'voiceInput.command.capability.logMeal',
    native: { ...prompts.voice.tools.log_meal.native, logsFood: true, dropsOtherMeal: true },
    resolve: resolveLogMeal,
  },
  add_note: {
    effect: 'prefill',
    promptLine: prompts.voice.tools.add_note.promptLine,
    promptExamples: prompts.voice.tools.add_note.promptExamples,
    titleKey: 'voiceInput.command.tool.addNote',
    labelKey: 'voiceInput.command.capability.addNote',
    native: prompts.voice.tools.add_note.native,
    resolve: resolveAddNote,
  },
  go_to: {
    effect: 'navigate',
    promptLine: prompts.voice.tools.go_to.promptLine,
    promptExamples: prompts.voice.tools.go_to.promptExamples,
    titleKey: 'voiceInput.command.tool.goTo',
    labelKey: 'voiceInput.command.capability.goTo',
    native: prompts.voice.tools.go_to.native,
    resolve: resolveGoTo,
  },
  ask_coach: {
    effect: 'prefill',
    promptLine: prompts.voice.tools.ask_coach.promptLine,
    promptExamples: prompts.voice.tools.ask_coach.promptExamples,
    titleKey: 'voiceInput.command.tool.askCoach',
    labelKey: 'voiceInput.command.capability.askCoach',
    native: prompts.voice.tools.ask_coach.native,
    resolve: resolveAskCoach,
  },
  start_workout: {
    effect: 'confirm',
    promptLine: prompts.voice.tools.start_workout.promptLine,
    promptExamples: prompts.voice.tools.start_workout.promptExamples,
    titleKey: 'voiceInput.command.tool.startWorkout',
    labelKey: 'voiceInput.command.capability.startWorkout',
    native: prompts.voice.tools.start_workout.native,
    resolve: resolveStartWorkout,
  },
  log_cardio: {
    effect: 'confirm',
    pastOnly: true,
    promptLine: prompts.voice.tools.log_cardio.promptLine,
    promptExamples: prompts.voice.tools.log_cardio.promptExamples,
    titleKey: 'voiceInput.command.tool.logCardio',
    labelKey: 'voiceInput.command.capability.logCardio',
    native: prompts.voice.tools.log_cardio.native,
    resolve: resolveLogCardio,
  },
  open_camera: {
    effect: 'navigate',
    promptLine: prompts.voice.tools.open_camera.promptLine,
    promptExamples: prompts.voice.tools.open_camera.promptExamples,
    titleKey: 'voiceInput.command.tool.openCamera',
    labelKey: 'voiceInput.command.capability.openCamera',
    needsCamera: true,
    native: prompts.voice.tools.open_camera.native,
    resolve: resolveOpenCamera,
  },
  log_body_fat: {
    effect: 'confirm',
    pastOnly: true,
    promptLine: prompts.voice.tools.log_body_fat.promptLine,
    promptExamples: prompts.voice.tools.log_body_fat.promptExamples,
    titleKey: 'voiceInput.command.tool.logBodyFat',
    labelKey: 'voiceInput.command.capability.logBodyFat',
    native: prompts.voice.tools.log_body_fat.native,
    resolve: resolveLogBodyFat,
  },
  log_measurement: {
    effect: 'confirm',
    pastOnly: true,
    promptLine: prompts.voice.tools.log_measurement.promptLine,
    promptExamples: prompts.voice.tools.log_measurement.promptExamples,
    titleKey: 'voiceInput.command.tool.logMeasurement',
    labelKey: 'voiceInput.command.capability.logMeasurement',
    native: prompts.voice.tools.log_measurement.native,
    resolve: resolveLogMeasurement,
  },
};

export const VOICE_NON_ACTIONS: Record<
  VoiceNonActionTool,
  {
    promptLine: (offered: readonly VoiceActionTool[]) => string;
    reason: VoiceRejection;
  }
> = {
  none: {
    promptLine: (offered) =>
      promptText(prompts.voice.nonActions.none.promptLine, {
        question: offered.includes('ask_coach') ? '' : prompts.voice.nonActions.none.question,
      }),
    reason: 'noAction',
  },
  cant_determine_tool: {
    promptLine: () => prompts.voice.nonActions.cant_determine_tool.promptLine,
    reason: 'cantDetermine',
  },
};

export function resolveVoiceCommand(
  command: VoiceCommand,
  context: VoiceResolveContext
): VoiceResolution {
  if (command.tool === 'none' || command.tool === 'cant_determine_tool') {
    return { ok: false, reason: VOICE_NON_ACTIONS[command.tool].reason };
  }

  const tool = VOICE_TOOLS[command.tool];
  if (tool.pastOnly && command.day === 'tomorrow') {
    return context.chosen
      ? tool.resolve({ ...command, day: null }, context)
      : { ok: false, reason: 'cantDetermine' };
  }

  return tool.resolve(command, context);
}

export function isVoiceActionTool(name: string): name is VoiceActionTool {
  return Object.prototype.hasOwnProperty.call(VOICE_TOOLS, name);
}

export function hasVoiceToolSlots(tool: VoiceActionTool): boolean {
  return Object.keys(VOICE_TOOLS[tool].native.slots).length > 0;
}
