import type { AppLockArea } from '@/constants/settings';
import type { TrackingFocus } from '@/constants/trackingFocus';
import type { DietQualityScoreSummary } from '@/utils/dietQuality/types';
import {
  belongsOnBalanceCard,
  enabledBalanceScores,
  hasDietBalanceData,
  hasTrainingBalanceData,
  unlockedBalanceScores,
} from '@/utils/balanceScores';
import type { TrainingBalanceSummary } from '@/utils/trainingBalance/types';

const everything = {
  showTrainingBalance: true,
  showDietBalance: true,
  isIntakeHidden: false,
} as const;

describe('enabledBalanceScores', () => {
  it('enables both scores when nothing hides them', () => {
    expect(enabledBalanceScores(everything)).toEqual(['training', 'diet']);
  });

  it('follows each Progress card switch', () => {
    expect(enabledBalanceScores({ ...everything, showTrainingBalance: false })).toEqual(['diet']);
    expect(enabledBalanceScores({ ...everything, showDietBalance: false })).toEqual(['training']);
  });

  it('disables the diet score in intuitive eating', () => {
    expect(enabledBalanceScores({ ...everything, isIntakeHidden: true })).toEqual(['training']);
  });

  it('enables nothing when both switches are off', () => {
    expect(
      enabledBalanceScores({ ...everything, showTrainingBalance: false, showDietBalance: false })
    ).toEqual([]);
  });
});

describe('belongsOnBalanceCard', () => {
  const trainingSide = [
    ['both', true],
    ['workout', true],
    ['nutrition', false],
  ] as const;
  const dietSide = [
    ['both', true],
    ['workout', false],
    ['nutrition', true],
  ] as const;

  it.each(trainingSide)('training with focus %s and data %s', (focus, expected) => {
    expect(belongsOnBalanceCard('training', focus, true)).toBe(true);
    expect(belongsOnBalanceCard('training', focus, false)).toBe(expected);
  });

  it.each(dietSide)('diet with focus %s and data %s', (focus, expected) => {
    expect(belongsOnBalanceCard('diet', focus, true)).toBe(true);
    expect(belongsOnBalanceCard('diet', focus, false)).toBe(expected);
  });

  it.each([
    ['training', 'nutrition'],
    ['diet', 'workout'],
  ] as const)('%s outside focus %s is shown only with data', (source, focus: TrackingFocus) => {
    expect(belongsOnBalanceCard(source, focus, false)).toBe(false);
    expect(belongsOnBalanceCard(source, focus, true)).toBe(true);
  });
});

describe('hasTrainingBalanceData', () => {
  it.each([
    ['scored', true],
    ['building', true],
    ['activity', true],
    ['easing', false],
    ['hidden', false],
  ] as const)('status %s has data: %s', (status, expected) => {
    expect(hasTrainingBalanceData({ status } as unknown as TrainingBalanceSummary)).toBe(expected);
  });
});

describe('hasDietBalanceData', () => {
  it.each([
    [0, false],
    [1, true],
    [9, true],
  ])('loggedDayCount %i has data: %s', (loggedDayCount, expected) => {
    expect(hasDietBalanceData({ loggedDayCount } as unknown as DietQualityScoreSummary)).toBe(
      expected
    );
  });

  it('counts an unscored summary with logged days as data', () => {
    expect(
      hasDietBalanceData({
        status: 'insufficient_days',
        loggedDayCount: 3,
      } as unknown as DietQualityScoreSummary)
    ).toBe(true);
  });
});

describe('unlockedBalanceScores', () => {
  const lockedOnly = (locked: AppLockArea) => (area: AppLockArea) => area === locked;

  it.each([
    ['workout', ['diet']],
    ['nutrition', ['training']],
    ['progress', []],
    ['cycle', ['training', 'diet']],
  ] as const)('with %s locked leaves %j', (area, left) => {
    expect(unlockedBalanceScores(['training', 'diet'], lockedOnly(area))).toEqual(left);
  });
});
