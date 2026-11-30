export const WEIGHT_EPSILON = 0.01;

export const sameLoad = (a: number, b: number): boolean => Math.abs(a - b) < WEIGHT_EPSILON;
