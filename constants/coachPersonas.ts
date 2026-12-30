import type { TFunction } from 'i18next';

import type { AiProviderKind } from '@/constants/ai';
import { prompts } from '@/utils/promptText';

export const COACH_PRESET_PERSONA_IDS = ['loggy', 'dracula', 'cthulhu', 'sherlock'] as const;
export type CoachPresetPersonaId = (typeof COACH_PRESET_PERSONA_IDS)[number];

export const COACH_PERSONA_IDS = [...COACH_PRESET_PERSONA_IDS, 'custom'] as const;
export type CoachPersonaId = (typeof COACH_PERSONA_IDS)[number];

export const DEFAULT_COACH_PERSONA_ID: CoachPresetPersonaId = 'loggy';

export const CUSTOM_PERSONA_NAME_MAX = 40;
export const CUSTOM_PERSONA_VOICE_MAX = 600;

type CoachPreset = {
  promptName: string;
  nameKey: `coach.personas.${CoachPresetPersonaId}.name`;
  descriptionKey: `coach.personas.${CoachPresetPersonaId}.description`;
  voice: string;
};

function coachPreset(
  id: CoachPresetPersonaId,
  keys: Pick<CoachPreset, 'nameKey' | 'descriptionKey'>
): CoachPreset {
  return {
    nameKey: keys.nameKey,
    descriptionKey: keys.descriptionKey,
    get promptName() {
      return prompts.personas[id].promptName;
    },
    get voice() {
      return prompts.personas[id].voice;
    },
  };
}

export const COACH_PRESETS: Record<CoachPresetPersonaId, CoachPreset> = {
  loggy: coachPreset('loggy', {
    nameKey: 'coach.personas.loggy.name',
    descriptionKey: 'coach.personas.loggy.description',
  }),
  dracula: coachPreset('dracula', {
    nameKey: 'coach.personas.dracula.name',
    descriptionKey: 'coach.personas.dracula.description',
  }),
  cthulhu: coachPreset('cthulhu', {
    nameKey: 'coach.personas.cthulhu.name',
    descriptionKey: 'coach.personas.cthulhu.description',
  }),
  sherlock: coachPreset('sherlock', {
    nameKey: 'coach.personas.sherlock.name',
    descriptionKey: 'coach.personas.sherlock.description',
  }),
};

export type CustomCoachPersona = {
  name: string;
  voice: string;
  avatar: string;
};

export const EMPTY_CUSTOM_PERSONA: CustomCoachPersona = { name: '', voice: '', avatar: '' };

export function parseCoachPersonaId(raw: string | null | undefined): CoachPersonaId {
  return (COACH_PERSONA_IDS as readonly string[]).includes(raw ?? '')
    ? (raw as CoachPersonaId)
    : DEFAULT_COACH_PERSONA_ID;
}

const isAvatarDataUri = (value: unknown): value is string =>
  typeof value === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(value);

export function normalizeCustomPersona(value: Partial<CustomCoachPersona>): CustomCoachPersona {
  return {
    name: typeof value.name === 'string' ? value.name.trim().slice(0, CUSTOM_PERSONA_NAME_MAX) : '',
    voice:
      typeof value.voice === 'string' ? value.voice.trim().slice(0, CUSTOM_PERSONA_VOICE_MAX) : '',
    avatar: isAvatarDataUri(value.avatar) ? value.avatar : '',
  };
}

export function parseCustomPersona(raw: string | null | undefined): CustomCoachPersona {
  if (!raw) {
    return { ...EMPTY_CUSTOM_PERSONA };
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return normalizeCustomPersona(parsed as Partial<CustomCoachPersona>);
    }
  } catch {}

  return { ...EMPTY_CUSTOM_PERSONA };
}

export function serializeCustomPersona(value: CustomCoachPersona): string {
  return JSON.stringify(normalizeCustomPersona(value));
}

export function isCustomPersonaComplete(value: CustomCoachPersona): boolean {
  return value.name.trim().length > 0 && value.voice.trim().length > 0;
}

export type ResolvedCoachPersona = {
  id: CoachPersonaId;
  promptName: string;
  nameKey: CoachPreset['nameKey'] | null;
  voice: string;
  avatar: string;
};

function presetPersona(id: CoachPresetPersonaId): ResolvedCoachPersona {
  const preset = COACH_PRESETS[id];

  return {
    id,
    promptName: preset.promptName,
    nameKey: preset.nameKey,
    voice: preset.voice,
    avatar: '',
  };
}

export function coachDisplayName(persona: ResolvedCoachPersona, t: TFunction): string {
  return persona.nameKey ? t(persona.nameKey) : persona.promptName;
}

export function providerSupportsPersona(provider: AiProviderKind | null | undefined): boolean {
  return provider !== 'on-device';
}

export function resolveCoachPersona({
  id,
  custom,
  provider,
}: {
  id: CoachPersonaId;
  custom: CustomCoachPersona;
  provider: AiProviderKind | null | undefined;
}): ResolvedCoachPersona {
  if (!providerSupportsPersona(provider)) {
    return presetPersona(DEFAULT_COACH_PERSONA_ID);
  }

  if (id === 'custom') {
    if (!isCustomPersonaComplete(custom)) {
      return presetPersona(DEFAULT_COACH_PERSONA_ID);
    }

    return {
      id: 'custom',
      promptName: custom.name.trim(),
      nameKey: null,
      voice: custom.voice.trim(),
      avatar: custom.avatar,
    };
  }

  return presetPersona(id);
}
