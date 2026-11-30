export type AiChoice = 'premium' | 'free' | 'none';

export function availableAiChoices({
  premiumEnabled,
  freeTierAvailable,
}: {
  premiumEnabled: boolean;
  freeTierAvailable: boolean;
}): AiChoice[] {
  const choices: AiChoice[] = [];

  if (premiumEnabled) {
    choices.push('premium');
  }

  if (freeTierAvailable) {
    choices.push('free');
  }

  choices.push('none');

  return choices;
}

export function defaultAiChoice(choices: readonly AiChoice[]): AiChoice {
  return choices[0] ?? 'none';
}
