import type { TiltState } from '@/utils/devices/tiltCheck';
import { addTiltSample, hasTilted, tiltDot } from '@/utils/devices/tiltCheck';

const sample = (state: TiltState, x: number, y: number): TiltState =>
  addTiltSample(state, { x, y });

describe('tiltCheck with no samples', () => {
  it('is not tilted', () => {
    expect(hasTilted(null)).toBe(false);
  });

  it('has its dot at the centre', () => {
    expect(tiltDot(null)).toEqual({ x: 0, y: 0 });
  });
});

describe('hasTilted', () => {
  it('stays false for a move under 20 degrees', () => {
    let state = sample(null, 0, 0);
    state = sample(state, 10, 19);
    expect(hasTilted(state)).toBe(false);
  });

  it('becomes true at 20 degrees on the x axis', () => {
    let state = sample(null, 0, 0);
    state = sample(state, 20, 0);
    expect(hasTilted(state)).toBe(true);
  });

  it('becomes true at 20 degrees on the y axis', () => {
    let state = sample(null, 0, 0);
    state = sample(state, 0, -20);
    expect(hasTilted(state)).toBe(true);
  });

  it('measures the range across the whole movement, not from the start', () => {
    let state = sample(null, 0, 0);
    state = sample(state, 15, 0);
    state = sample(state, 0, 0);
    state = sample(state, 15, 0);
    expect(hasTilted(state)).toBe(false);
  });

  it('treats a move from 179 to -179 as 2 degrees, not 358', () => {
    let state = sample(null, 179, 0);
    state = sample(state, -179, 0);
    expect(hasTilted(state)).toBe(false);
  });
});

describe('tiltDot', () => {
  it('moves with the offset from the start', () => {
    let state = sample(null, 0, 0);
    state = sample(state, 22.5, 0);
    expect(tiltDot(state).x).toBeCloseTo(0.5);
    expect(tiltDot(state).y).toBe(0);
  });

  it('clamps to 1 at 45 degrees', () => {
    let state = sample(null, 0, 0);
    state = sample(state, 45, -45);
    expect(tiltDot(state)).toEqual({ x: 1, y: -1 });
  });

  it('clamps beyond 45 degrees', () => {
    let state = sample(null, 0, 0);
    state = sample(state, 90, -90);
    expect(tiltDot(state)).toEqual({ x: 1, y: -1 });
  });
});
