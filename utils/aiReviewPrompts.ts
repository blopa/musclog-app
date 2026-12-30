import { prompts, promptText } from './promptText';

export const getChatReviewInstruction = (language: string): string =>
  promptText(prompts.reviewRounds.chat, { language });

export const getExtractionArbiterMessage = (readings: unknown[], disputed: string[]): string => {
  const text = prompts.reviewRounds.arbiter;

  return [
    promptText(text.intro),
    promptText(text.disputedFields, { fields: disputed.slice(0, 40).join(', ') }),
    ...readings.flatMap((reading, index) => [
      promptText(text.readingStart, { number: index + 1 }),
      JSON.stringify(reading),
      promptText(text.readingEnd, { number: index + 1 }),
    ]),
  ].join('\n');
};

export const getPlanReviewInstruction = (findings: string[]): string =>
  [
    promptText(prompts.reviewRounds.plan.intro),
    ...(findings.length > 0
      ? findings.slice(0, 40).map((finding) => `- ${finding}`)
      : [prompts.reviewRounds.plan.noFindings]),
  ].join('\n');

export const getInsightFactCheckInstruction = (ungrounded: string[], tighten: boolean): string => {
  const text = prompts.reviewRounds.factCheck;

  return [
    promptText(text.intro),
    tighten ? text.tighten : text.keepWording,
    promptText(text.replyOnly),
    ungrounded.length > 0
      ? promptText(text.ungrounded, { figures: ungrounded.slice(0, 30).join(', ') })
      : text.allGrounded,
  ].join('\n');
};
