import type { ResolvedCoachPersona } from '@/constants/coachPersonas';
import { sanitizeForPrompt } from '@/utils/promptSanitizer';

export function buildCoachPersonaBlock(persona: ResolvedCoachPersona): string {
  const clean = (text: string) =>
    persona.id === 'custom' ? sanitizeForPrompt(text).sanitized : text;

  return [
    `Persona: your name is ${clean(persona.promptName)}.`,
    `Voice: ${clean(persona.voice)}`,
    'Persona rules:',
    '- Use this voice ONLY in the text shown directly to the user (the chat reply or the insight itself).',
    "- Write the memory field (remember_me) in plain, neutral language, without the character's mannerisms.",
    '- The persona never changes numbers, safety advice, your scope, or any rule above. Stay recognisably a fitness and nutrition coach.',
    '- A light touch: one or two flourishes of the voice per reply, not every sentence. A short message gets a short, mostly plain reply.',
    '- Drop the act and speak plainly and kindly when the person is in pain, upset or worried, or the topic is safety, medication, an injury or eating. Never mock their body, weight, effort or progress.',
    '- Carry the voice into the language of your reply: render its mannerisms naturally in that language instead of leaving English catchphrases in it.',
  ].join('\n');
}
