import { NATIVE_VOICE_PROFILES, NATIVE_VOICE_TOOL_ORDER } from '@/utils/voiceCommand/nativeTools';
import { VOICE_TOOLS } from '@/utils/voiceCommand/tools';
import { VOICE_ACTION_TOOLS, type VoiceActionTool } from '@/utils/voiceCommand/types';

export const DEFAULT_VOICE_TOOL_SELECTION: readonly VoiceActionTool[] = [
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

export type VoiceToolContext = {
  hasCamera: boolean;
  nativeModel: boolean;
};

export function isVoiceToolOnDevice(tool: VoiceActionTool, hasCamera: boolean): boolean {
  return hasCamera || !VOICE_TOOLS[tool].needsCamera;
}

export function isVoiceToolSupported(tool: VoiceActionTool, nativeModel: boolean): boolean {
  return !(nativeModel && NATIVE_VOICE_PROFILES.main.excluded.includes(tool));
}

export function canOfferVoiceTool(
  tool: VoiceActionTool,
  { hasCamera, nativeModel }: VoiceToolContext
): boolean {
  return isVoiceToolOnDevice(tool, hasCamera) && isVoiceToolSupported(tool, nativeModel);
}

function isTool(value: string): value is VoiceActionTool {
  return VOICE_ACTION_TOOLS.some((tool) => tool === value);
}

export function parseVoiceToolSelection(raw: string | null | undefined): VoiceActionTool[] {
  const picked = [...new Set((raw ?? '').split(',').map((name) => name.trim()))].filter(isTool);

  return picked.length > 0 ? picked : [...DEFAULT_VOICE_TOOL_SELECTION];
}

export function serializeVoiceToolSelection(selection: readonly VoiceActionTool[]): string {
  return selection.join(',');
}

const everyTool = () => true;

export function toggleVoiceTool(
  selection: readonly VoiceActionTool[],
  tool: VoiceActionTool,
  available: (tool: VoiceActionTool) => boolean = everyTool
): readonly VoiceActionTool[] {
  if (!selection.includes(tool)) {
    return [...selection, tool];
  }

  const rest = selection.filter((name) => name !== tool);

  return rest.some(available) ? rest : selection;
}

export function activeVoiceTools(
  selection: readonly VoiceActionTool[],
  max?: number,
  available: (tool: VoiceActionTool) => boolean = everyTool
): VoiceActionTool[] {
  const picked = selection.filter(available);
  const usable = picked.length > 0 ? picked : DEFAULT_VOICE_TOOL_SELECTION.filter(available);

  return usable
    .slice(0, max ?? usable.length)
    .sort((a, b) => NATIVE_VOICE_TOOL_ORDER.indexOf(a) - NATIVE_VOICE_TOOL_ORDER.indexOf(b));
}
