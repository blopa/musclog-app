import { digestibleCarbs, totalCarbsFromSource } from '@/utils/carbsConvention';

import { isInRange, parseToolNumber } from './toolNumbers';

const MAX_GRAMS = 1000;

export type NetCarbsConvention = 'total' | 'net';

export interface NetCarbsInput {
  convention: NetCarbsConvention;
  carbsText: string;
  fiberText: string;
}

export type NetCarbsProblem = 'carbs' | 'fiber' | 'fiberTooHigh';

export interface NetCarbsResult {
  totalCarbs: number;
  netCarbs: number;
  fiber: number;
}

export type NetCarbsValidation =
  { ok: true; result: NetCarbsResult } | { ok: false; problem: NetCarbsProblem | null };

export function netCarbsResult(input: NetCarbsInput): NetCarbsValidation {
  if (input.carbsText.trim() === '' || input.fiberText.trim() === '') {
    return { ok: false, problem: null };
  }

  const carbs = parseToolNumber(input.carbsText);
  if (!isInRange(carbs, 0, MAX_GRAMS)) {
    return { ok: false, problem: 'carbs' };
  }

  const fiber = parseToolNumber(input.fiberText);
  if (!isInRange(fiber, 0, MAX_GRAMS)) {
    return { ok: false, problem: 'fiber' };
  }

  if (input.convention === 'total' && fiber > carbs) {
    return { ok: false, problem: 'fiberTooHigh' };
  }

  const totalCarbs = totalCarbsFromSource(input.convention, { carbs, fiber });
  return {
    ok: true,
    result: { totalCarbs, netCarbs: digestibleCarbs(totalCarbs, fiber), fiber },
  };
}
