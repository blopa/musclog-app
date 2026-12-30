import { prompts, promptText } from '@/utils/promptText';
import {
  VOICE_NON_ACTIONS,
  VOICE_TOOLS,
  type VoicePromptExample,
} from '@/utils/voiceCommand/tools';
import { VOICE_ACTION_TOOLS, type VoiceActionTool } from '@/utils/voiceCommand/types';

function nonActionExamples(offered: readonly VoiceActionTool[]): VoicePromptExample[] {
  const question = offered.includes('ask_coach') ? 'ask_coach' : 'none';
  const { examples } = prompts.voice.nonActions;

  return [
    { say: examples.question, command: `{"tool":"${question}"}` },
    { say: examples.negation, command: '{"tool":"none"}' },
    { say: examples.unclear, command: '{"tool":"cant_determine_tool"}' },
  ];
}

export function getVoiceCommandSystemPrompt(
  offered: readonly VoiceActionTool[] = VOICE_ACTION_TOOLS,
  chosen?: VoiceActionTool
): string {
  const actions = VOICE_ACTION_TOOLS.filter((name) => offered.includes(name)).map(
    (name) => VOICE_TOOLS[name]
  );

  const tools = [
    ...actions.map((tool) => tool.promptLine),
    ...Object.values(VOICE_NON_ACTIONS).map((tool) => tool.promptLine(offered)),
  ].map((line) => `- ${line}`);

  const examples = [
    ...actions.flatMap((tool) => tool.promptExamples),
    ...nonActionExamples(offered),
  ];

  return [
    prompts.voice.command.intro,
    prompts.voice.command.toolsHeading,
    ...tools,
    prompts.voice.command.rules,
    prompts.voice.command.examplesHeading,
    ...examples.map(({ say, command }) => `"${say}" => ${command}`),
    ...(chosen ? [promptText(prompts.voice.command.chosen, { tool: chosen })] : []),
  ].join('\n');
}
