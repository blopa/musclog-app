import type { ResolvedCoachPersona } from '@/constants/coachPersonas';
import { sanitizeForPrompt } from '@/utils/promptSanitizer';
import { prompts, promptText } from '@/utils/promptText';

export function buildCoachPersonaBlock(persona: ResolvedCoachPersona): string {
  const clean = (text: string) =>
    persona.id === 'custom' ? sanitizeForPrompt(text).sanitized : text;

  return promptText(prompts.chat.personaBlock, {
    name: clean(persona.promptName),
    voice: clean(persona.voice),
  });
}
