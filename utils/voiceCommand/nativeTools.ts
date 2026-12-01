import type {
  LocalChatMessage,
  LocalToolCall,
  LocalToolDefinition,
} from '@/services/localModels/llamaRuntime';
import { isRecord } from '@/utils/isRecord';
import { slotChoices, SLOTS, type VoiceSlotKey } from '@/utils/voiceCommand/schema';
import { isVoiceActionTool, VOICE_TOOLS, type VoiceExample } from '@/utils/voiceCommand/tools';
import {
  type NativeVoiceModel,
  VOICE_ACTION_TOOLS,
  type VoiceActionTool,
} from '@/utils/voiceCommand/types';

const TEXT_VERBS = ['log', 'copy', 'open', 'write', 'start'] as const;
type TextVerb = (typeof TEXT_VERBS)[number];

type NativeVoiceProfile = {
  order: readonly VoiceActionTool[];
  exampleOrder: readonly VoiceActionTool[];
  excluded: readonly VoiceActionTool[];
  textVerbs: Partial<Record<VoiceActionTool, TextVerb>>;
  legacyTools: readonly VoiceActionTool[];
  legacyInstruction?: string;
  wording: Partial<
    Record<VoiceActionTool, { description: string; slots: Partial<Record<VoiceSlotKey, string>> }>
  >;
};

const TOOL_ORDER: readonly VoiceActionTool[] = [
  'search_food',
  'copy_meal',
  'log_weight',
  'log_meal',
  'add_note',
  'go_to',
  'ask_coach',
  'start_workout',
  'log_cardio',
  'open_camera',
  'log_measurement',
  'log_body_fat',
];
const EXAMPLE_ORDER: readonly VoiceActionTool[] = [
  'log_weight',
  'copy_meal',
  'search_food',
  'log_meal',
  'add_note',
  'go_to',
  'ask_coach',
  'start_workout',
  'log_cardio',
  'open_camera',
  'log_measurement',
  'log_body_fat',
];

export const NATIVE_VOICE_PROFILES: Record<NativeVoiceModel, NativeVoiceProfile> = {
  main: {
    order: TOOL_ORDER,
    exampleOrder: EXAMPLE_ORDER,
    excluded: [],
    wording: {},
    textVerbs: {},
    legacyTools: [],
  },
  text: {
    order: TOOL_ORDER,
    exampleOrder: EXAMPLE_ORDER,
    excluded: [],
    textVerbs: {
      copy_meal: 'copy',
      search_food: 'open',
      log_weight: 'log',
      log_meal: 'log',
      add_note: 'write',
      go_to: 'open',
      start_workout: 'start',
      log_cardio: 'log',
      open_camera: 'open',
      log_measurement: 'log',
      log_body_fat: 'log',
    },
    legacyTools: [
      'copy_meal',
      'search_food',
      'log_weight',
      'log_meal',
      'add_note',
      'go_to',
      'log_measurement',
    ],
    legacyInstruction:
      'Call a tool only when the sentence asks the app to log, copy, open or write something. ' +
      'Otherwise reply "Okay." and call no tool. A greeting, thanks or a question is not a request.',
    wording: {
      copy_meal: {
        description:
          'Log the same meal as on an earlier day, such as "same as yesterday" or "repeat Friday\'s lunch". from_day is the day named.',
        slots: {
          meal: 'The meal.',
          from_day: 'The day named, such as yesterday or monday.',
          from_meal: 'Only for "as": the meal eaten before.',
          day: 'Only for tomorrow.',
        },
      },
    },
  },
};

export const NATIVE_VOICE_TOOL_ORDER = NATIVE_VOICE_PROFILES.main.order;

export function buildNativeVoiceTools(
  offered: readonly VoiceActionTool[] = VOICE_ACTION_TOOLS,
  chosen?: VoiceActionTool,
  model: NativeVoiceModel = 'main'
): LocalToolDefinition[] {
  return NATIVE_VOICE_PROFILES[model].order
    .filter((name) => (chosen ? name === chosen : offered.includes(name)))
    .map((name) => {
      const { native } = VOICE_TOOLS[name];
      const { description, slots } = NATIVE_VOICE_PROFILES[model].wording[name] ?? native;
      const properties: Record<string, object> = {};
      for (const [key, slotDescription] of Object.entries(slots) as [VoiceSlotKey, string][]) {
        const choices = slotChoices(key);
        properties[key] = {
          type: 'string',
          ...(choices ? { enum: [...choices] } : {}),
          description: slotDescription,
        };
      }

      return { name, description, parameters: { type: 'object', properties, required: [] } };
    });
}

function refusal(offered: readonly VoiceActionTool[]): string {
  return offered.every((name) => VOICE_TOOLS[name].native.logsFood)
    ? 'I can only log food.'
    : 'I can only do things in the app.';
}

function examplePreamble(offered: readonly VoiceActionTool[]): LocalChatMessage[] {
  const asksCoach = offered.includes('ask_coach');

  return [
    { role: 'user', content: 'Hi, my name is Anna' },
    { role: 'assistant', content: 'Hi Anna!' },
    { role: 'user', content: asksCoach ? 'I slept badly last night' : 'What did I eat on Monday?' },
    { role: 'assistant', content: asksCoach ? 'Sorry to hear that.' : refusal(offered) },
  ];
}

function exampleTurns(
  name: VoiceActionTool,
  { say, arguments: callArguments }: VoiceExample,
  callId: string
): LocalChatMessage[] {
  return [
    { role: 'user', content: say },
    {
      role: 'assistant',
      content: '',
      toolCalls: [{ id: callId, name, arguments: callArguments }],
    },
    { role: 'tool', toolCallId: callId, content: 'ok' },
    { role: 'assistant', content: 'Done.' },
  ];
}

export function nativeVoiceExamples(
  offered: readonly VoiceActionTool[] = VOICE_ACTION_TOOLS
): LocalChatMessage[] {
  return [
    ...examplePreamble(offered),
    ...NATIVE_VOICE_PROFILES.main.exampleOrder
      .filter((name) => offered.includes(name))
      .flatMap((name) => VOICE_TOOLS[name].native.examples.map((turn) => ({ name, turn })))
      .flatMap(({ name, turn }, index) => exampleTurns(name, turn, `call_${index + 1}`)),
  ];
}

function textInstruction(offered: readonly VoiceActionTool[]): string {
  const coach = offered.includes('ask_coach');
  const profile = NATIVE_VOICE_PROFILES.text;
  if (profile.legacyInstruction && offered.every((tool) => profile.legacyTools.includes(tool))) {
    return profile.legacyInstruction;
  }

  const offeredVerbs = new Set(offered.map((tool) => profile.textVerbs[tool]));
  const verbs = TEXT_VERBS.filter((verb) => offeredVerbs.has(verb));
  const last = verbs.pop();
  const actions = verbs.length ? `${verbs.join(', ')} or ${last}` : last;
  const requests = [
    actions && `asks the app to ${actions} something`,
    coach && 'asks a question or asks for advice',
  ].filter(Boolean);

  return (
    `Call a tool only when the sentence ${requests.join(', or ')}. Otherwise reply "Okay." and call no tool. ` +
    `A greeting, thanks or a ${coach ? 'statement' : 'question'} is not a request.`
  );
}

export function nativeVoiceMessages(
  offered: readonly VoiceActionTool[] = VOICE_ACTION_TOOLS,
  chosen?: VoiceActionTool,
  model: NativeVoiceModel = 'main'
): LocalChatMessage[] {
  if (model !== 'text' || chosen) {
    return nativeVoiceExamples(offered);
  }

  return [{ role: 'system', content: textInstruction(offered) }];
}

export type NativeVoiceCommand = Record<string, unknown> & { tool: string };

export type NativeVoiceReply = { commands: NativeVoiceCommand[] };

const SLOT_PAIR = /("(?:[^"\\]|\\.)*")(?:\s*:\s*("(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?))?/g;

function isSlot(key: string): key is VoiceSlotKey {
  return key in SLOTS;
}

function isValidSlot(key: VoiceSlotKey, value: unknown): boolean {
  if (SLOTS[key].kind === 'number' && typeof value === 'number') {
    return true;
  }

  if (typeof value !== 'string') {
    return false;
  }

  const choices = slotChoices(key);

  return choices ? choices.includes(value.trim().toLowerCase()) : value.trim() !== '';
}

function bestSlots(source: string, parsed: Record<string, unknown>): Record<string, unknown> {
  const result = { ...parsed };
  const picked = new Set<string>();
  for (const [, rawKey, rawValue] of source.matchAll(SLOT_PAIR)) {
    if (rawValue === undefined) {
      continue;
    }

    const key = JSON.parse(rawKey) as string;
    const value = JSON.parse(rawValue) as unknown;
    const replacesRealSource = key === 'from_day' && value === 'today' && picked.has(key);
    if (isSlot(key) && isValidSlot(key, value) && !replacesRealSource) {
      picked.add(key);
      result[key] = value;
    }
  }

  return result;
}

export function nativeVoiceReply(reply: {
  text: string;
  toolCalls: LocalToolCall[];
}): NativeVoiceReply | null {
  if (reply.toolCalls.length === 0) {
    return { commands: [{ tool: 'none' }] };
  }

  const commands: NativeVoiceCommand[] = [];
  for (const call of reply.toolCalls) {
    let args: unknown = {};
    if (call.arguments.trim()) {
      try {
        args = JSON.parse(call.arguments);
      } catch {
        return null;
      }
    }

    if (!isRecord(args)) {
      return null;
    }

    const command: NativeVoiceCommand = { ...bestSlots(call.arguments, args), tool: call.name };
    const native = isVoiceActionTool(command.tool) ? VOICE_TOOLS[command.tool].native : undefined;
    if (native?.dropsOtherMeal && command.meal === 'other') {
      delete command.meal;
    }

    commands.push(command);
  }

  return { commands };
}
