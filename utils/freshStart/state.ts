import { z } from 'zod';

import {
  FRESH_START_STATUSES,
  type FreshStartCommitment,
  type FreshStartState,
  type FreshStartTrack,
} from '@/utils/freshStart/types';
import { parseClockTime } from '@/utils/notificationPolicy';
import { progressionRules } from '@/utils/rules/progression';

const { training: trainingLimits, food: foodLimits } = progressionRules.freshStart;

const trainingPlanSchema = z.object({
  perWeek: z.number().int().min(1).max(trainingLimits.max),
  weekdays: z
    .array(z.number().int().min(0).max(6))
    .max(7)
    .refine((days) => new Set(days).size === days.length, { message: 'weekdays must be unique' })
    .transform((days) => [...days].sort((a, b) => a - b)),
  time: z.string().refine((value) => parseClockTime(value) !== null),
  remind: z.boolean(),
});

const foodPlanSchema = z.object({
  daysPerWeek: z.number().int().min(1).max(foodLimits.max),
});

const freshStartStateSchema = z.object({
  seasonYear: z.number().int().min(2000).max(2200),
  status: z.enum(FRESH_START_STATUSES),
  joinedAt: z.number().finite().nullable(),
  training: trainingPlanSchema.nullable(),
  food: foodPlanSchema.nullable(),
});

export function emptyFreshStartState(): FreshStartState {
  return { seasonYear: 0, status: 'none', joinedAt: null, training: null, food: null };
}

function withoutCommitment(seasonYear: number, status: 'none' | 'dismissed'): FreshStartState {
  return { seasonYear, status, joinedAt: null, training: null, food: null };
}

export function parseFreshStartState(raw: string | null | undefined): FreshStartState {
  if (!raw) {
    return emptyFreshStartState();
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return emptyFreshStartState();
  }

  const parsed = freshStartStateSchema.safeParse(json);
  if (!parsed.success) {
    return emptyFreshStartState();
  }

  const state = parsed.data;

  if (state.status === 'joined') {
    const hasPlan = state.training !== null || state.food !== null;
    if (state.joinedAt === null || !hasPlan) {
      return emptyFreshStartState();
    }

    return {
      seasonYear: state.seasonYear,
      status: 'joined',
      joinedAt: state.joinedAt,
      training: state.training,
      food: state.food,
    };
  }

  return withoutCommitment(state.seasonYear, state.status);
}

export function serializeFreshStartState(state: FreshStartState): string {
  return JSON.stringify(parseFreshStartState(JSON.stringify(state)));
}

export function stateForSeason(state: FreshStartState, seasonYear: number): FreshStartState {
  return state.seasonYear === seasonYear ? state : emptyFreshStartState();
}

export function commitmentTracks(commitment: FreshStartCommitment): FreshStartTrack[] {
  const tracks: FreshStartTrack[] = [];
  if (commitment.training !== null) {
    tracks.push('training');
  }

  if (commitment.food !== null) {
    tracks.push('food');
  }

  return tracks;
}
