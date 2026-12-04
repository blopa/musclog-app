import type { Units } from '@/constants/settings';
import type { CoachDataLabel } from '@/utils/rules/coach';

export type ContextText = { short: string; long: string };

export type ContextBlock = ContextText & { label: CoachDataLabel };

export type DateReference = { kind: 'day'; day: Date } | { kind: 'range'; from: Date; to: Date };

export type ExerciseMatch = {
  exerciseId: string;
  name: string;
  score: number;
};

export type RetrieveRequest = {
  message: string;
  language: string;
  now: Date;
  units: Units;
  date: DateReference | null;
  exercise: ExerciseMatch | null;
  embedding: readonly number[] | null;
  leavesDevice: boolean;
};

export type Retriever = (request: RetrieveRequest) => Promise<ContextText | null>;
