import rawJson from '@/data/rules/coach.json';
import { coachRules, parseCoachRules } from '@/utils/rules/coach';

describe('coach rules', () => {
  it('reads the single-word minimum for matching a logged exercise', () => {
    expect(coachRules.retrieval.exerciseSingleWordMinChars).toBe(5);
  });

  it('refuses a single-word minimum outside its bounds', () => {
    expect(() =>
      parseCoachRules({
        ...rawJson,
        retrieval: { ...rawJson.retrieval, exerciseSingleWordMinChars: 0 },
      })
    ).toThrow();
  });
});
