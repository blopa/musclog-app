import type { AppLockArea } from '@/constants/settings';
import { shownBalanceScores, unlockedBalanceScores } from '@/utils/balanceScores';

const everything = {
  showTrainingBalance: true,
  showDietBalance: true,
  trackingFocus: 'both',
  isIntakeHidden: false,
} as const;

describe('shownBalanceScores', () => {
  it('shows both scores when nothing hides them', () => {
    expect(shownBalanceScores(everything)).toEqual(['training', 'diet']);
  });

  it('follows each Progress card switch', () => {
    expect(shownBalanceScores({ ...everything, showTrainingBalance: false })).toEqual(['diet']);
    expect(shownBalanceScores({ ...everything, showDietBalance: false })).toEqual(['training']);
  });

  it('hides the diet score in intuitive eating', () => {
    expect(shownBalanceScores({ ...everything, isIntakeHidden: true })).toEqual(['training']);
  });

  it('follows the tracking focus', () => {
    expect(shownBalanceScores({ ...everything, trackingFocus: 'workout' })).toEqual(['training']);
    expect(shownBalanceScores({ ...everything, trackingFocus: 'nutrition' })).toEqual(['diet']);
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
