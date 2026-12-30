import type { ContextText } from '@/utils/coachContext/types';
import { prompts } from '@/utils/promptText';

export function formatAppHelp(
  snippets: readonly { id: string; text: string }[],
  shortCount: number
): ContextText {
  const lines = snippets
    .map((snippet) => snippet.text.trim())
    .filter((text) => text.length > 0)
    .map((text) => `- ${text}`);

  const { heading } = prompts.coachContext.appHelp;

  return {
    short: [heading, ...lines.slice(0, shortCount)].join('\n'),
    long: [heading, ...lines].join('\n'),
  };
}
