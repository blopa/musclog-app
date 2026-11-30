import type { MuscleSlug } from '@/utils/muscleGroupMapping';
import { buildSlugIntensityMap, MUSCLE_TO_SLUGS } from '@/utils/muscleGroupMapping';

function entries(map: Map<MuscleSlug, number>): [MuscleSlug, number][] {
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
}

describe('buildSlugIntensityMap', () => {
  it('returns an empty map for no muscle groups', () => {
    expect(buildSlugIntensityMap([]).size).toBe(0);
  });

  it('expands one primary group into every slug it covers, each counted once', () => {
    expect(entries(buildSlugIntensityMap(['legs']))).toEqual([
      ['calves', 1],
      ['gluteal', 1],
      ['hamstring', 1],
      ['quadriceps', 1],
    ]);
  });

  it('accumulates intensity when several exercises hit the same slug', () => {
    expect(buildSlugIntensityMap(['chest', 'chest', 'chest']).get('chest')).toBe(3);
  });

  it('sums overlapping groups slug by slug rather than replacing them', () => {
    const map = buildSlugIntensityMap(['legs', 'glutes']);
    expect(map.get('gluteal')).toBe(2);
    expect(map.get('quadriceps')).toBe(1);
    expect(map.get('calves')).toBe(1);
  });

  it('treats a legacy alias and its primary group as the same slugs', () => {
    expect(entries(buildSlugIntensityMap(['abs']))).toEqual(
      entries(buildSlugIntensityMap(['abdomen']))
    );
  });

  it('lowercases the incoming group before lookup', () => {
    expect(buildSlugIntensityMap(['Chest']).get('chest')).toBe(1);
    expect(buildSlugIntensityMap(['FULL_BODY']).size).toBe(MUSCLE_TO_SLUGS.full_body.length);
  });

  it('skips null/undefined/empty entries instead of throwing', () => {
    const map = buildSlugIntensityMap([null, undefined, '', 'chest']);
    expect(entries(map)).toEqual([['chest', 1]]);
  });

  it('drops unknown muscle groups silently rather than crashing the body map', () => {
    const map = buildSlugIntensityMap(['not-a-muscle', 'chest']);
    expect(entries(map)).toEqual([['chest', 1]]);
  });

  it('maps cardio and other to no slugs at all, so a cardio-only workout has no body map', () => {
    expect(buildSlugIntensityMap(['cardio', 'other']).size).toBe(0);
  });

  it('covers the whole body for full_body without double-counting any slug', () => {
    const map = buildSlugIntensityMap(['full_body']);
    expect(map.size).toBe(14);
    expect([...map.values()].every((count) => count === 1)).toBe(true);
  });
});

describe('MUSCLE_TO_SLUGS', () => {
  it('keys MUSCLE_TO_SLUGS in lowercase, since lookups are always lowercased', () => {
    const nonLowercase = Object.keys(MUSCLE_TO_SLUGS).filter((key) => key !== key.toLowerCase());
    expect(nonLowercase).toEqual([]);
  });
});
