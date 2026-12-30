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
import { prompts, promptText } from '@/utils/promptText';
import type { StructuredDialect } from '@/utils/structuredDialect';

type PatchField = {
  type: 'string' | 'integer' | 'number';
  description: string;
  enum?: readonly string[];
};

export const TURN_PATCH_FIELDS = {
  fullName: { type: 'string', description: prompts.setup.turnSchema.patchFields.fullName },
  units: {
    type: 'string',
    enum: CONTRACT_ENUMS.units,
    description: prompts.setup.turnSchema.patchFields.units,
  },
  gender: {
    type: 'string',
    enum: CONTRACT_ENUMS.gender,
    description: prompts.setup.turnSchema.patchFields.gender,
  },
  birthDate: { type: 'string', description: prompts.setup.turnSchema.patchFields.birthDate },
  ageYears: {
    type: 'integer',
    description: promptText(prompts.setup.turnSchema.patchFields.ageYears, {
      ageMin: AGE_MIN,
      ageMax: AGE_MAX,
    }),
  },
  heightCm: { type: 'number', description: prompts.setup.turnSchema.patchFields.heightCm },
  heightFeet: { type: 'integer', description: prompts.setup.turnSchema.patchFields.heightFeet },
  heightInches: {
    type: 'number',
    description: prompts.setup.turnSchema.patchFields.heightInches,
  },
  weightValue: { type: 'number', description: prompts.setup.turnSchema.patchFields.weightValue },
  weightUnit: {
    type: 'string',
    enum: ['kg', 'lb'],
    description: prompts.setup.turnSchema.patchFields.weightUnit,
  },
  bodyFatPercent: {
    type: 'number',
    description: prompts.setup.turnSchema.patchFields.bodyFatPercent,
  },
  liftingExperience: {
    type: 'string',
    enum: CONTRACT_ENUMS.liftingExperience,
    description: prompts.setup.turnSchema.patchFields.liftingExperience,
  },
  activityLevel: {
    type: 'integer',
    description: prompts.setup.turnSchema.patchFields.activityLevel,
  },
  fitnessGoal: {
    type: 'string',
    enum: CONTRACT_ENUMS.fitnessGoal,
    description: prompts.setup.turnSchema.patchFields.fitnessGoal,
  },
  weightGoal: {
    type: 'string',
    enum: CONTRACT_ENUMS.weightGoal,
    description: prompts.setup.turnSchema.patchFields.weightGoal,
  },
  trainingLocation: {
    type: 'string',
    enum: CONTRACT_ENUMS.trainingLocation,
    description: prompts.setup.turnSchema.patchFields.trainingLocation,
  },
  trainingDaysPerWeek: {
    type: 'integer',
    description: prompts.setup.turnSchema.patchFields.trainingDaysPerWeek,
  },
  trainingAutonomy: {
    type: 'string',
    enum: CONTRACT_ENUMS.trainingAutonomy,
    description: prompts.setup.turnSchema.patchFields.trainingAutonomy,
  },
  breakLength: {
    type: 'string',
    enum: CONTRACT_ENUMS.breakLength,
    description: prompts.setup.turnSchema.patchFields.breakLength,
  },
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
