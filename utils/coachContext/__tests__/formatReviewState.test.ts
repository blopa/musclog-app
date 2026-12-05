import { formatReviewState } from '@/utils/coachContext/formatReviewState';

const RAMP = { loadFactor: 0.8, targetRir: 3, maxWorkingSets: 2, week: 2 };

describe('formatReviewState', () => {
  it('returns null when nothing is active', () => {
    expect(
      formatReviewState({ trainingWeek: null, reviewWaiting: false, comeback: null })
    ).toBeNull();
  });

  it('returns null for an ended comeback', () => {
    expect(
      formatReviewState({
        trainingWeek: null,
        reviewWaiting: false,
        comeback: { phase: 'ended', week: 3, rampWeeks: 4, ramp: null },
      })
    ).toBeNull();
  });

  it('lists a waiting Weekly Review and a repeat decision in the short form', () => {
    const text = formatReviewState({
      trainingWeek: { decision: 'repeat', untilDay: '2026-12-07' },
      reviewWaiting: true,
      comeback: null,
    });

    expect(text?.short).toBe(
      [
        'Training and review state, from the app (facts only):',
        "- Training week: they chose to repeat last week's targets in their Weekly Review (until 2026-12-07).",
        '- Weekly Review: a review of a past week is waiting for them.',
      ].join('\n')
    );
    expect(text?.long).toBe(text?.short);
  });

  it('states the comeback week in the short form and the ramp targets only in the long form', () => {
    const text = formatReviewState({
      trainingWeek: null,
      reviewWaiting: false,
      comeback: { phase: 'ramp', week: 2, rampWeeks: 4, ramp: RAMP },
    });

    expect(text?.short).toContain('- Comeback: week 2 of 4 of their return-to-training ramp.');
    expect(text?.short).not.toContain('Comeback targets');
    expect(text?.long).toContain(
      '- Comeback targets this week: loads about 80% of their pre-break load, target 3 reps in reserve, at most 2 working sets per exercise.'
    );
  });

  it('omits the set cap when the ramp has none', () => {
    const text = formatReviewState({
      trainingWeek: null,
      reviewWaiting: false,
      comeback: {
        phase: 'ramp',
        week: 4,
        rampWeeks: 4,
        ramp: { ...RAMP, maxWorkingSets: null, week: 4 },
      },
    });

    expect(text?.long).toContain('target 3 reps in reserve.');
    expect(text?.long).not.toContain('working sets');
  });

  it('reports a finished ramp without ramp targets', () => {
    const text = formatReviewState({
      trainingWeek: null,
      reviewWaiting: false,
      comeback: { phase: 'graduated', week: 5, rampWeeks: 4, ramp: null },
    });

    expect(text?.short).toContain('- Comeback: the 4-week ramp is finished.');
    expect(text?.long).not.toContain('Comeback targets');
  });
});
