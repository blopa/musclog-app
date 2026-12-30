import {
  AGE_MAX,
  AGE_MIN,
  BODY_FAT_MAX,
  BODY_FAT_MIN,
  CONTRACT_MAJOR,
  CONTRACT_SCHEMA_ID,
  FULL_NAME_MAX,
  HEIGHT_CM_RANGE,
  WEIGHT_KG_RANGE,
} from '@/utils/aiOnboarding/contract';
import { buildContractJsonSchema } from '@/utils/aiOnboarding/jsonSchema';
import { TRAINING_DAYS_OPTIONS } from '@/utils/onboardingTraining';
import { prompts, promptText } from '@/utils/promptText';

export const INSTRUCTIONS_REVISION = 1;

/**
 * Neither service documents a web prefill link, and Claude documents `q` only for its desktop
 * `claude://` scheme, so a prefilled URL is a bonus that is attempted only when it is short. The
 * instructions themselves always travel on the clipboard.
 */
export const EXTERNAL_URL_MAX_CHARS = 6000;

export const EXTERNAL_TARGETS = {
  chatgpt: 'https://chatgpt.com/',
  claude: 'https://claude.ai/new',
} as const;
export type ExternalTarget = keyof typeof EXTERNAL_TARGETS;

export function buildExternalChatUrl(
  target: ExternalTarget,
  prompt: string
): { url: string; prefilled: boolean } {
  const base = EXTERNAL_TARGETS[target];
  const url = `${base}?q=${encodeURIComponent(prompt)}`;
  return url.length <= EXTERNAL_URL_MAX_CHARS
    ? { url, prefilled: true }
    : { url: base, prefilled: false };
}

export function buildExternalInstructions({ language }: { language: string }): string {
  const schema = JSON.stringify(buildContractJsonSchema());

  return promptText(prompts.setup.externalInstructions, {
    revision: INSTRUCTIONS_REVISION,
    schemaId: CONTRACT_SCHEMA_ID,
    major: CONTRACT_MAJOR,
    language,
    ageMin: AGE_MIN,
    ageMax: AGE_MAX,
    nameMax: FULL_NAME_MAX,
    bodyFatMin: BODY_FAT_MIN,
    bodyFatMax: BODY_FAT_MAX,
    trainingDays: TRAINING_DAYS_OPTIONS.join(', '),
    heightMin: HEIGHT_CM_RANGE[0],
    heightMax: HEIGHT_CM_RANGE[1],
    weightMin: WEIGHT_KG_RANGE[0],
    weightMax: WEIGHT_KG_RANGE[1],
    jsonSchema: schema,
  });
}
