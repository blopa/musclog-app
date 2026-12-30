import {
  AGE_MAX,
  AGE_MIN,
  CONTRACT_ENUMS,
  FIELD_KEYS,
  type FieldIssue,
  type FieldKey,
  flatToDocument,
  normalizeAnswers,
  type OnboardingAnswersDraft,
} from '@/utils/aiOnboarding/contract';
import { isRecord } from '@/utils/isRecord';
import { prompts, promptText, type PromptTexts, type PromptVariables } from '@/utils/promptText';
import type { StructuredDialect } from '@/utils/structuredDialect';

type PatchField = {
  type: 'string' | 'integer' | 'number';
  description: string;
  enum?: readonly string[];
};

type PatchFieldKey = keyof PromptTexts['setup']['turnSchema']['patchFields'];

function patchField<const T>(key: PatchFieldKey, field: T, variables: PromptVariables = {}) {
  return {
    get description() {
      return promptText(prompts.setup.turnSchema.patchFields[key], variables);
    },
    ...field,
  };
}

export const TURN_PATCH_FIELDS = {
  fullName: patchField('fullName', { type: 'string' }),
  units: patchField('units', { type: 'string', enum: CONTRACT_ENUMS.units }),
  gender: patchField('gender', { type: 'string', enum: CONTRACT_ENUMS.gender }),
  birthDate: patchField('birthDate', { type: 'string' }),
  ageYears: patchField('ageYears', { type: 'integer' }, { ageMin: AGE_MIN, ageMax: AGE_MAX }),
  heightCm: patchField('heightCm', { type: 'number' }),
  heightFeet: patchField('heightFeet', { type: 'integer' }),
  heightInches: patchField('heightInches', { type: 'number' }),
  weightValue: patchField('weightValue', { type: 'number' }),
  weightUnit: patchField('weightUnit', { type: 'string', enum: ['kg', 'lb'] }),
  bodyFatPercent: patchField('bodyFatPercent', { type: 'number' }),
  liftingExperience: patchField('liftingExperience', {
    type: 'string',
    enum: CONTRACT_ENUMS.liftingExperience,
  }),
  activityLevel: patchField('activityLevel', { type: 'integer' }),
  fitnessGoal: patchField('fitnessGoal', { type: 'string', enum: CONTRACT_ENUMS.fitnessGoal }),
  weightGoal: patchField('weightGoal', { type: 'string', enum: CONTRACT_ENUMS.weightGoal }),
  trainingLocation: patchField('trainingLocation', {
    type: 'string',
    enum: CONTRACT_ENUMS.trainingLocation,
  }),
  trainingDaysPerWeek: patchField('trainingDaysPerWeek', { type: 'integer' }),
  trainingAutonomy: patchField('trainingAutonomy', {
    type: 'string',
    enum: CONTRACT_ENUMS.trainingAutonomy,
  }),
  breakLength: patchField('breakLength', { type: 'string', enum: CONTRACT_ENUMS.breakLength }),
} as const satisfies Record<string, PatchField>;

export type TurnPatchKey = keyof typeof TURN_PATCH_FIELDS;
export const TURN_PATCH_KEYS = Object.keys(TURN_PATCH_FIELDS) as TurnPatchKey[];

const MAX_ASKED_FIELDS = 4;
const MAX_REPLY_CHARS = 1200;

function patchProperty(field: PatchField, dialect: StructuredDialect): Record<string, unknown> {
  const enumValues = field.enum;
  switch (dialect) {
    case 'openai':
      return {
        type: [field.type, 'null'],
        ...(enumValues ? { enum: [...enumValues, null] } : {}),
        description: field.description,
      };
    case 'gemini':
      return {
        type: field.type,
        nullable: true,
        ...(enumValues ? { enum: [...enumValues] } : {}),
        description: field.description,
      };
    case 'claude':
    case 'on-device':
    case 'gguf':
      return {
        type: field.type,
        ...(enumValues ? { enum: [...enumValues] } : {}),
        description: field.description,
      };
  }
}

export function buildTurnJsonSchema(dialect: StructuredDialect): object {
  const patchProperties = Object.fromEntries(
    TURN_PATCH_KEYS.map((key) => [key, patchProperty(TURN_PATCH_FIELDS[key], dialect)])
  );
  const strict = dialect === 'openai';

  return {
    type: 'object',
    properties: {
      reply: { type: 'string', description: prompts.setup.turnSchema.reply },
      patch: {
        type: 'object',
        description: prompts.setup.turnSchema.patch,
        properties: patchProperties,
        ...(strict ? { required: TURN_PATCH_KEYS, additionalProperties: false } : {}),
      },
      askedFields: {
        type: 'array',
        description: prompts.setup.turnSchema.askedFields,
        items: { type: 'string', enum: [...FIELD_KEYS] },
      },
      readyForReview: {
        type: 'boolean',
        description: prompts.setup.turnSchema.readyForReview,
      },
    },
    required: ['reply', 'patch', 'askedFields', 'readyForReview'],
    ...(strict ? { additionalProperties: false } : {}),
  };
}

export type ParsedAiTurn =
  | {
      ok: true;
      reply: string;
      draftPatch: OnboardingAnswersDraft;
      askedFields: FieldKey[];
      readyForReview: boolean;
      rejected: FieldIssue[];
    }
  | { ok: false };

export function parseAiTurn(value: unknown, today: Date): ParsedAiTurn {
  if (!isRecord(value) || typeof value.reply !== 'string' || !value.reply.trim()) {
    return { ok: false };
  }

  const { draft, issues } = normalizeAnswers(
    flatToDocument(isRecord(value.patch) ? value.patch : {}),
    today
  );
  const asked = Array.isArray(value.askedFields)
    ? [...new Set(value.askedFields)].filter((field): field is FieldKey =>
        (FIELD_KEYS as readonly unknown[]).includes(field)
      )
    : [];

  return {
    ok: true,
    reply: value.reply.trim().slice(0, MAX_REPLY_CHARS),
    draftPatch: draft,
    askedFields: asked.slice(0, MAX_ASKED_FIELDS),
    readyForReview: value.readyForReview === true,
    rejected: issues,
  };
}
