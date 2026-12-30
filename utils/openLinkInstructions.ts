import { prompts, promptText } from '@/utils/promptText';

import { OPEN_LINK_BASE_URL, OPEN_LINK_SUGGESTED_MAX_CHARS, type OpenLinkKind } from './openLink';

export const isAssistantInstructions = (text: string): boolean =>
  /^# [^\n]*Musclog/.test(text.trimStart());

export function buildOpenLinkSteps({
  kind,
  fileName,
  firstStep,
  leaveOutOfLongLink,
}: {
  kind: OpenLinkKind;
  fileName: string;
  firstStep: number;
  leaveOutOfLongLink?: string;
}): string[] {
  const text = prompts.openLink;
  const tooLong = promptText(text.tooLong, { maxChars: OPEN_LINK_SUGGESTED_MAX_CHARS });
  const whenTooLong = leaveOutOfLongLink
    ? promptText(text.whenTooLongLeaveOut, { tooLong, leftOut: leaveOutOfLongLink })
    : promptText(text.whenTooLongSkip, { tooLong });
  const contents = leaveOutOfLongLink ? text.completeContents : text.sameContents;

  const steps = [
    text.minify,
    text.encode,
    promptText(text.link, { baseUrl: OPEN_LINK_BASE_URL, kind }),
    whenTooLong,
    promptText(text.fallback, { contents }),
    promptText(text.attach, { fileName }),
    text.finish,
  ];

  return steps.map((step, index) => `${firstStep + index}. ${step}`);
}
