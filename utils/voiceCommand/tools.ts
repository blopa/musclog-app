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

function voiceTool(
  name: VoiceActionTool,
  definition: Omit<VoiceToolDefinition, 'promptLine' | 'promptExamples' | 'native'>,
  nativeFlags: Pick<VoiceToolDefinition['native'], 'dropsOtherMeal' | 'logsFood'> = {}
): VoiceToolDefinition {
  return {
    get promptLine() {
      return prompts.voice.tools[name].promptLine;
    },
    get promptExamples() {
      return prompts.voice.tools[name].promptExamples;
    },
    get native() {
      return { ...prompts.voice.tools[name].native, ...nativeFlags };
    },
    ...definition,
  };
}

export const VOICE_TOOLS: Record<VoiceActionTool, VoiceToolDefinition> = {
  copy_meal: voiceTool(
    'copy_meal',
    {
      effect: 'prefill',
      titleKey: 'voiceInput.command.tool.copyMeal',
      labelKey: 'voiceInput.command.capability.copyMeal',
      resolve: resolveCopyMeal,
    },
    { logsFood: true }
  ),
  search_food: voiceTool(
    'search_food',
    {
      effect: 'prefill',
      titleKey: 'voiceInput.command.tool.searchFood',
      labelKey: 'voiceInput.command.capability.searchFood',
      resolve: resolveSearchFood,
    },
    { logsFood: true, dropsOtherMeal: true }
  ),
  log_weight: voiceTool('log_weight', {
    effect: 'confirm',
    pastOnly: true,
    titleKey: 'voiceInput.command.tool.logWeight',
    labelKey: 'voiceInput.command.capability.logWeight',
    resolve: resolveLogWeight,
  }),
  log_meal: voiceTool(
    'log_meal',
    {
      effect: 'prefill',
      titleKey: 'voiceInput.command.tool.logMeal',
      labelKey: 'voiceInput.command.capability.logMeal',
      resolve: resolveLogMeal,
    },
    { logsFood: true, dropsOtherMeal: true }
  ),
  add_note: voiceTool('add_note', {
    effect: 'prefill',
    titleKey: 'voiceInput.command.tool.addNote',
    labelKey: 'voiceInput.command.capability.addNote',
    resolve: resolveAddNote,
  }),
  go_to: voiceTool('go_to', {
    effect: 'navigate',
    titleKey: 'voiceInput.command.tool.goTo',
    labelKey: 'voiceInput.command.capability.goTo',
    resolve: resolveGoTo,
  }),
  ask_coach: voiceTool('ask_coach', {
    effect: 'prefill',
    titleKey: 'voiceInput.command.tool.askCoach',
    labelKey: 'voiceInput.command.capability.askCoach',
    resolve: resolveAskCoach,
  }),
  start_workout: voiceTool('start_workout', {
    effect: 'confirm',
    titleKey: 'voiceInput.command.tool.startWorkout',
    labelKey: 'voiceInput.command.capability.startWorkout',
    resolve: resolveStartWorkout,
  }),
  log_cardio: voiceTool('log_cardio', {
    effect: 'confirm',
    pastOnly: true,
    titleKey: 'voiceInput.command.tool.logCardio',
    labelKey: 'voiceInput.command.capability.logCardio',
    resolve: resolveLogCardio,
  }),
  open_camera: voiceTool('open_camera', {
    effect: 'navigate',
    titleKey: 'voiceInput.command.tool.openCamera',
    labelKey: 'voiceInput.command.capability.openCamera',
    needsCamera: true,
    resolve: resolveOpenCamera,
  }),
  log_body_fat: voiceTool('log_body_fat', {
    effect: 'confirm',
    pastOnly: true,
    titleKey: 'voiceInput.command.tool.logBodyFat',
    labelKey: 'voiceInput.command.capability.logBodyFat',
    resolve: resolveLogBodyFat,
  }),
  log_measurement: voiceTool('log_measurement', {
    effect: 'confirm',
    pastOnly: true,
    titleKey: 'voiceInput.command.tool.logMeasurement',
    labelKey: 'voiceInput.command.capability.logMeasurement',
    resolve: resolveLogMeasurement,
  }),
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
