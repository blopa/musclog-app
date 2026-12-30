import type {
  LocalChatMessage,
  LocalToolCall,
  LocalToolDefinition,
} from '@/services/localModels/llamaRuntime';
import { isRecord } from '@/utils/isRecord';
import { prompts, promptText } from '@/utils/promptText';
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
    get legacyInstruction() {
      return prompts.voice.native.legacyInstruction;
    },
    get wording() {
      return prompts.voice.native.wording;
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
    ? prompts.voice.preamble.foodRefusal
    : prompts.voice.preamble.appRefusal;
}

function examplePreamble(offered: readonly VoiceActionTool[]): LocalChatMessage[] {
  const asksCoach = offered.includes('ask_coach');
  const { preamble } = prompts.voice;

  return [
    { role: 'user', content: preamble.greeting },
    { role: 'assistant', content: preamble.greetingReply },
    { role: 'user', content: asksCoach ? preamble.statement : preamble.pastQuestion },
    { role: 'assistant', content: asksCoach ? preamble.statementReply : refusal(offered) },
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
    { role: 'tool', toolCallId: callId, content: prompts.voice.preamble.toolResult },
    { role: 'assistant', content: prompts.voice.preamble.done },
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

  const {
    appRequest,
    coachRequest,
    instruction,
    question,
    requestSeparator,
    statement,
    verbList,
    verbs: verbWords,
  } = prompts.voice.native;
  const offeredVerbs = new Set(offered.map((tool) => profile.textVerbs[tool]));
  const verbs = TEXT_VERBS.filter((verb) => offeredVerbs.has(verb)).map((verb) => verbWords[verb]);
  const last = verbs.pop();
  const actions =
    last && verbs.length ? promptText(verbList, { verbs: verbs.join(', '), last }) : last;
  const requests = [actions && promptText(appRequest, { actions }), coach && coachRequest].filter(
    Boolean
  );

  return promptText(instruction, {
    requests: requests.join(requestSeparator),
    otherSpeech: coach ? statement : question,
  });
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
