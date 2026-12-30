import { prompts, type PromptTexts } from '@/utils/promptText';
import type { StructuredDialect } from '@/utils/structuredDialect';
import { VOICE_TOOLS } from '@/utils/voiceCommand/tools';
import {
  MAX_VOICE_COMMANDS,
  MAX_VOICE_FOOD_CHARS,
  MAX_VOICE_NOTE_CHARS,
  MAX_VOICE_WEIGHT_CHARS,
  VOICE_ACTION_TOOLS,
  VOICE_ACTIVITIES,
  VOICE_CAMERA_MODES,
  VOICE_DAYS,
  VOICE_MEALS,
  VOICE_MEASUREMENT_PARTS,
  VOICE_NON_ACTION_TOOLS,
  VOICE_SCREENS,
  VOICE_SOURCE_DAYS,
  type VoiceActionTool,
  type VoiceCommand,
} from '@/utils/voiceCommand/types';

type CommandField = Exclude<keyof VoiceCommand, 'tool'>;

type Slot = { field: CommandField; description: string } & (
  | { kind: 'choice'; choices: readonly string[] }
  | { kind: 'text'; maxChars: number }
  | { kind: 'number'; maxChars: number }
);

function voiceSlot<const T>(key: keyof PromptTexts['voice']['slots'], slot: T) {
  return {
    get description() {
      return prompts.voice.slots[key];
    },
    ...slot,
  };
}

export const SLOTS = {
  meal: voiceSlot('meal', { field: 'meal', kind: 'choice', choices: VOICE_MEALS }),
  day: voiceSlot('day', { field: 'day', kind: 'choice', choices: VOICE_DAYS }),
  from_meal: voiceSlot('from_meal', { field: 'fromMeal', kind: 'choice', choices: VOICE_MEALS }),
  from_day: voiceSlot('from_day', { field: 'fromDay', kind: 'choice', choices: VOICE_SOURCE_DAYS }),
  food: voiceSlot('food', { field: 'food', kind: 'text', maxChars: MAX_VOICE_FOOD_CHARS }),
  weight: voiceSlot('weight', {
    field: 'weight',
    kind: 'number',
    maxChars: MAX_VOICE_WEIGHT_CHARS,
  }),
  text: voiceSlot('text', { field: 'text', kind: 'text', maxChars: MAX_VOICE_NOTE_CHARS }),
  screen: voiceSlot('screen', { field: 'screen', kind: 'choice', choices: VOICE_SCREENS }),
  activity: voiceSlot('activity', { field: 'activity', kind: 'choice', choices: VOICE_ACTIVITIES }),
  body_part: voiceSlot('body_part', {
    field: 'bodyPart',
    kind: 'choice',
    choices: VOICE_MEASUREMENT_PARTS,
  }),
  camera_mode: voiceSlot('camera_mode', {
    field: 'cameraMode',
    kind: 'choice',
    choices: VOICE_CAMERA_MODES,
  }),
} as const satisfies Record<string, Slot>;

export type VoiceSlotKey = keyof typeof SLOTS;

export const SLOT_KEYS = Object.keys(SLOTS) as VoiceSlotKey[];

export function slotChoices(key: VoiceSlotKey): readonly string[] | null {
  const slot: Slot = SLOTS[key];

  return slot.kind === 'choice' ? slot.choices : null;
}

function slotProperty(key: VoiceSlotKey, dialect: StructuredDialect): Record<string, unknown> {
  const { description } = SLOTS[key];
  const choices = slotChoices(key);
  switch (dialect) {
    case 'openai':
      return {
        type: ['string', 'null'],
        ...(choices ? { enum: [...choices, null] } : {}),
        description,
      };
    case 'gemini':
      return {
        type: 'string',
        nullable: true,
        ...(choices ? { enum: [...choices] } : {}),
        description,
      };
    case 'claude':
    case 'on-device':
    case 'gguf':
      return { type: 'string', ...(choices ? { enum: [...choices] } : {}), description };
  }
}

export function buildVoiceCommandSchema(
  dialect: StructuredDialect,
  offered: readonly VoiceActionTool[] = VOICE_ACTION_TOOLS,
  chosen?: VoiceActionTool
): object {
  const strict = dialect === 'openai';
  const used = new Set(offered.flatMap((tool) => Object.keys(VOICE_TOOLS[tool].native.slots)));
  const slotKeys = SLOT_KEYS.filter((key) => used.has(key));
  const properties = {
    tool: {
      type: 'string',
      enum: chosen
        ? [chosen]
        : [
            ...VOICE_ACTION_TOOLS.filter((tool) => offered.includes(tool)),
            ...VOICE_NON_ACTION_TOOLS,
          ],
      description: prompts.voice.slots.tool,
    },
    ...Object.fromEntries(slotKeys.map((key) => [key, slotProperty(key, dialect)])),
  };
  // OpenAI strict mode and Claude reject array length limits; the parser caps the list anyway.
  const limitsLength = dialect === 'gemini' || dialect === 'gguf';

  return {
    type: 'object',
    properties: {
      commands: {
        type: 'array',
        ...(limitsLength ? { maxItems: MAX_VOICE_COMMANDS } : {}),
        items: {
          type: 'object',
          properties,
          required: strict ? ['tool', ...slotKeys] : ['tool'],
          ...(dialect === 'gemini' ? { propertyOrdering: ['tool', ...slotKeys] } : {}),
          ...(strict ? { additionalProperties: false } : {}),
        },
      },
    },
    required: ['commands'],
    ...(strict ? { additionalProperties: false } : {}),
  };
}
