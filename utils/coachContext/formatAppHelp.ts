import type { ContextText } from '@/utils/coachContext/types';
import { prompts } from '@/utils/promptText';

const HEADING = prompts.coachContext.appHelp.heading;

export function formatAppHelp(
  snippets: readonly { id: string; text: string }[],
  shortCount: number
): ContextText {
  const lines = snippets
    .map((snippet) => snippet.text.trim())
    .filter((text) => text.length > 0)
    .map((text) => `- ${text}`);

  return {
    short: [HEADING, ...lines.slice(0, shortCount)].join('\n'),
    long: [HEADING, ...lines].join('\n'),
  };
}
