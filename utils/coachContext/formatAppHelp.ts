const HEADING = 'How the Musclog app works (help text from the app):';

export function formatAppHelp(snippets: readonly { id: string; text: string }[]): {
  short: string;
  long: string;
} {
  const lines = snippets
    .map((snippet) => snippet.text.trim())
    .filter((text) => text.length > 0)
    .map((text) => `- ${text}`);

  return {
    short: [HEADING, ...lines.slice(0, 1)].join('\n'),
    long: [HEADING, ...lines].join('\n'),
  };
}
