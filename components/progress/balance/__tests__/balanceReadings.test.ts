import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import {
  BALANCE_SCORE_COPY,
  dietBalanceReading,
  trainingBalanceReading,
} from '@/components/progress/balance/balanceReadings';
import { DIET_BALANCE_BAND_KEYS } from '@/components/progress/dietBalanceCopy';
import { TRAINING_BALANCE_BAND_KEYS } from '@/components/progress/trainingBalanceCopy';

const localeDir = join(__dirname, '../../../../lang/locales/en-us');

function flattenKeys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) {
    return [prefix];
  }

  return Object.entries(value).flatMap(([key, child]) =>
    flattenKeys(child, prefix ? `${prefix}.${key}` : key)
  );
}

const enUsKeys = new Set(
  readdirSync(localeDir)
    .filter((file) => file.endsWith('.json'))
    .flatMap((file) => flattenKeys(JSON.parse(readFileSync(join(localeDir, file), 'utf8'))))
);

describe('trainingBalanceReading', () => {
  it('shows a scored training balance with its band', () => {
    expect(
      trainingBalanceReading({ status: 'scored', score: 64, band: 'moderate' } as never)
    ).toEqual({ kind: 'score', score: 64, bandKey: 'trainingBalance.bands.moderate' });
  });

  it.each([
    ['building', 'widgets.balance.takingShape'],
    ['activity', 'widgets.balance.cardioOnly'],
    ['easing', 'widgets.balance.easingBack'],
  ])('shows %s as a note', (status, noteKey) => {
    expect(trainingBalanceReading({ status } as never)).toEqual({ kind: 'note', noteKey });
  });
});

describe('dietBalanceReading', () => {
  it('shows a scored diet balance with its band', () => {
    expect(dietBalanceReading({ status: 'scored', score: 88, band: 'diversify' } as never)).toEqual(
      {
        kind: 'score',
        score: 88,
        bandKey: 'dietBalance.bands.diversify',
      }
    );
  });

  it('shows insufficient days as a note', () => {
    expect(dietBalanceReading({ status: 'insufficient_days' } as never)).toEqual({
      kind: 'note',
      noteKey: 'widgets.balance.moreDays',
    });
  });

  it('shows insufficient coverage as a note', () => {
    expect(dietBalanceReading({ status: 'insufficient_coverage' } as never)).toEqual({
      kind: 'note',
      noteKey: 'widgets.balance.missingData',
    });
  });
});

describe('English copy', () => {
  it.each(
    Object.values(BALANCE_SCORE_COPY).flatMap(({ labelKey, titleKey, outOfKey }) => [
      labelKey,
      titleKey,
      outOfKey,
    ])
  )('has %s', (key) => {
    expect(enUsKeys.has(key)).toBe(true);
  });

  it.each([
    ...Object.values(TRAINING_BALANCE_BAND_KEYS),
    ...Object.values(DIET_BALANCE_BAND_KEYS),
    'widgets.balance.takingShape',
    'widgets.balance.cardioOnly',
    'widgets.balance.easingBack',
    'widgets.balance.moreDays',
    'widgets.balance.missingData',
  ])('has the band or note %s', (key) => {
    expect(enUsKeys.has(key)).toBe(true);
  });
});
