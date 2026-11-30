import { Dumbbell, Flame, Heart, Trophy } from 'lucide-react-native';

import { getWorkoutIcon, WORKOUT_ICON_MAP, WORKOUT_ICON_OPTIONS } from '@/utils/workoutIconUtils';

describe('getWorkoutIcon', () => {
  it('resolves a stored icon name to its lucide component', () => {
    expect(getWorkoutIcon('trophy')).toBe(Trophy);
    expect(getWorkoutIcon('heart')).toBe(Heart);
    expect(getWorkoutIcon('flame')).toBe(Flame);
  });

  it('falls back to Dumbbell when no icon is stored', () => {
    expect(getWorkoutIcon(undefined)).toBe(Dumbbell);
    expect(getWorkoutIcon(null)).toBe(Dumbbell);
    expect(getWorkoutIcon('')).toBe(Dumbbell);
  });

  it('falls back to Dumbbell for an unrecognised icon name', () => {
    expect(getWorkoutIcon('rocket')).toBe(Dumbbell);
  });

  it('does not resolve inherited object properties as icons', () => {
    expect(getWorkoutIcon('constructor')).toBe(Dumbbell);
    expect(getWorkoutIcon('toString')).toBe(Dumbbell);
    expect(getWorkoutIcon('__proto__')).toBe(Dumbbell);
  });

  it('looks up case-sensitively, so a capitalised name falls back', () => {
    expect(getWorkoutIcon('Trophy')).toBe(Dumbbell);
    expect(getWorkoutIcon('FLAME')).toBe(Dumbbell);
  });
});

describe('WORKOUT_ICON_OPTIONS', () => {
  it('offers exactly the icons the resolver can render', () => {
    expect(WORKOUT_ICON_OPTIONS.map((option) => option.value).sort()).toEqual(
      Object.keys(WORKOUT_ICON_MAP).sort()
    );
  });

  it('resolves every offered option to a distinct, non-fallback component', () => {
    const resolved = WORKOUT_ICON_OPTIONS.map((option) => getWorkoutIcon(option.value));
    expect(new Set(resolved).size).toBe(WORKOUT_ICON_OPTIONS.length);
    const accidentalFallbacks = WORKOUT_ICON_OPTIONS.filter(
      (option) => option.value !== 'dumbbell' && getWorkoutIcon(option.value) === Dumbbell
    );
    expect(accidentalFallbacks).toEqual([]);
  });

  it('labels every option with an ai.icons translation key', () => {
    expect(WORKOUT_ICON_OPTIONS.every((option) => option.label.startsWith('ai.icons.'))).toBe(true);
  });
});
