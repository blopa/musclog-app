import { readFileSync } from 'fs';
import { join } from 'path';

const { UPDATE_PERIOD_MS, withUpdatePeriod } = require('../withWidgetUpdatePeriod') as {
  UPDATE_PERIOD_MS: number;
  withUpdatePeriod: (xml: string) => string;
};

const root = join(__dirname, '../..');

const providerInfo = (period: string) =>
  `<appwidget-provider\n    android:minWidth="110dp"\n    android:updatePeriodMillis="${period}"\n    android:initialLayout="@layout/balance" />\n`;

it('uses six hours as the update period', () => {
  expect(UPDATE_PERIOD_MS).toBe(21600000);
});

it('replaces the zero period and keeps the rest of the file', () => {
  expect(withUpdatePeriod(providerInfo('0'))).toBe(providerInfo('21600000'));
});

it('throws when the provider info has no update period to set', () => {
  expect(() => withUpdatePeriod('<appwidget-provider android:minWidth="110dp" />')).toThrow(
    'The widget provider info has no updatePeriodMillis to set'
  );
});

it.each(['activity_heatmap', 'balance_scores', 'cycle', 'nutrition', 'nutrition_compact'])(
  'the committed %s widget info refreshes every six hours',
  (widget) => {
    const xml = readFileSync(join(root, `android/app/src/main/res/xml/${widget}_info.xml`), 'utf8');

    expect(xml).toContain('android:updatePeriodMillis="21600000"');
  }
);
